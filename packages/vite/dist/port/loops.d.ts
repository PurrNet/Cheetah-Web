import ts from "@typescript/typescript6";
import type { Calls } from "./calls.js";
/** The tick that a line is run by, or the page's own frame or event. Undefined where nothing says. */
export type Runs = ts.Node | "page" | undefined;
export declare class Loops {
    private readonly calls;
    private readonly ticks;
    /** `ticks`: those of the match. */
    constructor(calls: Calls, ticks: ReadonlySet<ts.Node>);
    /** What runs `n`. */
    of(n: ts.Node): Runs;
    /** Whether `f` asks for the page's next frame, or a time, to be called again itself. */
    isLoop(f: ts.SignatureDeclaration): boolean;
    private up;
}
//# sourceMappingURL=loops.d.ts.map