import ts from "@typescript/typescript6";
/** Whether what's handed on after a `?.` of the chain `node` ends does something (`runs`), or only reads more than is at hand. `gives`: whether a call only works something out. */
export declare function handedOn(checker: ts.TypeChecker, node: ts.Expression, gives: (call: ts.CallExpression) => boolean): "runs" | "reads" | null;
//# sourceMappingURL=handed.d.ts.map