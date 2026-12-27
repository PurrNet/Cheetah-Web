// A replay file (`.prw`) as its bytes have it: the match's WebAssembly and its assets. Nothing of Node's here, so a page
// reads one too.

const HEADER = 12;

export interface ReplayParts {
    module: WebAssembly.Module;
    /** The match's own assets, which the build reads. Empty for a game with none. */
    pack: Uint8Array;
    exports: Set<string>;
}

/** Throws when `file` isn't a replay file of a version this one runs. */
export async function readReplayFile(file: Uint8Array): Promise<ReplayParts> {
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
    const wasm = file.length > HEADER ? view.getUint32(4, true) : 0;
    if (!wasm || view.getUint32(0, false) !== 0x50525731 /* PRW1 */ || HEADER + wasm + view.getUint32(8, true) !== file.length)
        throw new Error("This is no replay file. Make one with `purr replay`.");
    const module = await WebAssembly.compile(file.slice(HEADER, HEADER + wasm));
    const exports = new Set(WebAssembly.Module.exports(module).map(e => e.name));
    if (["memory", "purr_replay_begin", "purr_replay_verify", "purr_replay_next"].some(name => !exports.has(name)) ||
        WebAssembly.Module.imports(module).some(i => i.kind !== "function" || i.module !== "wasi_snapshot_preview1"))
        throw new Error("This replay file is of another version. Make it again with `purr replay`.");
    return { module, pack: file.slice(HEADER + wasm), exports };
}

/** What a replay file is given of the machine it runs on: nothing. libc's own names for what it would print or exit with end it. */
export const host = { wasi_snapshot_preview1: new Proxy({}, { get: () => () => { throw new Error("The replay stopped itself."); } }) };
