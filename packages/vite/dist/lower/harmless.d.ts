import ts from "@typescript/typescript6";
/** Every name listed, for the test that there is one. */
export declare const harmlessNames: readonly string[];
/** Whether a call, or a `new`, is of a member on the list. */
export declare function isHarmless(checker: ts.TypeChecker, node: ts.CallExpression | ts.NewExpression): boolean;
//# sourceMappingURL=harmless.d.ts.map