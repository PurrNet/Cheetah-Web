// Which purr builds the game: the one the plugin's options name, then the one PURR_COMMAND names, then this
// package's own (the one its purr.json names, fetched once a machine and version into the folder the Unity package
// and the Godot addon keep theirs in: notes/three/purr-fetch.md), then, only where the package names none (a
// checkout's), the `purr` on PATH.

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchPurr, type Job } from "./fetch.js";

/** Where the archives are, in place of the release's `source` (a mirror, a test's server). */
const SOURCE_VARIABLE = "PURR_RELEASES";
/** The folder fetched purrs are kept in, in place of the user's own. */
const FOLDER_VARIABLE = "PURR_TOOLCHAINS";
const NAME_ANOTHER = "set another purr with purr({ purr }) in vite.config or PURR_COMMAND";

interface Release {
    /** The release file's path, said where it can't be read. */
    readonly file: string;
    readonly version: string;
    /** The first wait before asking again, in milliseconds (a test's is shorter). */
    readonly retryMs: number;
}

let release: Release | null = null;
/** Each folder's fetch while it goes on: a build that asks meanwhile waits for the same one. */
const fetching = new Map<string, Promise<void>>();

/**
 * Which release file and version the package's own purr is read from: its own purr.json and package.json's version
 * unless a test names others (`file` null goes back to the package's own).
 */
export function useRelease(file: string | null, version?: string, retryMs = 1000): void {
    release = file === null ? null : { file: resolve(file), version: version ?? packageVersion(), retryMs };
}

/** The purr to run, or a refusal that says how to get one. Waits for the package's own while it's fetched. */
export async function findPurr(named: string | undefined, root: string): Promise<string> {
    const given = named ?? process.env.PURR_COMMAND ?? process.env.PURR;
    if (given) {
        const path = isAbsolute(given) ? given : resolve(root, given);
        if (!existsSync(path)) {
            const source = named ? "purr({ purr })" : process.env.PURR_COMMAND ? "PURR_COMMAND" : "PURR";
            throw new Error(`purr: ${source} is ${path}, which doesn't exist. Set it to the bin/purr of a purr installation.`);
        }
        return path;
    }
    const job = ownPurr(root);
    if (job) {
        if (!existsSync(job.command)) {
            let going = fetching.get(job.folder);
            if (!going) {
                going = fetchPurr(job).finally(() => fetching.delete(job.folder));
                fetching.set(job.folder, going);
            }
            await going;
        }
        return job.command;
    }
    for (const folder of (process.env.PATH ?? "").split(delimiter)) {
        for (const name of process.platform === "win32" ? ["purr.exe", "purr.cmd"] : ["purr"]) {
            if (folder && existsSync(join(folder, name))) return join(folder, name);
        }
    }
    throw new Error("purr: can't find purr to build the game. Install it from https://purrnet.dev, or set its path with " +
        "purr({ purr: \"<path to bin/purr>\" }) in vite.config or the PURR_COMMAND environment variable.");
}

/** Older installations print this before listing the commands they know. Keep game errors on their usual path. */
export function webCommandError(command: string, output: string): string | null {
    if (!/^purr: unknown command ['"]web['"]\s*$/m.test(output)) return null;
    return `The selected purr ("${command}") doesn't support the web command. ` +
        "Set PURR_COMMAND to the absolute path of a matching Cheetah installation's bin/purr (bin/purr.exe on Windows), " +
        "or update purr({ purr }) in vite.config if set.\n" + output.trim();
}

/** The package's own purr, from its purr.json: null where it names none (a checkout's); a refusal where it can't be had. */
function ownPurr(root: string): Job | null {
    const { file, version, retryMs } = release ?? {
        file: fileURLToPath(new URL("../purr.json", import.meta.url)), version: packageVersion(), retryMs: 1000,
    };
    if (!existsSync(file)) return null;
    let read: { source?: unknown; archives?: unknown };
    try {
        read = JSON.parse(readFileSync(file, "utf8"));
        if (!read || typeof read !== "object" || (read.archives !== undefined && !Array.isArray(read.archives))) throw 0;
    } catch {
        throw new Error(`purr: can't read @purrnet/vite's purr.json (${file}). Reinstall @purrnet/vite, or ${NAME_ANOTHER}.`);
    }
    const archives = (read.archives ?? []) as Record<string, unknown>[];
    if (archives.length === 0) return null;
    const host = hostName();
    const of = (name: string) => archives.find(a => a && typeof a === "object" && a.host === name);
    // An x64 purr runs on Windows on Arm
    const archive = of(host) ?? (host === "windows-arm64" ? of("windows-x64") : undefined);
    if (!archive) {
        throw new Error(`purr: purr ${version} has no release for this system (${host}). Build purr from source and set its path ` +
            "with purr({ purr }) in vite.config or the PURR_COMMAND environment variable.");
    }
    const sha256 = String(archive.sha256 ?? "").trim().toLowerCase();
    const name = String(archive.name ?? "");
    const bytes = Number(archive.bytes ?? 0);
    if (!/^[0-9a-f]{64}$/.test(sha256) || !(Number.isSafeInteger(bytes) && bytes > 0) || !name || /[\\/]/.test(name)) {
        throw new Error(`purr: @purrnet/vite's purr.json (${file}) has a bad entry for ${host}. ` +
            `Reinstall @purrnet/vite, or ${NAME_ANOTHER}.`);
    }
    const source = process.env[SOURCE_VARIABLE] || String(read.source ?? "");
    const url = source.includes("{name}")
        ? source.replaceAll("{version}", version).replaceAll("{name}", name)
        : `${source.replace(/\/+$/, "")}/v${version}/${name}`;
    const folder = join(resolve(process.env[FOLDER_VARIABLE] || join(localData(), "PurrNet", "Cheetah", "purr")),
        `${version}-${sha256.slice(0, 12)}`);
    // What is half fetched is a project's own: two projects fetching one version write two files, and the first to
    // finish makes the folder
    const mark = createHash("sha256").update(resolve(root)).digest("hex").slice(0, 8);
    const executable = process.platform === "win32" ? "purr.exe" : "purr";
    return {
        version, url, folder, bytes, sha256, executable, retryMs,
        command: join(folder, "bin", executable),
        part: `${folder}.${mark}.part`,
        unpacking: `${folder}.${mark}.unpacking`,
        otherwise: "The next build tries again (a dev server start, a save or vite build). You can also " +
            `unpack ${url} to ${folder}, or ${NAME_ANOTHER}.`,
    };
}

function packageVersion(): string {
    const read = JSON.parse(readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8"));
    return String(read.version);
}

function hostName(): string {
    const cpu = process.arch === "arm64" ? "arm64" : "x64";
    const system = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" : "linux";
    return `${system}-${cpu}`;
}

// The user's local application data, as .NET's LocalApplicationData names it, so the Unity package's purr, the Godot
// addon's and this package's are one folder
function localData(): string {
    if (process.platform === "win32") return process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
    if (process.platform !== "darwin" && process.env.XDG_DATA_HOME) return process.env.XDG_DATA_HOME;
    return join(homedir(), ".local", "share");
}
