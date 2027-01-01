/**
 * An object of a class, given where an interface asks only for values it has: `dist(this, other)` of `dist(a: Vec, b: Vec)` with
 * `interface Vec { x: number; y: number }`. The match reads it as `dist({ x: this.x, y: this.y }, { x: other.x, y: other.y })`, which
 * is the same where what is called only reads the parameter, and changes nothing of the object before it has (forms.ts).
 */
import ts from "@typescript/typescript6";
/** What an argument is read as: an object of these `names`. Or why it can't be. */
export type Given = {
    readonly names: readonly string[];
} | {
    readonly why: "more";
    readonly to: ts.ParameterDeclaration;
} | {
    readonly why: "again";
} | {
    readonly why: "later";
    readonly by: ts.Expression;
};
export declare class GivenAs {
    private readonly checker;
    private readonly own;
    private readonly read;
    private readonly done;
    private readonly overrides;
    constructor(checker: ts.TypeChecker, sources: readonly ts.SourceFile[]);
    /** Each argument of `call` that is read as an object of its values. */
    in(call: ts.CallExpression): ReadonlyMap<ts.Expression, readonly string[]> | null;
    /** What the argument `e` of `call` is read as, or why it can't be. Null where it is no object of a class where an interface has all it asks for. */
    of(call: ts.CallExpression, e: ts.Expression): Given | null;
    private isGiven;
    /** What an interface asks for, where each is a value and `from` has it as a field. */
    private namesOf;
    /** Whether reading it runs the game's own code. */
    private isGetter;
    private isPlain;
    /** `f`, and what may run for it: a method of a class under it. */
    private standIns;
    private areOne;
    /** Whether `f` does nothing with its parameter `at` but read what it has, itself and through those it hands it to. */
    private onlyReads;
    private symbolOf;
    /** Whether `n`, a parameter's name, is only read there: `a.x`, `const { x, y } = a`, `a === null`, and `len(a)` of what only reads it too. */
    private isRead;
    /** What `f` does, by what it calls too. */
    private does;
    private doesIn;
    /** Whether `e` names an object that the function made itself: `const at = { x: 0, y: 0 };`. */
    private isNew;
    /** Whether `e` can be worked out once for each value, for the same each time: `this`, `this.target!`, `this.position.add(this.speed)`. */
    private isSteady;
}
//# sourceMappingURL=given-as.d.ts.map