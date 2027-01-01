import ts from "@typescript/typescript6";
export interface Calls {
    /** The calls of `method`: of it, of what it overrides, and of the interface's it's there for. */
    of(method: ts.SignatureDeclaration): readonly ts.CallExpression[];
    /** Where `method` is named and not called: `requestAnimationFrame(this.loop)`. An arrow function written where it's handed over is there itself. */
    handed(method: ts.SignatureDeclaration): readonly ts.Expression[];
    /** What lines put in a variable or a field after it's made. Null for one that isn't known: `this.time++`, `[dt] = ...`. */
    puts(symbol: ts.Symbol): readonly (Put | null)[];
    /** Where the project makes an object of `node` with `new`. */
    made(node: ts.ClassLikeDeclaration): readonly ts.NewExpression[];
    /** Each place of the project that has the name `word`, whatever it means there. */
    named(word: string): readonly ts.Identifier[];
}
/** `to = by`, or `to += by`. */
export interface Put {
    readonly op: ts.SyntaxKind;
    readonly by: ts.Expression;
}
/** What `on.name` is declared as. */
export declare function memberDeclaration(checker: ts.TypeChecker, on: ts.PropertyAccessExpression): ts.Declaration | undefined;
export declare function callsOf(checker: ts.TypeChecker, sources: readonly ts.SourceFile[]): Calls;
//# sourceMappingURL=calls.d.ts.map