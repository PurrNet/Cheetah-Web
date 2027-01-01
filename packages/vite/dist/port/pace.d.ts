import ts from "@typescript/typescript6";
import type { Calls } from "./calls.js";
import { type Units } from "./units.js";
/** Not each frame: every `ms`, or null where that isn't known. */
export interface Pace {
    readonly ms: number | null;
}
export declare class Paces {
    private readonly checker;
    private readonly calls;
    private readonly units;
    constructor(checker: ts.TypeChecker, calls: Calls, units: Units);
    /** How often the page's `call` of a tick runs, where that isn't each frame. */
    of(call: ts.CallExpression): Pace | null;
    /** ...by what is around it, and by what calls the function it's in. */
    private up;
    private function;
    /** ...and the function that `use` hands over, `setInterval(game.update, 150)`. */
    given(use: ts.Node): Pace | null;
    /** What is called with the function that `use` names. */
    private handed;
    private every;
    /** A number as written, `1000 / 8` too. */
    private number;
    /** Whether `asked`, of an `if`, is whether long enough has gone by: `now - last < 150`, `frames % 8 === 0`. */
    private waits;
}
/** Whether the page, or an engine, calls the function that `use` names: each frame, after a time, or when something happens. */
export declare function takes(use: ts.Node): boolean;
//# sourceMappingURL=pace.d.ts.map