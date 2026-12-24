// The host's edits in every dev server's page of its match (notes/shared-play.md), this side of it: what changed since
// the build a match runs, and the host's change built here for a page whose person said yes. The page (edits-page.js)
// has the match, and everything that goes between machines goes over the match's own connection.

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { copyFileSync, cpSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import type { ViteDevServer, WebSocketClient } from "vite";

const CHANNEL = "purr:edits";
const FILES = "/@purrnet/play/";
const LARGEST = 32 << 20; // What an edit may unpack to
const SLOWEST = 145_000;  // A little under what the match waits for it (purr/share.h)
const KEPT = 4;           // Builds whose files stay: any page starts the newest, or one just built for it
const ONLY = "and only the code inside methods can change while others are in the match";

/** What purr web made a build of and with. */
export interface Building {
    readonly command: string;
    readonly source: string;
    readonly out: string;
    readonly packageArgs: readonly string[];
}

interface Build {
    readonly identity: string;
    readonly layout: string;
    readonly pack: string;
    readonly files: ReadonlyMap<string, string>;
    readonly packages: string;
}

type Asked =
    | { op: "start" | "always" }
    | { op: "edit" | "newest"; running: string }
    | { op: "build"; running: string; identity: string; bytes: string }
    | { op: "said"; text: string };

export class Edits {
    private readonly machine = randomUUID();
    /** Every build of this run by its simulation's identity: what a match runs is one of them. */
    private readonly builds = new Map<string, Build>();
    private kept: string[] = [];
    private newest: Build | null = null;
    private building: Building | null = null;
    private queue: Promise<unknown> = Promise.resolve();
    private readonly folder: string;
    private readonly always: string;

    constructor(purrFolder: string, private readonly warn: (text: string) => void) {
        this.folder = join(purrFolder, "play");
        this.always = join(purrFolder, "take-host-edits");
        rmSync(this.folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }

    /** The project was built, and its pages hear of it next. */
    built(building: Building): void {
        this.building = building;
        this.newest = this.keep(building.source, building.out);
    }

    /** Whether this dev server made a build of this simulation. */
    made(identity: string): boolean {
        return this.builds.has(identity);
    }

    serve(server: ViteDevServer, reload: (client: WebSocketClient) => void): void {
        server.middlewares.use(FILES, (req, res) => {
            const [, identity, name] = /^\/([0-9a-f]{64})\/(game\.js|purr-[0-9a-f]+\.js|game-[0-9a-f]+\.(?:wasm|pack))(?:\?.*)?$/.exec(req.url ?? "") ?? [];
            const file = identity && name ? join(this.folder, identity, name) : "";
            if (!file || !existsSync(file)) {
                res.writeHead(404).end();
                return;
            }
            res.setHeader("Cache-Control", "no-store");
            res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript"
                : file.endsWith(".wasm") ? "application/wasm" : "application/octet-stream");
            res.end(readFileSync(file));
        });
        server.ws.on(CHANNEL, (asked: Asked, client) => {
            const answer = (data: object) => client.send(CHANNEL, data);
            switch (asked.op) {
                case "start":
                    answer({ op: "start", machine: this.machine, always: existsSync(this.always) });
                    return;
                case "always":
                    writeFileSync(this.always, "Written by @purrnet/vite: edits the host of a match makes run here with nobody " +
                        "asked. Delete this file to be asked again.\n");
                    return;
                case "newest":
                    if (this.newest && this.newest.identity !== asked.running) reload(client);
                    return;
                case "edit":
                    try {
                        const bytes = this.edit(asked.running);
                        if (bytes) answer({ op: "edit", ...this.place(this.newest!), running: asked.running, bytes: bytes.toString("base64") });
                    } catch (error) {
                        answer({ op: "held", why: (error as Error).message });
                    }
                    return;
                case "build":
                    this.make(asked.running, asked.identity, Buffer.from(asked.bytes, "base64")).then(
                        build => answer({ op: "built", ...this.place(build) }),
                        error => answer({ op: "failed", identity: asked.identity, why: (error as Error).message }));
                    return;
                case "said":
                    this.warn(String(asked.text).slice(0, 2000));
            }
        });
    }

    private place(build: Build): { identity: string; url: string } {
        return { identity: build.identity, url: `${FILES}${build.identity}/game.js` };
    }

    /** What the newest build has that the running one hasn't: null for nothing. Throws why a match can't take it. */
    private edit(running: string): Buffer | null {
        const now = this.newest, then = this.builds.get(running);
        if (!now || now.identity === running) return null;
        if (!then) throw new Error("this dev server didn't build what the match runs: reload the page and start the match again");
        same(then, now);
        if (then.packages !== now.packages) throw new Error(`the game's packages changed, ${ONLY}`);
        const changed: [string, string][] = [];
        for (const [name, text] of now.files) {
            if (!then.files.has(name)) throw new Error(`${name} is new, ${ONLY}`);
            if (then.files.get(name) !== text) changed.push([name, text]);
        }
        for (const name of then.files.keys()) if (!now.files.has(name)) throw new Error(`${name} is gone, ${ONLY}`);
        if (!changed.length) throw new Error(`a shared package's code changed, and only the project's own can while others are in the match`);
        return gzipSync(JSON.stringify(changed));
    }

    /** The host's edit, built here over the sources of the build the match runs. */
    private make(running: string, identity: string, bytes: Buffer): Promise<Build> {
        const made = this.queue.then(async () => {
            const have = this.builds.get(identity);
            if (have && this.kept.includes(identity)) return have;
            const then = this.builds.get(running), with_ = this.building;
            if (!then || !with_) throw new Error("this machine's dev server didn't build what the match runs: reload the page and join again");
            if (!bytes.length) throw new Error("the dev server that built the edit isn't this page's: reload the page and join again");
            const files = new Map(then.files);
            for (const [name, text] of unpacked(bytes)) {
                if (!files.has(name)) throw new Error("the host changed a file this project doesn't have: sync both projects and join again");
                files.set(name, text);
            }
            // A folder of its own, named as the project's: the game is named by it. purr's cache stays from edit to edit.
            const scratch = join(this.folder, "build", basename(with_.source)), out = join(this.folder, "build", "out");
            mkdirSync(scratch, { recursive: true });
            for (const entry of readdirSync(scratch)) {
                if (entry !== ".purr") rmSync(join(scratch, entry), { recursive: true, force: true });
            }
            cpSync(with_.source, scratch, { recursive: true, filter: path => basename(path) !== ".purr" });
            for (const name of sources(scratch).keys()) if (!files.has(name)) rmSync(join(scratch, name));
            for (const [name, text] of files) writeFileSync(join(scratch, name), text);
            await compile(with_.command, ["web", scratch, "--dev", "-o", out, ...with_.packageArgs]);
            const found = identityOf(scratch);
            if (found !== identity) {
                throw new Error("the edit builds another simulation here: sync both projects (a package, an asset or another purr can differ) and join again");
            }
            same(then, read(scratch, out));
            return this.keep(scratch, out);
        });
        this.queue = made.catch(() => {});
        return made;
    }

    /** Puts a build's files where pages start it from, whatever is built next. */
    private keep(source: string, out: string): Build {
        const build = read(source, out);
        const folder = join(this.folder, build.identity);
        rmSync(folder, { recursive: true, force: true });
        mkdirSync(folder, { recursive: true });
        for (const name of readdirSync(out)) {
            if (!/^(game\.js|purr-[0-9a-f]+\.js|game-[0-9a-f]+\.(wasm|pack))$/.test(name)) continue;
            try {
                linkSync(join(out, name), join(folder, name)); // purr puts new files in the old ones' place, and never writes in one
            } catch {
                copyFileSync(join(out, name), join(folder, name));
            }
        }
        this.builds.set(build.identity, build);
        this.kept = [...this.kept.filter(i => i !== build.identity), build.identity];
        while (this.kept.length > KEPT) {
            const old = this.kept.findIndex(i => i !== this.newest?.identity);
            rmSync(join(this.folder, this.kept.splice(old, 1)[0]!), { recursive: true, force: true });
        }
        return build;
    }
}

function same(then: Build, now: Build): void {
    if (then.layout !== now.layout) throw new Error(`the game's data changed (a field or a type), ${ONLY}`);
    if (then.pack !== now.pack) throw new Error(`an asset of the simulation changed, ${ONLY}`);
}

function read(source: string, out: string): Build {
    const js = readFileSync(join(out, "game.js"), "utf8");
    const packages = join(source, "purr.packages");
    return {
        identity: identityOf(source),
        layout: /typesHash:\s*"([0-9a-f]+)"/i.exec(js)?.[1] ?? "",
        pack: /game-[0-9a-f]+\.pack/i.exec(js)?.[0] ?? "",
        files: sources(source),
        packages: existsSync(packages) ? readFileSync(packages, "utf8") : "",
    };
}

function identityOf(source: string): string {
    const text = readFileSync(join(source, ".purr", "web-debug", "gen-page", "game_identity.c"), "utf8");
    const found = /#define PURR_SIMULATION_ID "([0-9a-f]{64})"/.exec(text);
    if (!found) throw new Error("the build doesn't say its simulation's identity: use the same purr as the host");
    return found[1]!;
}

function sources(root: string, under = "", files = new Map<string, string>()): Map<string, string> {
    for (const entry of readdirSync(join(root, under), { withFileTypes: true })) {
        if (entry.name.startsWith(".")) continue;
        const name = under + entry.name;
        if (entry.isDirectory()) sources(root, `${name}/`, files);
        else if (entry.isFile() && name.endsWith(".purr")) files.set(name, readFileSync(join(root, name), "utf8"));
    }
    return files;
}

/** What another machine sent: only files' names, which are looked up, and their text. */
function unpacked(bytes: Buffer): [string, string][] {
    let files: unknown;
    try {
        files = JSON.parse(gunzipSync(bytes, { maxOutputLength: LARGEST }).toString("utf8"));
    } catch {
        files = null;
    }
    if (!Array.isArray(files) || !files.every(f => Array.isArray(f) && f.length === 2 && typeof f[0] === "string" && typeof f[1] === "string")) {
        throw new Error("the host's edit is malformed: use the same version of @purrnet/vite as the host");
    }
    return files as [string, string][];
}

function compile(command: string, args: readonly string[]): Promise<void> {
    return new Promise((done, refuse) => {
        let said = "";
        const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true, timeout: SLOWEST });
        child.stdout.on("data", chunk => { said += chunk; });
        child.stderr.on("data", chunk => { said += chunk; });
        child.on("error", error => refuse(new Error(`purr didn't run: ${error.message}`)));
        child.on("close", code => code === 0 ? done() : refuse(new Error(`the edit didn't build: ${said.trim().slice(0, 350) || `purr ended with ${code}`}`)));
    });
}
