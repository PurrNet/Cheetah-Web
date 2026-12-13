// The game's authenticator (purr({ authenticator: "./src/auth.ts" }), notes/authentication.md) as the build puts it in
// two places: in the page, where the game's module names it, and beside a dedicated server, which has no JavaScript in
// it: a program of its own, Node running the module and what it imports as one file, that the server starts and asks
// (platform/src/authenticator.h).

import { spawn } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin, PluginOption } from "vite";

/** The module's path, checked: what a game that names one has to be able to load, or it would let anyone in. */
export function authenticatorFile(named: unknown, root: string, where: string): string {
    if (typeof named !== "string" || !named.trim()) {
        throw new Error(`purr: ${where} must be the module that checks who joins, like "./src/auth.ts", not ${JSON.stringify(named)}`);
    }
    const file = resolve(root, named);
    if (!existsSync(file)) {
        throw new Error(`purr: ${where} names ${named}, and there's no ${file.replace(/\\/g, "/")}. Create it and export a class ` +
            "that extends MatchAuthenticator (from @purrnet/simulation), or remove the option to let anyone join");
    }
    return file;
}

/** What the page's copy of the game's module (game.js) ends with, so the game it exports has the authenticator. */
export function namedInPage(file: string, root: string): string {
    const path = file.replace(/\\/g, "/");
    return `import * as __purrAuthenticator from ${JSON.stringify(path)};
import { nameAuthenticator as __purrNameAuthenticator } from "@purrnet/simulation/binding";
__purrNameAuthenticator(game, __purrAuthenticator, ${JSON.stringify(relative(root, file).split(sep).join("/"))});
`;
}

/** What the project's vite.config names, for a server built without saying: a server that asks no one where its game's pages do would let anyone in. */
export async function namedInConfig(root: string): Promise<string | undefined> {
    const { loadConfigFromFile } = await import("vite");
    const loaded = await loadConfigFromFile({ command: "build", mode: "production" }, undefined, root);
    for (const plugin of await pluginsOf(loaded?.config.plugins)) {
        if (plugin.name === "@purrnet/vite") return (plugin.api as { options?: { authenticator?: string } } | undefined)?.options?.authenticator;
    }
    return undefined;
}

/** A config's plugins as one list: Vite takes lists in lists, and promises of either. */
async function pluginsOf(option: PluginOption): Promise<Plugin[]> {
    const plugin = await option;
    if (Array.isArray(plugin)) return (await Promise.all(plugin.map(pluginsOf))).flat();
    return plugin ? [plugin as Plugin] : [];
}

/** The server's path with no extension: what its authenticator's files are named after. */
function stemOf(executable: string): string {
    return executable.replace(/\.exe$/i, "");
}

/** Whether a built server has a check of who joins beside it. */
export function hasAuthenticator(executable: string): boolean {
    return existsSync(`${stemOf(executable)}.authenticator`);
}

/**
 * Puts the module's check beside the built server: `<server>.auth/` (Node, and the module with what it imports as one
 * file) and `<server>.authenticator`, which the server starts it by. Takes an older build's away where `file` is none.
 * A server for Linux names the purr that built it: elsewhere than on Linux, that has Linux' own Node of this one's version.
 */
