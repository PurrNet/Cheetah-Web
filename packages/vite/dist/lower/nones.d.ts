/**
 * What a reference is in TypeScript where it names nothing, when its type doesn't say: `door!: Door` is undefined until it's
 * set, and so is every field with no value in a project that isn't strict. The match has one none for both words, so which of
 * the two it is comes from every line of the game that gives the place something: a field that no line sets to null is only
 * ever undefined, and `this.door !== undefined` asks what the match can answer.
 */
import ts from "@typescript/typescript6";
import { type None } from "./maybe.js";
export declare class Nones {
    private readonly checker;
    private readonly sources;
    private readonly places;
    private readonly given;
    private readonly elsewhere;
    private readonly strict;
    /** The lines that ask for one of the two alone: `=== undefined`. */
    private readonly asked;
    /** All that what is asked for a word may have come from, by the word. */
    private readonly asksOf;
    private isRead;
    /** Whether any file has the word `undefined`. */
    private says;
    /** `sources`: every file of the project's own. */
    constructor(checker: ts.TypeChecker, sources: readonly ts.SourceFile[], options: ts.CompilerOptions);
    /** What `node` is where it has no value: null where no line leaves it without one. */
    of(node: ts.Expression): None | null;
    /** What `node` may be that its type doesn't say: undefined, of `name` after `const name: string = this.names[i]!`. */
    unsaid(node: ts.Expression): "null" | "undefined" | null;
    /** Whether the page has to read the field `place` as undefined where it names nothing: some line asks for that, and none for null. */
    onPage(place: ts.Node): boolean;
    /** Whether some line asks for `word` alone of what may have come from `flow`. */
    private isAsked;
    private readAll;
    /** ...of one whose type says nothing. */
    private wordOf;
    private at;
    private read;
    /** `unit === undefined`, `typeof unit === "undefined"`, `null !== unit` */
    private asks;
    private variable;
    /** `const { door } = this` */
    private taken;
    private field;
    private parameter;
    /** `{ door: null }`: of the type that is wanted there, such as what `Hall.spawn` takes. */
    private written;
    /** What a call hands on: each argument to its parameter, where the function is the game's own. */
    private call;
    private function;
    /** A member is what each class above it, and each interface it implements, has by that name. */
    private inherited;
    private asOne;
    /** Whatever `node` may be without a value, to `to`. */
    private flow;
    private gives;
    /** What a library's type has beside its value: `find(...): T | undefined`. */
    private said;
    /** The function of the game's own that a call runs. */
    private ownOf;
    private declarationOf;
}
//# sourceMappingURL=nones.d.ts.map