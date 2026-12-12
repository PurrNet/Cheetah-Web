// @purrnet/vite: a PurrNet Framework game in a Vite project, written in TypeScript (notes/three/typescript.md). The
// project's simulated classes (those that extend Simulated or Input) are lowered to Purr and built by purr web into a
// folder the page imports (`import { game } from "./game/game.js"`): as the dev server starts, again each time the
// TypeScript changes, and before `vite build` bundles the page. In the page's bundle each simulated class keeps what's
// the page's (its views, its @local fields) and is bound to the game's module, so the page reads its entities.
// Errors are Vite's overlay's and the terminal's, at the TypeScript's file and line; a build that worked says nothing.
//
//   // vite.config.ts
//   import purr from "@purrnet/vite";
//   export default { plugins: [purr()] };

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import MagicString from "magic-string";
import type { Logger, Plugin, ResolvedConfig, ViteDevServer } from "vite";
import { Frontend, writeAssets, type Binding, type Lowered, type Origin } from "./lower/index.js";
import { said, type Said } from "./output.js";
import { prepareShared, projectPaths, sharedFile, type Shared } from "./shared.js";
import { findPurr } from "./toolchain.js";

export {
    buildDedicatedServer,
    serverArgs,
    serverEnv,
    spawnDedicatedServer,
    type BuildServerOptions,
    type BuiltServer,
    type RunServerOptions,
} from "./server.js";

export interface PurrOptions {
    /** Where purr web writes the module the page imports, from the project's root: "src/game" when left out. */
    readonly out?: string;
    /**
     * How the game's code is built: "debug" (the dev server's, which says the most when something's wrong), "release"
     * (optimized, its names kept) or "distribution" (`vite build`'s: optimized, as small as it gets).
     */
    readonly mode?: "debug" | "release" | "distribution";
    /** The purr that builds it, where it isn't the one this package fetches (a checkout's, a build server's). */
    readonly purr?: string;
    /** The game's name: the project's package.json's name when left out. */
    readonly title?: string;
    /** The match's ticks a second: 60 when left out. */
    readonly tickRate?: number;
    /** The players a match takes: 16 when left out. */
    readonly maxPlayers?: number;
    /** Lag-compensation collider history window in seconds (`0` disables history). */
    readonly maxRewind?: number;
    /** Hand the match over to another peer when the host leaves (requires a room/signaling transport; incompatible with state hiding). */
    readonly hostMigration?: boolean;
}

const MODES = ["debug", "release", "distribution"] as const;
const OPTIONS = ["out", "mode", "purr", "title", "tickRate", "maxPlayers", "maxRewind", "hostMigration"];

// The dev server's page hears its game's program fail (@purrnet/simulation's `purr:failure` event, PWB0005) and says
// so to the server, which puts it in the terminal and the overlay, as a build's error is; and receives `purr:reload`
// custom HMR events to live-migrate the running simulation via in-memory checkpoints without a full browser refresh.
const FAILURES = "/@purrnet/vite/failures.js";
const FAILURES_CLIENT = `addEventListener("purr:failure", event => {
    const error = event.detail;
    import.meta.hot?.send("purr:failure", { message: String(error?.message ?? error), at: error?.at ?? null });
});
if (import.meta.hot) {
    const clear = () => document.querySelectorAll("vite-error-overlay").forEach(el => el.remove());
    import.meta.hot.on("purr:clear", clear);
    import.meta.hot.on("purr:reload", async data => {
        clear();
        const event = new CustomEvent("purr:reload", { detail: data, cancelable: true });
        dispatchEvent(event);
        if (event.defaultPrevented) return;
        try {
            const sep = data.module.includes("?") ? "&" : "?";
            const next = await import(/* @vite-ignore */ \`\${data.module}\${sep}t=\${data.revision}\`);
            if (next?.game) {
                const { Simulation } = await import("@purrnet/simulation");
                if (await Simulation.hotReload(next.game)) return;
            }
        } catch (error) {
            console.error("purr: live reload failed, reloading page:", error);
        }
        location.reload();
    });
}
`;

