// Dedicated server workflow for Web games (notes/three/server.md): lowers a project's simulated TypeScript to Purr
// and builds a headless native dedicated server with `purr build --server --embedded-clients`, so browser clients
// built by `purr web` share the exact same simulation identity and can connect over PurrLay or WebSocket.

import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { authenticatorFile, hasAuthenticator, namedInConfig, publishAuthenticator } from "./authenticator.js";
import { Frontend, writeAssets, type Lowered, type Origin } from "./lower/index.js";
import { said, type Said } from "./output.js";
import { prepareShared, projectPaths } from "./shared.js";
import { serverTargets } from "./targets.js";
import { findPurr } from "./toolchain.js";

export interface BuildServerOptions {
    /** Project folder with `tsconfig.json`. */
    readonly root: string;
    /** Folder for the server executable and generated source. Default: `<root>/dist/server`. */
    readonly outDir?: string;
    /** The game's name. Default: the name in `package.json`, or `"game"`. */
    readonly title?: string;
    /** Match ticks per second. Default: 60. */
    readonly tickRate?: number;
    /** Most players in a match. Default: 16. */
    readonly maxPlayers?: number;
    /** Seconds of collider history for lag compensation. `0` turns it off. */
    readonly maxRewind?: number;
    /** Move the match to another player when the host leaves. */
    readonly hostMigration?: boolean;
    /**
     * The module that checks who joins, like "./src/auth.ts". It runs in its own program beside the server.
     * Default: the `authenticator` in vite.config. `false` builds a server with no check.
     */
    readonly authenticator?: string | false;
    /** Path to `purr`. Default: `PURR_COMMAND`, the version this package downloads, or `PATH`. */
    readonly purr?: string;
    /** Build mode: `"debug"` (default), `"release"` (optimized, keeps symbols) or `"distribution"` (optimized and stripped). */
    readonly mode?: "debug" | "release" | "distribution";
    /**
     * The system the server runs on (default: this machine's). `"linux"` builds on any system, for x86-64 with
     * glibc 2.31 or newer (Ubuntu 20.04, Debian 11). `"windows"` and `"macos"` build only on that system.
     */
    readonly system?: "windows" | "linux" | "macos";
    /** Only write `<outDir>/source/game.purr`, without building the server. */
    readonly dryRun?: boolean;
}

export interface BuiltServer {
    readonly executable: string;
    readonly purrFile: string;
    readonly packages: readonly string[];
    readonly outDir: string;
    /** The module the server checks who joins with, "" for none. */
    readonly authenticator: string;
}

export interface RunServerOptions {
    /** Path to the server built by `buildDedicatedServer`. */
    readonly executable: string;
    /** UDP port to listen on, from 1 to 65535. Default: 7777. */
    readonly port?: number;
    /**
     * Room label. The server gets its room code from PurrLay or `relay` and prints
     * `purr: server room <CODE>; join <CODE>/0 to request a match` on stderr.
     */
    readonly room?: string;
    /** PurrLay balancer (`https://...`) or relay (`ws://` or `wss://`), passed as `PURR_RELAY`. */
    readonly relay?: string;
    /** PurrLay project key, passed as `PURR_PROJECT_KEY`. */
    readonly projectKey?: string;
    /** Most players connected at once (`--max-connections`), from 1 to 65536. */
    readonly maxPlayers?: number;
    /** Most matches running at once (`--max-matches`), from 1 to 4096. */
    readonly maxMatches?: number;
    /** Let players create and join matches without signing in (`--anonymous`). Default: true, unless the server was built with an authenticator. */
    readonly anonymous?: boolean;
    /** Listen on UDP only, without opening a relay room (`--udp-only`). */
    readonly udpOnly?: boolean;
    /** Stop after `n` server updates (`--frames`). Needed with `PURR_HIDDEN=1`. */
    readonly frames?: number;
    /** Folder to record each match in, as `<run>-<match>.recording` (`--record-matches`). */
    readonly recordMatches?: string;
    /** Extra environment variables for the server. */
    readonly env?: Record<string, string>;
}

