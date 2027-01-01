/**
 * `add(first: i32, ...more: i32[])` is read as `add(first: i32, more: i32[])`, and `this.add(1, 2, 3)` as `this.add(1, [2, 3])`:
 * a function of the match takes a list as it is, and JavaScript makes a new one for each call too (rewritten.ts).
 */
import ts from "@typescript/typescript6";
import { type Overrides } from "./overrides.js";
/** What follows a call's own arguments, or is around the last of them, as a list. */
export interface Rest {
    /** Which argument is the list's first. */
    readonly from: number;
    /** How many before it the call leaves out: `f()` of `f(a?: i32, ...more: i32[])`. */
    readonly without: number;
}
export declare class Rests {
    private readonly checker;
    private readonly files;
    private readonly overrides;
    private readonly isRead;
    /** `files`: those written again for the match. `isRead`: whether the function `f` in one is, with all its calls. */
    constructor(checker: ts.TypeChecker, files: ReadonlySet<ts.SourceFile>, overrides: Overrides, isRead: (f: ts.Node) => boolean);
    /** The last parameter of `f`, where it's one that is read as a list. */
    of(f: ts.Node | undefined): ts.ParameterDeclaration | null;
    /** What of the arguments of `call` is such a parameter's. Null where it takes none, or `...list` may be more than that. */
    in(call: ts.CallExpression | ts.NewExpression): Rest | null;
    /** Whether each method that `f` stands in for, or that stands in for it, has its list from the same place on: a call may run any of them. */
    private isEach;
    private isOverloaded;
}
//# sourceMappingURL=rests.d.ts.map