// Dedicated server workflow for Web games (notes/three/server.md): lowers a project's simulated TypeScript to Purr
// and builds a headless native dedicated server with `purr build --server --embedded-clients`, so browser clients
// built by `purr web` share the exact same simulation identity and can connect over PurrLay or WebSocket.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { Frontend, writeAssets } from "./lower/index.js";
import { said } from "./output.js";
import { findPurr } from "./toolchain.js";
const MODES = ["debug", "release", "distribution"];
const MAX_PORT = 65535;
const MAX_PLAYERS = 65536;
const MAX_MATCHES = 4096;
const MAX_FRAMES = 1_000_000_000;
/**
 * Lowers a project's simulated TypeScript and builds a native dedicated server executable with
 * `purr build --server --embedded-clients`.
 */
export async function buildDedicatedServer(options) {
    validateBuildOptions(options);
    const root = resolve(options.root);
    const outDir = options.outDir ? resolve(root, options.outDir) : resolve(root, "dist", "server");
    const sourceDir = join(outDir, "source");
    const purrFile = join(sourceDir, "game.purr");
    const packagesFile = join(sourceDir, "purr.packages");
    const title = resolveTitle(root, options.title);
    const frontend = new Frontend(root);
    const lowered = frontend.lower({
        title,
        ...(options.tickRate !== undefined ? { tickRate: options.tickRate } : {}),
        ...(options.maxPlayers !== undefined ? { maxPlayers: options.maxPlayers } : {}),
        ...(options.maxRewind !== undefined ? { maxRewind: options.maxRewind } : {}),
        ...(options.hostMigration !== undefined ? { hostMigration: options.hostMigration } : {}),
    });
    if (lowered.problems.length) {
        const lines = lowered.problems.map(p => `${shown(p.file, root)}:${p.line}:${p.column}: error ${p.code}: ${p.message}`);
        throw new Error(`purr: cannot build dedicated server; fix the simulated TypeScript errors below:\n${lines.join("\n")}`);
    }
    if (lowered.empty) {
        throw new Error("purr: cannot build dedicated server: the project has no simulated class: the game is the classes that " +
            "extend Simulated (export class Player extends Simulated { ... }), imported from @purrnet/simulation, " +
            "in the files tsconfig.json includes");
    }
    mkdirSync(sourceDir, { recursive: true });
    writeAssets(sourceDir, lowered);
    if (!existsSync(purrFile) || readFileSync(purrFile, "utf8") !== lowered.purr) {
        writeFileSync(purrFile, lowered.purr);
    }
    const packagesText = lowered.packages.length ? lowered.packages.join("\n") + "\n" : "";
    if (packagesText) {
        if (!existsSync(packagesFile) || readFileSync(packagesFile, "utf8") !== packagesText) {
            writeFileSync(packagesFile, packagesText);
        }
    }
    else if (existsSync(packagesFile)) {
        unlinkSync(packagesFile);
    }
    const suffix = process.platform === "win32" ? ".exe" : "";
    const executable = join(outDir, `${safeBinaryName(title)}-server${suffix}`);
    if (options.dryRun) {
        return { executable, purrFile, packages: lowered.packages, outDir };
    }
    const command = await findPurr(options.purr, root);
    const args = ["build", sourceDir, "--server", "--embedded-clients", "-o", executable];
    if (options.mode === "release")
        args.push("--release");
    else if (options.mode === "distribution")
        args.push("--distribution");
    const result = await run(command, args, root);
    if (result.code !== 0) {
        const messages = said(result.output, root).map(m => inTypeScript(m, purrFile, lowered, root));
        if (messages.some(m => m.kind === "error")) {
            throw new Error(`purr: dedicated server build failed:\n${messages.map(m => m.text).join("\n")}`);
        }
        const trimmed = result.output.trim();
        throw new Error(`purr: purr build --server ended with exit code ${result.code}` +
            (trimmed ? `:\n${trimmed}` : " and printed no output"));
    }
    if (!existsSync(executable)) {
        throw new Error(`purr: purr build --server succeeded but did not produce ${executable}`);
    }
    return { executable, purrFile, packages: lowered.packages, outDir };
}
/**
 * Builds the CLI arguments for Purr's native dedicated server (`platform/src/serve.c`).
 * Relay and project key settings are passed through `serverEnv` (`PURR_RELAY`, `PURR_PROJECT_KEY`).
 */
export function serverArgs(options) {
    const args = [];
    if (options.anonymous !== false)
        args.push("--anonymous");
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
    if (options.udpOnly)
        args.push("--udp-only");
    if (options.frames !== undefined) {
        checkRange("frames", options.frames, 1, MAX_FRAMES);
        args.push("--frames", String(options.frames));
    }
    if (options.recordMatches !== undefined) {
        if (typeof options.recordMatches !== "string" || !options.recordMatches.trim()) {
            throw new Error("purr: recordMatches must be a non-empty folder path");
        }
        args.push("--record-matches", options.recordMatches);
    }
    return args;
}
/**
 * Builds the environment for spawning Purr's dedicated server, inheriting `process.env`
 * (including `PURR_HIDDEN`) and applying `relay` (`PURR_RELAY`), `projectKey` (`PURR_PROJECT_KEY`),
 * and any custom `env` overrides.
 */
