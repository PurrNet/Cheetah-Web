import ts from "@typescript/typescript6";
export declare class Anys {
    private readonly checker;
    private readonly sources;
    /** What each variable, parameter and field is given, and the calls of each name: found once, when the first `any` is refused. */
    private found;
    /** ...and those of a name by what they call. */
    private readonly calledBy;
    private readonly whole;
    constructor(checker: ts.TypeChecker, sources: readonly ts.SourceFile[]);
    /** What to say of `node`, an `any` or an `unknown`, and what to write in its place where that is known. */
    said(node: ts.TypeNode): {
        readonly message: string;
        readonly as?: string;
    };
    /** All that `made` is given, by its start, by each line that sets it and by each call: null where that isn't known. */
    private givenTo;
    /** The calls that run `runs`. */
    private callsOf;
    private look;
    /** The items of what a list is given: `[a, ...more]` gives it a and each of more. */
    private itemsOf;
    /** The one type of all of `given`, as the code would write it at `at`: null where they have several, or one that has no name. */
    private oneOf;
    /** What the code calls `type`. */
    private nameOf;
}
//# sourceMappingURL=anys.d.ts.map