export interface ReplayParts {
    module: WebAssembly.Module;
    /** The match's own assets, which the build reads. Empty for a game with none. */
    pack: Uint8Array;
    exports: Set<string>;
}
/** Throws when `file` isn't a replay file of a version this one runs. */
export declare function readReplayFile(file: Uint8Array): Promise<ReplayParts>;
/** What a replay file is given of the machine it runs on: nothing. libc's own names for what it would print or exit with end it. */
export declare const host: {
    wasi_snapshot_preview1: {};
};
//# sourceMappingURL=file.d.ts.map