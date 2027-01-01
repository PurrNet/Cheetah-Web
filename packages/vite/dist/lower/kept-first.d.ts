import ts from "@typescript/typescript6";
/** The object that the line `node` changes, where it's one that a list's `sort`, `filter` or `reduce` picks. */
export declare function pickedBy(node: ts.ExpressionStatement): ts.Expression | null;
/** Whether `list` is a new list of new objects: one written there, what `map` gives, or what a method of the game does (`isOwn`). */
export declare function isMade(list: ts.Expression, isOwn: (call: ts.CallExpression) => boolean): boolean;
/** Whether a line in `body` changes what one of the variables `names` has, or calls a method of it that may: `unit.hp--`, `unit.tags.push(1)`, `unit.hit()`. */
export declare function changesIn(body: ts.Node, names: ReadonlySet<ts.Symbol>, checker: ts.TypeChecker): boolean;
//# sourceMappingURL=kept-first.d.ts.map