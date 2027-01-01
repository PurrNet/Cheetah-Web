import ts from "@typescript/typescript6";
import type { Classes } from "./classes.js";
import { type Helpers } from "./helpers.js";
export interface Having {
    readonly name: ts.Symbol;
    readonly made: ts.VariableDeclaration | ts.BindingElement | ts.ParameterDeclaration;
    /** It's a list or a Map of its own, with the same objects in it: `[...this.bag]`. */
    readonly copied: boolean;
}
/** Where a variable that may have an object still is used. */
export interface Had {
    readonly name: ts.Symbol;
    readonly use: ts.Identifier;
    readonly copied: boolean;
}
export declare class Havings {
    private readonly checker;
    private readonly classes;
    private readonly helpers;
    private readonly sources;
    /** The variables that may have an object, or a list of them, that each field or variable keeps. */
    private known;
    private readonly calls;
    constructor(checker: ts.TypeChecker, classes: Classes, helpers: Helpers, sources: readonly ts.SourceFile[]);
    /** The variables but `but` that may have the object the statement `by` takes out of `kept`, and are used after that. */
    after(by: ts.Node, kept: ts.Symbol, but?: ts.Symbol): Had[];
    /** The variables that may have an object of what `kept` keeps, or have had since it was taken out. */
    haveHad(kept: ts.Symbol): readonly Having[];
    /** Whether what `v` has was out of its place already when `at` runs: `const slot = this.bag.pop()!;`. */
    goneBefore(v: Having, at: ts.Node): boolean;
    /**
     * Where a variable that may have the object which `by` takes out of `kept` and hands on is used once that was changed where it
     * went: `const top = this.bag[0]!; const gone = this.bag.shift()!; gone.count = 0;`. The match's copy in `top` is from before.
     * `to`: the variable it went to.
     */
    changedSince(by: ts.CallExpression, kept: ts.Symbol): Had & {
        readonly to: ts.Symbol | null;
    } | null;
    /** What an object of `held` is or has in it that a variable could name: itself, its lists, the structs in those. */
    private partsOf;
    private keyOf;
    /** Whether `n` changes something that is one of `types` or in one: `card.count -= 1`, `card.tags.push(1)`. */
    private changesA;
    /** Whether what `v` has was in no place any more when it got it: `const slot = this.bag.pop()!;`, a parameter that only gets such. */
    private isNew;
    /** Where `root` uses the variable `name`, but to ask whether it has one. */
    uses(name: ts.Symbol, root: ts.Node): ts.Identifier[];
    /** Whether `v` names what the object was taken out of, or what that is in, and so has it no more either: `const bag = this.bag;`. */
    private sees;
    /** The variables that `place` is found by: `row`, of `row.slots` in `for (const row of this.rows)`. */
    private through;
    /** Whether the variable `name` is given what `n` is in. */
    private gives;
    private find;
    /** Adds what keeps an object that the value `node` may be or have in it: fields, and variables by which it got there. `copied`: only what is in it. */
    private of;
    private ofVariable;
    /** What `n` puts in the variable `name`: `slot = other;`, `mine.push(other);`, `pair.a = other;`. */
    private putIn;
    private isIn;
    private symbolOf;
}
//# sourceMappingURL=having.d.ts.map