const MODES = ["debug", "release", "distribution"] as const;
const MAX_PORT = 65535;
const MAX_PLAYERS = 65536;
const MAX_MATCHES = 4096;
const MAX_FRAMES = 1_000_000_000;

/** Builds a project's simulated TypeScript into a native dedicated server. */
export async function buildDedicatedServer(options: BuildServerOptions): Promise<BuiltServer> {
    validateBuildOptions(options);
    const root = resolve(options.root);
    const outDir = options.outDir ? resolve(root, options.outDir) : resolve(root, "dist", "server");
    const sourceDir = join(outDir, "source");
    const purrFile = join(sourceDir, "game.purr");
    const packagesFile = join(sourceDir, "purr.packages");

    const named = options.authenticator === undefined ? await namedInConfig(root) : options.authenticator || undefined;
    const authenticator = named === undefined ? ""
        : authenticatorFile(named, root, options.authenticator ? "buildDedicatedServer({ authenticator })" : "purr({ authenticator }) in the project's vite.config");

    const title = resolveTitle(root, options.title);
    const frontend = new Frontend(root);
    const shared = await prepareShared(root, sourceDir, outDir, options.purr);
    const lowered = frontend.lower({
        title,
        ...(options.tickRate !== undefined ? { tickRate: options.tickRate } : {}),
        ...(options.maxPlayers !== undefined ? { maxPlayers: options.maxPlayers } : {}),
        ...(options.maxRewind !== undefined ? { maxRewind: options.maxRewind } : {}),
        ...(options.hostMigration !== undefined ? { hostMigration: options.hostMigration } : {}),
    }, shared);

    if (lowered.problems.length) {
        const lines = lowered.problems.map(
            p => `${shown(p.file, root)}:${p.line}:${p.column}: error ${p.code}: ${p.message}`,
        );
        throw new Error(`purr: the server can't build. Fix these errors:\n${lines.join("\n")}`);
    }
    if (lowered.empty) {
        throw new Error(
            "purr: the server can't build because the project has no simulated classes. " +
            "Add one, like export class Player extends Simulated { ... }, in a file that tsconfig.json includes.",
        );
    }

    mkdirSync(sourceDir, { recursive: true });
    // With a custom output under the Vite root, a later browser build must not discover
    // this generated game.purr as an additional shared library.
    const marker = join(sourceDir, ".purr-generated");
    if (!existsSync(marker)) writeFileSync(marker, "// Generated by Purr for the dedicated server.\n");
    writeAssets(sourceDir, lowered);
    if (!existsSync(purrFile) || readFileSync(purrFile, "utf8") !== lowered.purr) {
        writeFileSync(purrFile, lowered.purr);
    }
    const packagesText = lowered.packages.length ? lowered.packages.join("\n") + "\n" : "";
    if (packagesText) {
        if (!existsSync(packagesFile) || readFileSync(packagesFile, "utf8") !== packagesText) {
            writeFileSync(packagesFile, packagesText);
        }
    } else if (existsSync(packagesFile)) {
        unlinkSync(packagesFile);
    }

    const system = options.system ?? hostSystem();
    const suffix = system === "windows" ? ".exe" : "";
    const executable = join(outDir, `${safeBinaryName(title)}-server${suffix}`);

    if (options.dryRun) {
        return { executable, purrFile, packages: lowered.packages, outDir, authenticator };
    }

    const command = await findPurr(options.purr, root);
    const args = ["build", sourceDir, "--server", "--embedded-clients", "-o", executable, ...shared.packageArgs];
    if (options.mode === "release") args.push("--release");
    else if (options.mode === "distribution") args.push("--distribution");
    const flag = serverTargets.find(t => t.system === system)?.flag;
    if (flag) args.push(flag);

    const result = await run(command, args, root);
    if (result.code !== 0) {
        const messages = said(projectPaths(result.output, root, sourceDir), root).map(m => inTypeScript(m, purrFile, lowered, root));
        if (messages.some(m => m.kind === "error")) {
            throw new Error(
                `purr: the server didn't build:\n${messages.map(m => m.text).join("\n")}`,
            );
        }
        const trimmed = result.output.trim();
        throw new Error(
            `purr: purr build --server failed with exit code ${result.code}` + (trimmed ? `:\n${trimmed}` : " and no output"),
        );
    }
    if (!existsSync(executable)) {
        throw new Error(
            `purr: purr build --server finished but ${executable} is missing`,
        );
    }
    await publishAuthenticator(executable, authenticator || undefined, root, system === "linux" ? command : undefined);
    return { executable, purrFile, packages: lowered.packages, outDir, authenticator };
}

