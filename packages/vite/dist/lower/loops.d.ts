/**
 * Loops that the match has as another: `for (let i = 0, j = 9; i < j; i++, j--)`, whose variables and steps are lines of their
 * own then, and `continue outer;` of a loop with a name, which leaves the loops in it one by one (rewritten.ts).
 */
import ts from "@typescript/typescript6";
/** The parts of `i++, j--`, in order. */
export declare function partsOf(e: ts.Expression | undefined): readonly ts.Expression[];
/**
 * Whether `e` is one that a loop has as its step: a variable's `i++`, `i += 2`. (A text's `line += "-"` and `this.at++` are lines of their own, and so
 * is `at = came.get(at)`, which may be undefined)
 */
export declare function isLoopStep(checker: ts.TypeChecker, e: ts.Expression): boolean;
/** Whether `type` may be undefined. */
export declare function mayBeNone(type: ts.Type): boolean;
/** Whether `node` begins with other than one variable, or goes on by other than one step. */
export declare function isApart(checker: ts.TypeChecker, node: ts.ForStatement): boolean;
/** The count of `Array(n).keys()`, which is 0, 1 and on to n - 1. */
export declare function countOf(e: ts.Expression): ts.Expression | null;
/** Whether `e` is `Array(n)` or `new Array(n)`. */
export declare function isArrayOf(e: ts.Expression): e is ts.CallExpression | ts.NewExpression;
/** What `break` leaves. */
export declare function isLeft(node: ts.Node): boolean;
/** The loop that `continue outer;` and `break outer;` name, or null where it's none or the name is no loop's. */
export declare function loopNamed(node: ts.BreakOrContinueStatement): ts.IterationStatement | null;
/** The loop that the label is of. */
export declare function loopOf(node: ts.LabeledStatement): ts.IterationStatement | null;
//# sourceMappingURL=loops.d.ts.map