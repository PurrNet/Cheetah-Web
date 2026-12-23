import type { Lowered } from "./lower/index.js";
type Inputs = readonly (readonly [string, string])[];
interface Stored {
    readonly version: number;
    /** The settings, shared libraries and root files the lowering had. */
    readonly key: string;
    /** Each file the lowering read, and what it was: a hash of the text, or size and time. */
    readonly inputs: Inputs;
    readonly lowered: StoredLowered;
    /** The purr web it led to: its key, and the files it wrote in `out`. */
    readonly built: {
        readonly key: string;
        readonly files: readonly string[];
    } | null;
}
type StoredLowered = Omit<Lowered, "assets" | "files" | "texts"> & {
    readonly assets: readonly (readonly [string, string])[];
    readonly files: readonly (readonly [string, Lowered["files"] extends ReadonlyMap<string, infer B> ? B : never])[];
    readonly texts: readonly (readonly [string, string])[];
};
export declare class BuildCache {
    private readonly file;
    /** `generated`: node_modules/.purr/game, beside which the cache is kept, one a build mode (the dev server's and
     *  `vite build`'s builds don't take each other's place). */
    constructor(generated: string, mode: string);
    /** What the lowering depends on besides its files: kept with it, and compared. */
    static key(settings: unknown, sharedKey: string, rootNames: readonly string[]): string;
    /** The lowering kept for `key`, if no file it read changed since; and the purr web it led to. */
    load(key: string): {
        lowered: Lowered;
        built: Stored["built"];
        inputs: Inputs;
    } | null;
    /** The files a lowering read, as they are now: asked as it ends, not when purr web has, or a file saved in between
     *  is kept as one the lowering read. */
    static inputs(files: readonly string[]): Inputs;
    /** Keeps a lowering that had no problem, the files it read, and the purr web it led to. */
    save(key: string, inputs: Inputs, lowered: Lowered, built: Stored["built"]): void;
}
/** purr web's output as it was left: each file `game.js` and the build wrote, still in `out`. */
export declare function outputFiles(out: string): string[];
/** A local installation can replace the web library and page scripts without relinking the CLI. */
export declare function toolKey(command: string, args: readonly string[]): string;
export {};
//# sourceMappingURL=cache.d.ts.map