// Appended to the generated `game.js` during `vite dev` so direct HMR updates accept and live-migrate the simulation
// via `Simulation.hotReload` (falling back to a full reload only if the page does not accept or migration fails).
const GAME_HMR_CLIENT = `if (import.meta.hot) {
    import.meta.hot.accept(async next => {
        if (!next?.game) {
            import.meta.hot.invalidate();
            return;
        }
        const event = new CustomEvent("purr:reload", {
            detail: { game: next.game, typesHash: next.game.typesHash },
            cancelable: true,
        });
        dispatchEvent(event);
        if (event.defaultPrevented) return;
        try {
            const { Simulation } = await import("@purrnet/simulation");
            if (await Simulation.hotReload(next.game)) return;
        } catch (error) {
            console.error("purr: live reload failed, reloading page:", error);
        }
        import.meta.hot.invalidate();
    });
}
`;

/** A file's path as TypeScript and Vite name it: forward slashes, no query; the drive's letter in one case. */
function pathKey(path: string): string {
    const plain = path.split("?")[0]!.replace(/\\/g, "/");
    return process.platform === "win32" ? plain.toLowerCase() : plain;
}

export default function purr(options: PurrOptions = {}): Plugin {
    check(options);
    let config: ResolvedConfig;
    let out = "";
    /** Where the Purr the TypeScript was lowered to is written, for purr web: node_modules/.purr/game. */
    let generated = "";
    let frontend: Frontend;
    let shared: Shared | undefined;
    let sharedDirty = true;
    let externalPackages = new Set<string>();
    let logger: Logger;
    let server: ViteDevServer | null = null;
    /** The last build's error for the overlay, sent again to a page that connects (a reload) while it stands. */
    let failure: Said | null = null;
    let building: Promise<{ ok: boolean; rebuilt: boolean }> | null = null;
    let again = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    /** The last lowering: the bundle binds each file's classes by it, and purr's lines are said by its origins. */
    let lowered: Lowered | null = null;
    let bindings = new Map<string, readonly Binding[]>();
    let texts = new Map<string, string>();
    /** The Purr purr web last built without an error: the same Purr isn't built again. */
    let builtPurr: string | null = null;
    let assetSources = new Set<string>();
    let started = false;
    let reloadRevision = 0;
    // Only the interactive purr-play launcher supplies this dev server plugin.
    let play: { host: boolean; built(exe: string, source: string, output: string, packages: string[]): Promise<void> } | undefined;

    async function build(): Promise<{ ok: boolean; rebuilt: boolean }> {
        if (building) {
            again = true; // A change while it builds: built once more when it's done
            return building;
        }
        building = (async () => {
            let ok = false;
            let rebuilt = false;
            do {
                again = false;
                const step = await buildOnce();
                ok = step.ok;
                rebuilt = rebuilt || step.rebuilt;
            } while (again);
            return { ok, rebuilt };
        })();
        try {
            return await building;
        } finally {
            building = null;
        }
    }

    // Vite already watches the project. Follow local and transitive sibling packages too,
    // releasing old watches when the manifest stops referencing them.
    function watchPackages(dirs: string[]): void {
        if (!server) return;
        const next = new Set(dirs.filter(dir => !inside(dir, config.root)));
        for (const dir of externalPackages) if (!next.has(dir)) server.watcher.unwatch(dir);
        for (const dir of next) if (!externalPackages.has(dir)) server.watcher.add(dir);
        externalPackages = next;
    }

    async function buildOnce(): Promise<{ ok: boolean; rebuilt: boolean }> {
        if (play && started && !play.host && builtPurr) return { ok: true, rebuilt: false };
        try {
            if (sharedDirty || !shared) {
                sharedDirty = false;
                shared = await prepareShared(config.root, generated, out, options.purr, shared, watchPackages);
            }
        } catch (e) {
            shared = undefined;
            const text = (e as Error).message;
            const messages = said(text, config.root);
            fail(messages.some(m => m.kind === "error") ? messages : [{ kind: "error", text }]);
            return { ok: false, rebuilt: false };
        }
        lowered = frontend.lower(settings(), shared);
        bindings = new Map([...lowered.files].map(([file, list]) => [pathKey(file), list]));
        texts = new Map([...lowered.texts].map(([file, text]) => [pathKey(file), text]));
        if (lowered.problems.length) {
            fail(lowered.problems.map(p => ({
                kind: "error" as const,
                text: `${shown(p.file, config.root)}:${p.line}:${p.column}: error ${p.code}: ${p.message}`,
                file: p.file, line: p.line, column: p.column,
            })));
            return { ok: false, rebuilt: false };
        }
        if (lowered.empty) {
            fail([{ kind: "error", text: "the project has no simulated class: the game is the classes that " +
                "extend Simulated (export class Player extends Simulated { ... }), imported from @purrnet/simulation, " +
                "in the files tsconfig.json includes" }]);
            return { ok: false, rebuilt: false };
        }
        const purrFile = join(generated, "game.purr");
        const packagesFile = join(generated, "purr.packages");
        const packagesText = lowered.packages.length ? lowered.packages.join("\n") + "\n" : "";
        if (!existsSync(purrFile) || readFileSync(purrFile, "utf8") !== lowered.purr) {
            mkdirSync(generated, { recursive: true });
            writeFileSync(purrFile, lowered.purr);
        }
        assetSources = new Set(lowered.assetSources.map(pathKey));
        if (assetSources.size) server?.watcher.add([...lowered.assetSources]);
        if (writeAssets(generated, lowered)) builtPurr = null;
        if (packagesText) {
            if (!existsSync(packagesFile) || readFileSync(packagesFile, "utf8") !== packagesText) {
                mkdirSync(generated, { recursive: true });
                writeFileSync(packagesFile, packagesText);
            }
        } else if (existsSync(packagesFile)) {
            unlinkSync(packagesFile);
        }
        // node_modules is ignored where a project is made by npm create purr, and this is so where it isn't
        const ignore = join(generated, ".gitignore");
        if (!existsSync(ignore)) writeFileSync(ignore, "# Written by @purrnet/vite: the game the TypeScript was lowered to\n*\n");
        const cacheKey = shared.key + "\0" + `${packagesText}\0${lowered.purr}`;
        if (builtPurr === cacheKey && existsSync(join(out, "game.js"))) {
            clearFailure();
            return { ok: true, rebuilt: false };
        }
        const mode = options.mode ?? (config.command === "build" ? "distribution" : "debug");
        if (play && mode !== "debug") throw Error("Shared Play needs a debug Vite dev server.");
        let command: string;
        try {
            command = await findPurr(options.purr, config.root); // Waits for the package's own while it's fetched
        } catch (e) {
            // No purr, or the package's own wasn't fetched: said as a build's error, and the next build asks again
            fail([{ kind: "error", text: e instanceof Error ? e.message : String(e) }]);
            return { ok: false, rebuilt: false };
        }
        // Keep the module the app imported intact. Vite would navigate when the old hashed wasm disappears.
        const destination = play && builtPurr ? join(generated, ".purr", "play-out") : out;
        const args = ["web", generated, "-o", destination, ...shared.packageArgs];
        if (mode !== "debug") args.push(`--${mode}`);
        const result = await run(command, args, config.root);
        const messages = said(projectPaths(result.output, config.root, generated), config.root).map(m => inTypeScript(m, purrFile));
        if (result.code !== 0 && !messages.some(m => m.kind === "error")) {
            // It failed without an error of its own (a crash, a compiler that isn't there): everything it said
            const lines = result.output.trim();
            messages.push({ kind: "error", text: `purr web ended with ${result.code}` +
                (lines ? `, having said:\n${lines}` : " and said nothing") });
        }
        if (result.code !== 0) {
            fail(messages);
            return { ok: false, rebuilt: false };
        }
        for (const m of messages) logger.warn(prefixed(m.text), { timestamp: true });
        builtPurr = cacheKey;
        ignoreOutput();
        clearFailure();
        if (play) await play.built(command, generated, destination, shared.packageArgs);
        else if (started && server) notifyReload();
        return { ok: true, rebuilt: true };
    }

    function notifyReload(): void {
        if (!server) return;
        const gameJs = join(out, "game.js");
        const rel = relative(config.root, gameJs).split(sep).join("/");
        const moduleUrl = rel.startsWith("/") ? rel : `/${rel}`;
        let typesHash = "";
        try {
            const match = readFileSync(gameJs, "utf8").match(/typesHash:\s*"([0-9a-f]+)"/i);
            if (match?.[1]) typesHash = match[1];
        } catch {
            // Ignore unreadable file; client will still import moduleUrl
        }
        const mods = server.moduleGraph.getModulesByFile(gameJs.replace(/\\/g, "/"));
        if (mods) for (const mod of mods) server.moduleGraph.invalidateModule(mod);
        server.ws.send({
            type: "custom",
            event: "purr:reload",
            data: { module: moduleUrl, typesHash, revision: ++reloadRevision },
        });
    }

    function settings() {
        let title = options.title;
        if (title === undefined) {
            try {
                title = String(JSON.parse(readFileSync(join(config.root, "package.json"), "utf8")).name ?? "");
            } catch {
                title = "";
            }
        }
        return {
            title: title || "game",
            ...(options.tickRate !== undefined ? { tickRate: options.tickRate } : {}),
            ...(options.maxPlayers !== undefined ? { maxPlayers: options.maxPlayers } : {}),
            ...(options.maxRewind !== undefined ? { maxRewind: options.maxRewind } : {}),
            ...(options.hostMigration !== undefined ? { hostMigration: options.hostMigration } : {}),
        };
    }

    /** A message of purr's at a line of the Purr the TypeScript became: said at the TypeScript's line. */
    function inTypeScript(message: Said, purrFile: string): Said {
        if (!message.file || !message.line || pathKey(message.file) !== pathKey(purrFile)) return message;
        const origin: Origin | null | undefined = lowered?.origins[message.line - 1];
        if (!origin) return message;
        const [first, ...rest] = message.text.split("\n");
        const words = first!.replace(/^((?:[A-Za-z]:)?[^:\n]+):(\d+):(\d+): /, "");
        const purrLine = lowered!.purr.split("\n")[message.line - 1]?.trim();
        const text = `${shown(origin.file, config.root)}:${origin.line}:${origin.column}: ${words}` +
            (purrLine ? `\n    in the Purr it became (${shown(purrFile, config.root)}:${message.line}): ${purrLine}` : "") +
            (rest.some(l => /^\s*= (note|help)/.test(l)) ? `\n${rest.filter(l => /^\s*= (note|help)/.test(l)).join("\n")}` : "");
        return { kind: message.kind, text, file: origin.file, line: origin.line, column: origin.column };
    }

    function fail(messages: Said[]): false {
        for (const m of messages) (m.kind === "error" ? logger.error : logger.warn)(prefixed(m.text), { timestamp: true });
        failure = messages.find(m => m.kind === "error") ?? messages[0] ?? null;
        if (failure) showError(failure);
        return false;
    }

    function clearFailure(): void {
        // Fixing a broken library can restore the exact previous game. No module changes
        // in that case, so there is no HMR update to take the previous overlay down.
        if (failure && server) server.ws.send({ type: "custom", event: "purr:clear", data: {} });
        failure = null;
    }

    function showError(error: Said): void {
        if (!server) return;
        const id = error.file;
        server.ws.send({
            type: "error",
            err: {
                message: error.text,
                stack: "",
                plugin: "@purrnet/vite",
                ...(id ? { id, loc: { file: id, line: error.line ?? 1, column: error.column ?? 1 } } : {}),
                ...(id && error.line ? { frame: codeFrame(id, error.line) } : {}),
            },
        });
    }

    // What's written into the module's folder is purr's, and git's to leave alone
    function ignoreOutput(): void {
        const ignore = join(out, ".gitignore");
        if (!existsSync(ignore)) {
            writeFileSync(ignore, "# Written by @purrnet/vite (purr web): built again as the dev server starts and by vite build\n*\n");
        }
    }

    function schedule(): void {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
            timer = null;
            void build();
        }, 50); // An editor's save that writes several files is one build
    }

    /**
     * A file's code as the bundle has it: the match's parts left out, each method with Views made into a method of the
     * page's for each lambda (handed what it reads of the match as `__purrV`), and each class bound to the game.
     */
    function bound(code: string, id: string, classes: readonly Binding[]): { code: string; map: ReturnType<MagicString["generateMap"]> } {
        const s = new MagicString(code);
        for (const { start, end } of classes.flatMap(c => c.blank)) if (end > start) s.remove(start, end);
        for (const c of classes) {
            const byMethod = new Map<number, Binding["shown"][number][]>();
            for (const shown of c.shown) {
                const list = byMethod.get(shown.in.start) ?? [];
                list.push(shown);
                byMethod.set(shown.in.start, list);
            }
            for (const list of byMethod.values()) {
                list.sort((a, b) => a.arrow.start - b.arrow.start);
                let at = list[0]!.in.start;
                list.forEach((shown, i) => {
                    const head = `${shown.isStatic ? "static " : ""}${shown.method}(__purrV) { return (`;
                    s.overwrite(at, shown.arrow.start, i === 0 ? head : `)(); } ${head}`);
                    for (const read of shown.reads) s.overwrite(read.start, read.end, read.text);
                    at = shown.arrow.end;
                });
                s.overwrite(at, list[0]!.in.end, ")(); }");
            }
        }
        let module = relative(dirname(id.split("?")[0]!), join(out, "game.js")).split(sep).join("/");
        if (!module.startsWith(".")) module = `./${module}`;
        const lines = [
            "",
            `import { bindEntity as __purrBindEntity, bindEvent as __purrBindEvent, bindSimulated as __purrBind } from "@purrnet/simulation/binding";`,
            `import * as __purrGame from ${JSON.stringify(module)};`,
        ];
        for (const c of classes) {
            if (c.kind === "event") {
                lines.push(`__purrBindEvent(${c.name}, { name: ${JSON.stringify(c.name)}, game: __purrGame.game, ` +
                    `fields: ${JSON.stringify(c.fields)} });`);
                continue;
            }
            if (c.kind === "entity") {
                const slots = (c.slots ?? []).map(s => s.kind === "simulated"
                    ? `{ key: ${JSON.stringify(s.key)}, kind: "simulated", simulated: ${c.name}.components[${JSON.stringify(s.key)}] }`
                    : `{ key: ${JSON.stringify(s.key)}, kind: "component", componentName: ${JSON.stringify(s.componentName)}` +
                      `${s.body ? `, body: ${JSON.stringify(s.body)}` : ""} }`);
                const views = (c.entityViews ?? []).map(v => {
                    const slot = (c.slots ?? []).find(s => s.kind === "simulated" && s.simulated === v.simulated);
                    return `{ simulated: ${c.name}.components[${JSON.stringify(slot?.key ?? "")}], names: ${JSON.stringify(v.names)} }`;
                });
                lines.push(`__purrBindEntity(${c.name}, { name: ${JSON.stringify(c.name)}, game: __purrGame.game, ` +
                    `component: __purrGame[${JSON.stringify(c.name)}], slots: [${slots.join(", ")}], views: [${views.join(", ")}] });`);
                continue;
            }
            if (c.kind !== "simulated") continue;
            const commands = c.commands.map(m =>
                `${JSON.stringify(m.name)}: { command: __purrGame[${JSON.stringify(m.purr)}], values: ${JSON.stringify(m.values)} }`);
            const shown = c.shown.map(v => ({ event: v.event, method: v.method, isStatic: v.isStatic, verified: v.verified }));
            lines.push(`__purrBind(${c.name}, { name: ${JSON.stringify(c.name)}, game: __purrGame.game, ` +
                `component: __purrGame[${JSON.stringify(c.name)}], ` +
                `statics: ${Object.keys(c.staticFields).length ? `__purrGame[${JSON.stringify(`${c.name}Statics`)}]` : "null"}, ` +
                `fields: ${JSON.stringify(c.fields)}, staticFields: ${JSON.stringify(c.staticFields)}, ` +
                `commands: { ${commands.join(", ")} }, views: ${JSON.stringify(c.views)}, staticViews: ${JSON.stringify(c.staticViews)}, ` +
                `heard: ${JSON.stringify(c.heard)}, shown: ${JSON.stringify(shown)} });`);
        }
        s.append(lines.join("\n") + "\n");
        return { code: s.toString(), map: s.generateMap({ hires: true, source: id.split("?")[0]!, includeContent: true }) };
    }

    return {
        name: "@purrnet/vite",
        enforce: "pre",

        config() {
            // The import is injected after Vite's initial scan. Discovering it later reloads the page mid-fetch.
            return { optimizeDeps: { include: ["@purrnet/simulation/binding"] } };
        },

        configResolved(resolved) {
            config = resolved;
            logger = resolved.logger;
            out = resolve(resolved.root, options.out ?? "src/game");
            generated = resolve(resolved.root, "node_modules", ".purr", "game");
            if (inside(out, resolve(resolved.root, "node_modules"))) {
                throw new Error(prefixed(`purr({ out }) is a folder of the page's code, like "src/game", and ` +
                    `${shown(out, resolved.root)} is in node_modules`));
            }
            frontend = new Frontend(resolved.root);
            mkdirSync(out, { recursive: true });
        },

        async buildStart() {
            const { ok } = await build();
            started = true;
            // `vite build` stops on it; the dev server serves on, its overlay saying what's wrong
            if (!ok && config.command === "build") throw new Error(prefixed(`the game didn't build: ${failure?.text ?? ""}`));
        },

        async transform(code, id) {
            if (id.startsWith("\0")) return null;
            if (!play && config.command === "serve" && pathKey(id) === pathKey(join(out, "game.js"))) {
                return `${code}\n${GAME_HMR_CLIENT}`;
            }
            if (!/\.(m|c)?tsx?(\?|$)/.test(id)) return null;
            if (building) await building;
            const key = pathKey(id);
            // A file saved since the last lowering (or a new one with a simulated class) is lowered again first, so
            // its classes are where its code has them
            const lowered = texts.get(key);
            if (lowered === undefined ? /\b(extends\s+(Simulated|Input|MatchEvent)|defineEntity)\b/.test(code) : lowered !== code) await build();
            const classes = bindings.get(key);
            if (!classes?.length) return null;
            if (texts.get(key) !== code) {
                throw new Error(prefixed(`${shown(id.split("?")[0]!, config.root)} changed as its game was built: save ` +
                    "it again"));
            }
            return bound(code, id, classes);
        },

        async handleHotUpdate(ctx) {
            if (inside(ctx.file, out)) return [];
            if (inside(ctx.file, resolve(config.root, "node_modules"))) return;
            const key = pathKey(ctx.file);
            if (!assetSources.has(key) && !/\.(m|c)?tsx?$/.test(ctx.file)) return;
            const isSimulated = assetSources.has(key) || bindings.has(key) || /\b(extends\s+(Simulated|Input|MatchEvent)|defineEntity)\b/.test(await ctx.read());
            if (!isSimulated) return;
            if (play && !play.host) return [];
            if (timer) {
                clearTimeout(timer);
                timer = null;
            }
            const { ok, rebuilt } = await build();
            if (!ok || rebuilt || play) return [];
            return ctx.modules;
        },

        configureServer(dev) {
            server = dev;
            play = dev.config.plugins.find(p => p.name === "@purrnet/shared-play")?.api;
            // Threaded WebAssembly (SharedArrayBuffer) requires cross-origin isolation on the dev server.
            dev.middlewares.use((_req, res, next) => {
                if (!res.getHeader("Cross-Origin-Opener-Policy")) res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
                if (!res.getHeader("Cross-Origin-Embedder-Policy")) res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
                next();
            });
            const changed = (file: string) => {
                // The project's TypeScript and its tsconfig, not the module purr writes nor what's installed
                if (inside(file, out) || inside(file, resolve(config.root, "node_modules"))) return;
                if (pathKey(file) === pathKey(sharedFile(config.root))) {
                    // Ignore our own writes, but restore declarations deleted while Vite is running.
                    if (!shared?.file && !failure) return;
                    if (shared && existsSync(file) && readFileSync(file, "utf8") === shared.text) return;
                    sharedDirty = true;
                    schedule();
                    return;
                }
                if (file.endsWith(".purr") || /[\\/]purr\.packages$/.test(file)) {
                    sharedDirty = true;
                    schedule();
                    return;
                }
                if (assetSources.has(pathKey(file)) || /\.(m|c)?tsx?$/.test(file) || /[\\/]tsconfig[^\\/]*\.json$/.test(file)) schedule();
            };
            dev.watcher.on("change", changed);
            dev.watcher.on("add", changed);
            dev.watcher.on("unlink", changed);
            dev.httpServer?.once("close", () => {
                if (timer) clearTimeout(timer);
                externalPackages.clear();
                dev.watcher.off("change", changed);
                dev.watcher.off("add", changed);
                dev.watcher.off("unlink", changed);
            });
            dev.ws.on("connection", () => {
                if (failure) setTimeout(() => failure && showError(failure), 100);
            });
            dev.ws.on("purr:failure", (data: { message?: unknown; at?: { file?: unknown; line?: unknown } | null }) => {
                const text = String(data?.message ?? "");
                const file = typeof data?.at?.file === "string" ? data.at.file : undefined;
                const line = typeof data?.at?.line === "number" ? data.at.line : undefined;
                // A line of the Purr the TypeScript became: said at the TypeScript's
                const origin = file && line && pathKey(file) === pathKey(join(generated, "game.purr"))
                    ? lowered?.origins[line - 1] : null;
                const at = origin ? `\n    in the TypeScript: ${shown(origin.file, config.root)}:${origin.line}` : "";
                logger.error(prefixed(text + at), { timestamp: true });
                showError(origin ? { kind: "error", text: text + at, file: origin.file, line: origin.line, column: origin.column }
                    : { kind: "error", text, ...(file && line ? { file, line } : {}) });
            });
        },

        configurePreviewServer(preview) {
            preview.middlewares.use((_req, res, next) => {
                if (!res.getHeader("Cross-Origin-Opener-Policy")) res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
                if (!res.getHeader("Cross-Origin-Embedder-Policy")) res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
                next();
            });
        },

        transformIndexHtml() {
            if (config.command !== "serve") return undefined;
            return [{ tag: "script", attrs: { type: "module", src: FAILURES }, injectTo: "head" }];
        },

        resolveId(id) {
            return id === FAILURES ? `\0${FAILURES}` : null;
        },

        load(id) {
            return id === `\0${FAILURES}` ? FAILURES_CLIENT : null;
        },
    };
}

