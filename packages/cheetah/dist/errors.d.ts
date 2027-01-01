/** What went wrong, as a code to test: `if (error.code === "PWB0004")`. */
export type PurrErrorCode = "PWB0001" | "PWB0002" | "PWB0003" | "PWB0004" | "PWB0005" | "PWB0006" | "PWB0007" | "PWB0008" | "PWB0009" | "PWB0010" | "PWB0011" | "PWB0012" | "PWB0013" | "PWB0014" | "PWB0015" | "PWB0016" | "PWB0017" | "PWB0018" | "PWB0020" | "PWB0019" | "PWB0076";
/** A line in the game's source. */
export interface SourceAt {
    /** The source file. */
    readonly file: string;
    /** The line in it, from 1. */
    readonly line: number;
    /** 0 when unknown. */
    readonly column: number;
}
/** Details of why the game stopped (PWB0005). */
export interface PurrFailure {
    /** The line that failed. Missing in a --distribution build, or when the failure wasn't in the game's code. */
    readonly at?: SourceAt;
    /** The game's calls at the failure, innermost first. The first is `at`. */
    readonly trace?: readonly SourceAt[];
    /** Why it stopped, like "assertion failed at ..." or "memory access out of bounds". */
    readonly reason?: string;
    /** The last lines the game printed before it failed, oldest first. */
    readonly output?: readonly string[];
}
/** What the packages throw. `code` says what went wrong, and `message` what to do about it. */
export declare class PurrError extends Error implements PurrFailure {
    /** Stable code identifying the failure. */
    readonly code: PurrErrorCode;
    /** The line that failed. Missing in a --distribution build, or when the failure wasn't in the game's code. */
    readonly at?: SourceAt;
    /** The game's calls at the failure, innermost first. The first is `at`. */
    readonly trace?: readonly SourceAt[];
    /** Why the game stopped, like "assertion failed at ..." or "memory access out of bounds". */
    readonly reason?: string;
    /** The last lines the game printed before it failed, oldest first. */
    readonly output?: readonly string[];
    constructor(code: PurrErrorCode, message: string, options?: {
        cause?: unknown;
    } & PurrFailure);
}
/** For a renderer that draws in 3D: throws for a match that counts in pixels (`purr({ pixels: true })`), which is a 2D renderer's. */
export declare function inMeters(game: {
    readonly pixels?: number;
} | undefined, renderer: string): void;
/** A value as a message names it: its kind and, for a short one, itself. */
export declare function described(value: unknown): string;
//# sourceMappingURL=errors.d.ts.map