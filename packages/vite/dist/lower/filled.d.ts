/** What `new Map([["low", 1], ["high", 9]])` starts with. */
import ts from "@typescript/typescript6";
/** A key of a new Map, and what it has there. */
export type Pair = readonly [key: ts.Expression, value: ts.Expression];
/** The pairs that `items` are, `["low", 1], ["high", 9]`. Null where one isn't written as a pair. `literal`: what an item is, where it may be a name. */
export declare function pairsIn(items: readonly ts.Expression[], literal?: (e: ts.Expression) => ts.Expression | undefined): readonly Pair[] | null;
/** What `node`, a `new Map(...)`, is written with. Null for a copy and for an empty one. */
export declare function pairsOf(node: ts.NewExpression): readonly Pair[] | null;
//# sourceMappingURL=filled.d.ts.map