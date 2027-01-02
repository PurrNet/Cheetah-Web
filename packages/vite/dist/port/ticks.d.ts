import ts from "@typescript/typescript6";
import { type Line } from "./classes.js";
import type { Calls } from "./calls.js";
import type { Edits } from "./edits.js";
import type { Loops } from "./loops.js";
import { type Units } from "./units.js";
/** What was done to a script, at its place in the text as it was. */
export interface Change {
    readonly file: ts.SourceFile;
    readonly at: number;
    readonly step: "simulated" | "tick";
    readonly what: string;
    readonly why: string;
}
/** What is left to do by hand, or to look at. */
export interface Note {
    readonly file: ts.SourceFile;
    readonly at: number;
    readonly message: string;
    /** The parameter that it's about. */
    readonly name?: string;
}
export interface Simulated {
    readonly changes: Change[];
    readonly left: Note[];
    /** The lines that change a field by the same each time: they go at the match's rate now. */
    readonly steps: Note[];
    /** The names of the ticks that the match calls. */
    readonly names: Set<string>;
}
/**
 * The names of `line`'s ticks that the match calls: each, but for one that another of them calls, as an `update` that calls
 * `this.tick(dt)` does, and for the page's loop where it's called so: `tick() { this.update(dt); requestAnimationFrame(() => this.tick()); }`.
 */
export declare function ticksOf(line: Line, calls: Calls, loops: Loops): Set<string>;
/** `isSplit`: it extends `Simulated` already, by split.ts. */
export declare function simulate(line: Line, units: Units, calls: Calls, loops: Loops, edits: (file: ts.SourceFile) => Edits, checker: ts.TypeChecker, isSplit?: boolean): Simulated;
//# sourceMappingURL=ticks.d.ts.map