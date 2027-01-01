import ts from "@typescript/typescript6";
/** The first of `uses` that may run once `n` has, within `root`: the method, or the block a variable is declared in. */
export declare function runsAfter(n: ts.Node, root: ts.Node, uses: readonly ts.Node[]): ts.Node | undefined;
/** Whether nothing after `s` runs once `s` has: every way through it ends in a jump. */
export declare function leaves(s: ts.Statement): boolean;
//# sourceMappingURL=flow.d.ts.map