/** Command line arguments for a dedicated server. `serverEnv` gives the relay and project key settings. */
export function serverArgs(options: RunServerOptions): string[] {
    const args: string[] = [];
    if (options.anonymous ?? !hasAuthenticator(options.executable)) args.push("--anonymous");
    if (options.port !== undefined) {
        checkRange("port", options.port, 1, MAX_PORT);
        args.push("--port", String(options.port));
    }
    if (options.maxPlayers !== undefined) {
        checkRange("maxPlayers", options.maxPlayers, 1, MAX_PLAYERS);
        args.push("--max-connections", String(options.maxPlayers));
    }
    if (options.maxMatches !== undefined) {
        checkRange("maxMatches", options.maxMatches, 1, MAX_MATCHES);
        args.push("--max-matches", String(options.maxMatches));
    }
    if (options.udpOnly) args.push("--udp-only");
    if (options.frames !== undefined) {
        checkRange("frames", options.frames, 1, MAX_FRAMES);
        args.push("--frames", String(options.frames));
    }
    if (options.recordMatches !== undefined) {
        if (typeof options.recordMatches !== "string" || !options.recordMatches.trim()) {
            throw new Error("purr: recordMatches must be a folder path");
        }
        args.push("--record-matches", options.recordMatches);
    }
    return args;
}

/** Environment for a dedicated server: `process.env`, `relay` (`PURR_RELAY`), `projectKey` (`PURR_PROJECT_KEY`) and `env`. */
export function serverEnv(options: RunServerOptions): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = { ...process.env };
    if (options.relay !== undefined) env.PURR_RELAY = options.relay;
    if (options.projectKey !== undefined) env.PURR_PROJECT_KEY = options.projectKey;
    if (options.env) {
        for (const [key, value] of Object.entries(options.env)) env[key] = value;
    }
    return env;
}

/** Starts a built dedicated server with `stdio: "pipe"`. */
export function spawnDedicatedServer(options: RunServerOptions): ChildProcess {
    if (!options || typeof options.executable !== "string" || !options.executable.trim()) {
        throw new Error("purr: spawnDedicatedServer needs options.executable, the path to the built server");
    }
    const executable = resolve(options.executable);
    const args = serverArgs(options);
    const env = serverEnv(options);
    return spawn(executable, args, {
        cwd: dirname(executable),
        env,
        stdio: "pipe",
        windowsHide: true,
    });
}

