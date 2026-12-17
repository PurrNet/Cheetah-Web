import type { PurrFailure } from "./errors.js";
/** The program's last lines, kept as they're printed (purr.js hands them over a line at a time). */
export declare class Output {
    private readonly lines;
    heard(line: string): void;
    /** What's kept, oldest first. */
    all(): readonly string[];
}
/** @internal The running program, as purr.js gives it (`Purr.program()`): compiled, and where its code section's contents start. */
export interface RunningProgram {
    readonly module: WebAssembly.Module;
    readonly code: number;
}
/** What PWB0005 says of a program that stopped: its message's text after the code, and the same as data. */
export declare function described(error: unknown, output: readonly string[], program: RunningProgram | null, ended?: number): PurrFailure & {
    readonly message: string;
};
/**
 * Says a failure on the page, besides the PurrError the page's next call throws: a `purr:failure` event on the window,
 * whose `detail` is the error. A dev server's client hears it (@purrnet/vite's sends it to the terminal and the
 * overlay); this package knows none.
 */
export declare function reportFailure(error: Error): void;
//# sourceMappingURL=failure.d.ts.map