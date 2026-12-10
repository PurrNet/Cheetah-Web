export type PurrErrorCode = "PWB0001" | "PWB0002" | "PWB0003" | "PWB0004" | "PWB0005" | "PWB0006" | "PWB0007" | "PWB0008" | "PWB0009" | "PWB0010" | "PWB0011" | "PWB0012" | "PWB0013" | "PWB0014" | "PWB0015" | "PWB0016";
/** A place in the game's source, as the build's line table names it: the file's path on the machine that built it. */
export interface SourceAt {
    readonly file: string;
    readonly line: number;
    /** 0 where the table says no column. */
    readonly column: number;
}
/** What PWB0005 knows of why the program stopped, besides its message. */
export interface PurrFailure {
    /** The game's line it failed at; absent where the build has no line table (--distribution) or the failure wasn't in the game's code. */
    readonly at?: SourceAt;
    /** The game's calls it failed in, innermost first (`at` is the first): a function, and what called it. */
    readonly trace?: readonly SourceAt[];
    /** What stopped it, as the runtime said it ("assertion failed at ...") or the browser did ("memory access out of bounds"). */
    readonly reason?: string;
    /** The last lines the program printed before it failed, oldest first. */
    readonly output?: readonly string[];
}
export declare class PurrError extends Error implements PurrFailure {
    /** Which refusal this is: notes/three/README.md lists them. */
    readonly code: PurrErrorCode;
    readonly at?: SourceAt;
    readonly trace?: readonly SourceAt[];
    readonly reason?: string;
    readonly output?: readonly string[];
    constructor(code: PurrErrorCode, message: string, options?: {
        cause?: unknown;
    } & PurrFailure);
}
/** A value as a message names it: its kind and, for a short one, itself. */
export declare function described(value: unknown): string;
//# sourceMappingURL=errors.d.ts.map