export async function publishAuthenticator(executable: string, file: string | undefined, root: string, linux?: string): Promise<void> {
    const stem = stemOf(executable);
    rmSync(`${stem}.authenticator`, { force: true }); // Until this one is whole, the server lets no one in
    rmSync(`${stem}.auth`, { recursive: true, force: true });
    if (!file) return;
    const folder = `${stem}.auth`;
    mkdirSync(folder, { recursive: true });
    // Beside the project's packages, so what the module imports is found as the page's build finds it
    const entry = join(root, "node_modules", ".purr", "authenticator", "entry.mjs");
    mkdirSync(dirname(entry), { recursive: true });
    const shown = relative(root, file).split(sep).join("/");
    writeFileSync(join(dirname(entry), ".gitignore"), "*\n");
    writeFileSync(entry, `import * as named from ${JSON.stringify(file.replace(/\\/g, "/"))};
import { authenticatorOf, validated } from "@purrnet/simulation/binding";
import { runAuthenticator } from ${JSON.stringify(fileURLToPath(new URL("./authenticator-program.js", import.meta.url)).replace(/\\/g, "/"))};
runAuthenticator(() => authenticatorOf(named, ${JSON.stringify(shown)}), validated);
`);
    const { build, loadConfigFromFile } = await import("vite");
    const project = (await loadConfigFromFile({ command: "build", mode: "production", isSsrBuild: true }, undefined, root))?.config;
    try {
        await build({
            root,
            configFile: false,
            logLevel: "silent",
            ...(project?.resolve ? { resolve: project.resolve } : {}),
            ...(project?.define ? { define: project.define } : {}),
            publicDir: false,
            ssr: { noExternal: true, target: "node" },
            build: {
                ssr: entry,
                outDir: folder,
                emptyOutDir: false,
                target: "node20",
                minify: false,
                rollupOptions: { output: { format: "es", entryFileNames: "authenticator.mjs", codeSplitting: false } },
            },
        });
    } catch (error) {
        throw new Error(`purr: ${shown} can't be added to the dedicated server to check who joins: ` +
            `${error instanceof Error ? error.message : String(error)}`);
    }
    const fetched = linux !== undefined && !(process.platform === "linux" && process.arch === "x64") ? await linuxNode(linux) : undefined;
    const node = process.platform === "win32" && !fetched ? "node.exe" : "node";
    copyFileSync(fetched ?? process.execPath, join(folder, node));
    if (process.platform !== "win32") chmodSync(join(folder, node), 0o755);
    const from = dirname(fetched ?? process.execPath);
    for (const licence of [join(from, "LICENSE"), join(from, "..", "LICENSE")]) {
        if (!existsSync(licence)) continue;
        copyFileSync(licence, join(folder, "NODE_LICENSE.txt"));
        break;
    }
    // A Node of a system's packages (Homebrew, apt) leans on libraries of this machine
    const leans = Object.entries(process.config.variables).some(([name, value]) => name.startsWith("node_shared") && String(value) === "true");
    if (leans && !fetched) {
        console.warn(`purr: the server checks who joins with a copy of ${process.execPath}, which needs this ` +
            "machine's libraries. To run the server on another machine, build it with Node from https://nodejs.org");
    }
    // Run once as the server will: the module loads where there's no page, and exports one authenticator
    const own = fetched ? process.execPath : join(folder, node); // Linux' runs there alone: this one, of its version, tries it
    const started = await run(own, ["--version"]);
    if (started.code !== 0) {
        throw new Error(`purr: a copy of ${process.execPath} doesn't start, but the dedicated server needs one to check who joins. ` +
            `Run purr-server with Node from https://nodejs.org\n${started.output.trim()}`);
    }
    const tried = await run(own, [join(folder, "authenticator.mjs"), "--check"]);
    if (tried.code !== 0) {
        throw new Error(`purr: ${shown} doesn't run in the dedicated server, which checks who joins without a page ` +
            `(no window or document). Move code that needs the page into getClientPayload:\n${tried.output.trim() || `it ended with ${tried.code}`}`);
    }
    const there = basename(folder);
    writeFileSync(`${stem}.authenticator`, `./${there}/${node}\n${there}/authenticator.mjs\n`);
}

/** Linux' own Node of this one's version, fetched once a machine by purr. */
async function linuxNode(purr: string): Promise<string> {
    const version = process.versions.node;
    const ran = await run(purr, ["runtime", "node", version], 1800000);
    const folder = ran.output.trim().split(/\r?\n/).pop()?.trim();
    if (ran.code !== 0 || !folder) {
        throw new Error(`purr: couldn't get Node ${version} for Linux, which the server's join check needs:\n${ran.output.trim()}`);
    }
    return join(folder, "node");
}

function run(command: string, args: readonly string[], timeout = 30000): Promise<{ code: number; output: string }> {
    return new Promise(done => {
        let output = "";
        const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true, timeout });
        child.stdout.on("data", chunk => { output += chunk; });
        child.stderr.on("data", chunk => { output += chunk; });
        child.on("error", error => done({ code: -1, output: error.message }));
        child.on("close", code => done({ code: code ?? -1, output }));
    });
}