function check(options: PurrOptions): void {
    if (!options || typeof options !== "object") {
        throw new Error(prefixed(`purr() takes its options as an object, like purr({ title: "My game" }), and was given ${String(options)}`));
    }
    for (const key of Object.keys(options)) {
        if (key === "game") {
            throw new Error(prefixed("purr() has no option \"game\": the game is the project's simulated TypeScript " +
                "(classes that extend Simulated), found through tsconfig.json"));
        }
        if (!OPTIONS.includes(key)) throw new Error(prefixed(`purr() has no option "${key}"; it takes ${OPTIONS.join(", ")}`));
    }
    if (options.mode !== undefined && !MODES.includes(options.mode)) {
        throw new Error(prefixed(`purr({ mode }) is "debug", "release" or "distribution", and was ${JSON.stringify(options.mode)}`));
    }
    for (const key of ["tickRate", "maxPlayers"] as const) {
        const value = options[key];
        if (value !== undefined && (!Number.isInteger(value) || value < 1)) {
            throw new Error(prefixed(`purr({ ${key} }) is a whole number from 1, and was ${JSON.stringify(value)}`));
        }
    }
    if (options.maxRewind !== undefined && (typeof options.maxRewind !== "number" || !Number.isFinite(options.maxRewind) || options.maxRewind < 0)) {
        throw new Error(prefixed(`purr({ maxRewind }) is a finite number >= 0 (seconds), and was ${JSON.stringify(options.maxRewind)}`));
    }
    if (options.hostMigration !== undefined && typeof options.hostMigration !== "boolean") {
        throw new Error(prefixed(`purr({ hostMigration }) is a boolean, and was ${JSON.stringify(options.hostMigration)}`));
    }
    if (options.title !== undefined && (typeof options.title !== "string" || !options.title.trim())) {
        throw new Error(prefixed(`purr({ title }) is the game's name, a string, and was ${JSON.stringify(options.title)}`));
    }
}

function prefixed(text: string): string {
    return text.startsWith("purr: ") ? text : `purr: ${text}`;
}

function shown(path: string, root: string): string {
    const r = relative(root, path).split(sep).join("/");
    return r.startsWith("..") || isAbsolute(r) ? path.replace(/\\/g, "/") : r || ".";
}

function inside(path: string, folder: string): boolean {
    const r = relative(folder, path);
    return r === "" || (r !== ".." && !r.startsWith(`..${sep}`) && !isAbsolute(r));
}

/** Runs purr: its exit code, and both its streams together, as it said them. */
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

/** The lines around a file's line, as the overlay shows them under its message: "" where the file can't be read. */
function codeFrame(file: string, line: number): string {
    let lines: string[];
    try {
        lines = readFileSync(file, "utf8").split(/\r?\n/);
    } catch {
        return "";
    }
    const first = Math.max(1, line - 2), last = Math.min(lines.length, line + 2);
    const width = String(last).length;
    const shown: string[] = [];
    for (let n = first; n <= last; n++) shown.push(`${n === line ? ">" : " "} ${String(n).padStart(width)} | ${lines[n - 1]}`);
    return shown.join("\n");
}
