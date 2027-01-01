/**
 * Which lines ask if a value is there: `this.first() ?? "none"`, `const t = this.first(); if (t === undefined)`, `this.show(t)`
 * of a parameter that may be left out. Where one does, what gives the value has undefined too, whatever its type says (gives.ts).
 */
import ts from "@typescript/typescript6";
export declare class Asks {
    private readonly checker;
    private readonly named;
    constructor(checker: ts.TypeChecker);
    /** Whether the code asks if `e`, or a variable that has it, is there. `isHanded` is told where it's given back. `seen`: the variables that have it. */
    of(e: ts.Expression, isHanded: () => void, seen?: Set<ts.Symbol>): boolean;
    /** The variables that have `e` as it is, those that have one of them too, each once. */
    having(e: ts.Expression, all: Set<ts.VariableDeclaration>): void;
    /** The variable that a line gives `e`, which says no type: `const t = e;`, `t = e`, `[t, u] = [u, e]`. */
    private putIn;
    /** Where the function around it reads the variable `made`, and where it's set. None the second time, of those `seen`. */
    private uses;
    /** Whether `if (e)` asks if it's there. (0, "" and false are what the match has there, and as false as undefined is) */
    private isTruth;
    /** Whether `e` is given to what may have nothing, as a parameter that may be left out: the project's own, as the others take 0 for it. */
    private isForNone;
}
/** Whether `e` is put in a text as it is, which shows a missing one as undefined: `${e}`, `"slot " + e`, `String(e)`. */
export declare function isShown(checker: ts.TypeChecker, e: ts.Expression): boolean;
/** What the name `n` is of, and that of `{ n }`. */
export declare function valueOf(checker: ts.TypeChecker, n: ts.Identifier): ts.Symbol | undefined;
//# sourceMappingURL=asks.d.ts.map