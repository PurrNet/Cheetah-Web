export interface Said {
    readonly kind: "error" | "warning";
    /** All of it: where it is and what's wrong, then the lines under it (the source, `= note:`). */
    readonly text: string;
    /** Where it is, when it names a place: an absolute path, and its line and column from 1. */
    readonly file?: string;
    readonly line?: number;
    readonly column?: number;
    /** purr's code for it, and what's wrong with no place, kind or code before it. */
    readonly code?: string;
    readonly words?: string;
}
/** What a change to makes that run's result old: a file, or a folder's files whose names end with one of `kinds`. */
export interface Read {
    readonly file: string;
    readonly kinds?: string;
}
/** Whether the file at `path` is one of them. */
export declare function reads(read: Read, path: string): boolean;
/** The files of one, in one order. A folder in it with a purr.packages is a package of its own, which has its own. */
export declare function filesRead(read: Read): string[];
export interface Ran {
    readonly code: number;
    /** What needs fixing. One that failed always has an error. */
    readonly messages: readonly Said[];
    /** The command's answer (`purr schedule --bindings`). */
    readonly stdout: string;
    /** What purr read, also where it failed. */
    readonly reads: readonly Read[];
    /** What isn't purr's messages: the last words of a crash, or of a purr too old to have them. */
    readonly other: string;
}
/** What purr couldn't do, with its messages. */
export declare class PurrFailed extends Error {
    readonly messages: readonly Said[];
    constructor(messages: readonly Said[]);
}
/** A path as messages show it: from `root` where it's in there. */
export declare function shown(path: string, root: string): string;
/** A message at a place of `file`, worded as Vite's other errors are: `src/hero.ts:12:5: error: ...`. */
export declare function saidAt(root: string, kind: Said["kind"], file: string, line: number, column: number, text: string, code?: string): Said;
/** What went wrong with a purr that ran beside this, by all it wrote to stderr: its errors' own words, or a crash's last ones. */
export declare function wrongIn(stderr: string): string;
/** Runs purr in the project's folder, and hands it `input` where no other program of the machine reads it. */
export declare function runPurr(command: string, args: readonly string[], root: string, input?: string): Promise<Ran>;
/** A file's path as TypeScript and Vite name it: forward slashes, no query; the drive's letter in one case. */
export declare function pathKey(path: string): string;
//# sourceMappingURL=output.d.ts.map