export function serverEnv(options) {
    const env = { ...process.env };
    if (options.relay !== undefined)
        env.PURR_RELAY = options.relay;
    if (options.projectKey !== undefined)
        env.PURR_PROJECT_KEY = options.projectKey;
    if (options.env) {
        for (const [key, value] of Object.entries(options.env))
            env[key] = value;
    }
    return env;
}
/**
 * Spawns a built dedicated server with `stdio: "pipe"`, clean `PURR_HIDDEN` inheritance,
 * and `PURR_RELAY` / `PURR_PROJECT_KEY` forwarded via environment variables.
 */
export function spawnDedicatedServer(options) {
    if (!options || typeof options.executable !== "string" || !options.executable.trim()) {
        throw new Error("purr: spawnDedicatedServer requires options.executable (path to the built server binary)");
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
function validateBuildOptions(options) {
    if (!options || typeof options !== "object") {
        throw new Error(`purr: buildDedicatedServer expects an options object, got ${String(options)}`);
    }
    if (typeof options.root !== "string" || !options.root.trim()) {
        throw new Error("purr: buildDedicatedServer requires options.root (the project folder with tsconfig.json)");
    }
    if (options.mode !== undefined && !MODES.includes(options.mode)) {
        throw new Error(`purr: mode must be "debug", "release" or "distribution", got ${JSON.stringify(options.mode)}`);
    }
    if (options.tickRate !== undefined && (!Number.isInteger(options.tickRate) || options.tickRate < 1)) {
        throw new Error(`purr: tickRate must be a whole number from 1, got ${JSON.stringify(options.tickRate)}`);
    }
    if (options.maxPlayers !== undefined && (!Number.isInteger(options.maxPlayers) || options.maxPlayers < 1)) {
        throw new Error(`purr: maxPlayers must be a whole number from 1, got ${JSON.stringify(options.maxPlayers)}`);
    }
    if (options.maxRewind !== undefined && (typeof options.maxRewind !== "number" || !Number.isFinite(options.maxRewind) || options.maxRewind < 0)) {
        throw new Error(`purr: maxRewind must be a finite number >= 0 (seconds), got ${JSON.stringify(options.maxRewind)}`);
    }
    if (options.hostMigration !== undefined && typeof options.hostMigration !== "boolean") {
        throw new Error(`purr: hostMigration must be a boolean, got ${JSON.stringify(options.hostMigration)}`);
    }
    if (options.title !== undefined && (typeof options.title !== "string" || !options.title.trim())) {
        throw new Error(`purr: title must be a non-empty string, got ${JSON.stringify(options.title)}`);
    }
}
function checkRange(name, value, min, max) {
    if (!Number.isInteger(value) || value < min || value > max) {
        throw new Error(`purr: ${name} must be a whole number from ${min} to ${max}, got ${JSON.stringify(value)}`);
    }
}
function resolveTitle(root, explicit) {
    if (explicit !== undefined)
        return explicit;
    try {
        const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
        if (typeof pkg.name === "string" && pkg.name.trim())
            return pkg.name.trim();
    }
    catch {
        // No package.json or unreadable; fall back to "game".
    }
    return "game";
}
function safeBinaryName(title) {
    const unscoped = title.replace(/^@[^/]+\//, "");
    const cleaned = unscoped.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[.-]+|[.-]+$/g, "");
    return cleaned || "game";
}
function pathKey(path) {
    const plain = path.split("?")[0].replace(/\\/g, "/");
    return process.platform === "win32" ? plain.toLowerCase() : plain;
}
function shown(path, root) {
    const r = relative(root, path).split(sep).join("/");
    return r.startsWith("..") || isAbsolute(r) ? path.replace(/\\/g, "/") : r || ".";
}
function inTypeScript(message, purrFile, lowered, root) {
    if (!message.file || !message.line || pathKey(message.file) !== pathKey(purrFile))
        return message;
    const origin = lowered.origins[message.line - 1];
    if (!origin)
        return message;
    const [first, ...rest] = message.text.split("\n");
    const words = first.replace(/^((?:[A-Za-z]:)?[^:\n]+):(\d+):(\d+): /, "");
    const purrLine = lowered.purr.split("\n")[message.line - 1]?.trim();
    const notes = rest.filter(l => /^\s*= (note|help)/.test(l));
    const text = `${shown(origin.file, root)}:${origin.line}:${origin.column}: ${words}` +
        (purrLine ? `\n    in the Purr it became (${shown(purrFile, root)}:${message.line}): ${purrLine}` : "") +
        (notes.length ? `\n${notes.join("\n")}` : "");
    return { kind: message.kind, text, file: origin.file, line: origin.line, column: origin.column };
}
function run(command, args, cwd) {
    return new Promise(done => {
        let output = "";
        const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
        child.stdout.on("data", chunk => { output += chunk; });
        child.stderr.on("data", chunk => { output += chunk; });
        child.on("error", error => done({ code: -1, output: `purr: can't run ${command}: ${error.message}` }));
        child.on("close", code => done({ code: code ?? -1, output }));
    });
}
//# sourceMappingURL=server.js.map