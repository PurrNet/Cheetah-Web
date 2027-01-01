import ts from "@typescript/typescript6";
/** A `??` or a `?:`, without the parentheses around it. */
export type Either = ts.ConditionalExpression | ts.BinaryExpression;
/** `node` where it's a `??` or a `?:` whose sides are of two kinds that text shows: a number and a string. */
export declare function eitherShown(checker: ts.TypeChecker, node: ts.Expression): Either | null;
//# sourceMappingURL=shown.d.ts.map