function validateBuildOptions(options: BuildServerOptions): void {
    if (!options || typeof options !== "object") {
        throw new Error(`purr: buildDedicatedServer needs an options object, got ${String(options)}`);
    }
    if (typeof options.root !== "string" || !options.root.trim()) {
        throw new Error("purr: buildDedicatedServer needs options.root, the project folder with tsconfig.json");
    }
    if (options.mode !== undefined && !MODES.includes(options.mode)) {
        throw new Error(`purr: mode must be "debug", "release" or "distribution", got ${JSON.stringify(options.mode)}`);
    }
    if (options.system !== undefined) {
        const here = hostSystem();
        const target = serverTargets.find(t => t.system === options.system);
        if (!target) {
            throw new Error(`purr: system must be ${serverTargets.map(t => JSON.stringify(t.system)).join(", ")}, got ${JSON.stringify(options.system)}`);
        }
        if (!target.from.includes(here)) {
            const can = serverTargets.filter(t => t.from.includes(here)).map(t => JSON.stringify(t.system)).join(" and ");
            throw new Error(`purr: a ${target.system} server can only be built on ${target.from.join(", ")}. Build it there, or choose one that ${here} can build: ${can}`);
        }
    }
    if (options.tickRate !== undefined && (!Number.isInteger(options.tickRate) || options.tickRate < 1)) {
        throw new Error(`purr: tickRate must be a whole number from 1, got ${JSON.stringify(options.tickRate)}`);
    }
    if (options.maxPlayers !== undefined && (!Number.isInteger(options.maxPlayers) || options.maxPlayers < 1)) {
        throw new Error(`purr: maxPlayers must be a whole number from 1, got ${JSON.stringify(options.maxPlayers)}`);
    }
    if (options.maxRewind !== undefined && (typeof options.maxRewind !== "number" || !Number.isFinite(options.maxRewind) || options.maxRewind < 0)) {
        throw new Error(`purr: maxRewind must be a number of seconds of at least 0, got ${JSON.stringify(options.maxRewind)}`);
    }
    if (options.hostMigration !== undefined && typeof options.hostMigration !== "boolean") {
        throw new Error(`purr: hostMigration must be true or false, got ${JSON.stringify(options.hostMigration)}`);
    }
    if (options.title !== undefined && (typeof options.title !== "string" || !options.title.trim())) {
        throw new Error(`purr: title must be a non-empty string, got ${JSON.stringify(options.title)}`);
    }
}

function hostSystem(): string {
    return process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" : process.platform;
}

function checkRange(name: string, value: number, min: number, max: number): void {
    if (!Number.isInteger(value) || value < min || value > max) {
        throw new Error(`purr: ${name} must be a whole number from ${min} to ${max}, got ${JSON.stringify(value)}`);
    }
}

function resolveTitle(root: string, explicit: string | undefined): string {
    if (explicit !== undefined) return explicit;
    try {
        const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { name?: unknown };
        if (typeof pkg.name === "string" && pkg.name.trim()) return pkg.name.trim();
    } catch {
        // No package.json or unreadable; fall back to "game".
    }
    return "game";
}

function safeBinaryName(title: string): string {
    const unscoped = title.replace(/^@[^/]+\//, "");
    const cleaned = unscoped.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[.-]+|[.-]+$/g, "");
    return cleaned || "game";
}

function pathKey(path: string): string {
    const plain = path.split("?")[0]!.replace(/\\/g, "/");
    return process.platform === "win32" ? plain.toLowerCase() : plain;
}

function shown(path: string, root: string): string {
    const r = relative(root, path).split(sep).join("/");
    return r.startsWith("..") || isAbsolute(r) ? path.replace(/\\/g, "/") : r || ".";
}

function inTypeScript(message: Said, purrFile: string, lowered: Lowered, root: string): Said {
    if (!message.file || !message.line || pathKey(message.file) !== pathKey(purrFile)) return message;
    const origin: Origin | null | undefined = lowered.origins[message.line - 1];
    if (!origin) return message;
    const [first, ...rest] = message.text.split("\n");
    const words = first!.replace(/^((?:[A-Za-z]:)?[^:\n]+):(\d+):(\d+): /, "");
    const purrLine = lowered.purr.split("\n")[message.line - 1]?.trim();
    const notes = rest.filter(l => /^\s*= (note|help)/.test(l));
    const text = `${shown(origin.file, root)}:${origin.line}:${origin.column}: ${words}` +
        (purrLine ? `\n    in the Purr it became (${shown(purrFile, root)}:${message.line}): ${purrLine}` : "") +
        (notes.length ? `\n${notes.join("\n")}` : "");
    return { kind: message.kind, text, file: origin.file, line: origin.line, column: origin.column };
}

function run(command: string, args: readonly string[], cwd: string): Promise<{ code: number; output: string }> {
    return new Promise(done => {
        let output = "";
        const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
        child.stdout.on("data", chunk => { output += chunk; });
        child.stderr.on("data", chunk => { output += chunk; });
        child.on("error", error => done({ code: -1, output: `purr: can't run ${command}: ${error.message}` }));
        child.on("close", code => done({ code: code ?? -1, output }));
    });
}
