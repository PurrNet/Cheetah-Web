import ts from "@typescript/typescript6";
import { type At } from "./changes.js";
/** What an expression of constants gives. */
export type Known = number | string | boolean;
/** Something declared outside the classes, and what it starts as. */
export interface Constant {
    readonly name: string;
    readonly symbol: ts.Symbol;
    readonly node: ts.VariableDeclaration | ts.BindingElement | ts.PropertyDeclaration | ts.ExportAssignment;
    readonly start: ts.Expression;
}
/** Whether `n` asks for `this`. */
export declare function saysThis(n: ts.Node): boolean;
export declare class Outside {
    private readonly checker;
    private readonly sources;
    private readonly memberOf;
    private readonly simulates;
    private readonly known;
    private readonly found;
    private readonly changes;
    private readonly anywhere;
    /** What the match reads of each constant that has an object. */
    readonly reads: Map<Constant, Map<string, At>>;
    private readonly follows;
    /**
     * `sources`: every file of the project's own. `memberOf`: what an enum's member is. `simulates`: whether a class is the match's,
     * whose own code the lowering follows an object through.
     */
    constructor(checker: ts.TypeChecker, sources: readonly ts.SourceFile[], memberOf: (e: ts.Expression) => number | string | undefined, simulates: (cls: ts.ClassDeclaration) => boolean);
    /** The constant that `e` names: `TAU`, `Config.SPEED` of an `import * as Config` or of a class's static. Null for anything else. */
    named(e: ts.Expression): Constant | null;
    private constantOf;
    /** `SPEED` of `const { SPEED } = CONFIG;`, as CONFIG has it. */
    private taken;
    /** What `e` gives, where that is worked out of constants alone: a number, a text or a boolean. Undefined for anything else. */
    value(e: ts.Expression): Known | undefined;
    private worked;
    private sum;
    private isMath;
    /**
     * What the constant or the part of one that `e` names is written as: `20` for CONST.ship.size. Undefined where `e` names none, or one
     * that a line changes in the `parts` that are read of it.
     */
    private read;
    /**
     * What is read of `e` where it's written: ["ship", "size"] of CONFIG in `CONFIG.ship.size`, a list's place as null, each name of
     * `const { speed, lives } = RULES`, and [] where it's all of it, as for a method's call.
     */
    parts(e: ts.Expression): readonly At[];
    /** The constant that `e` names or is a part of, and the way to `e` from there: CONST of `CONST.ship.size`. */
    private rooted;
    root(e: ts.Expression): Constant | null;
    /** ...that has the object `e` gives, by a search or by a variable's name too: `LEVELS.find(l => l.hp > 1)`, `level` of `for (const level of LEVELS)`. */
    source(e: ts.Expression): {
        readonly constant: Constant;
        readonly at: At;
    } | null;
    /** `e` itself, or what the constant it names is written as, through every name on the way. */
    follow(e: ts.Expression, parts?: readonly At[]): ts.Expression;
    /** `{ ... }` of `Object.freeze({ ... })`. */
    private frozen;
    /** The list or the object that `e` is or names. */
    literal(e: ts.Expression, parts?: readonly At[]): ts.ArrayLiteralExpression | ts.ObjectLiteralExpression | undefined;
    /** The items of a list, those of `...OTHER` too, of which `parts` are read. Undefined where some aren't known. */
    items(list: ts.ArrayLiteralExpression, parts?: readonly At[]): readonly ts.Expression[] | undefined;
    /** What each name of an object is, those of `...BASE` too, the last of a name's. Undefined where some aren't known. */
    fields(object: ts.ObjectLiteralExpression, parts?: readonly At[]): ReadonlyMap<string, ts.Expression> | undefined;
    private member;
    /**
     * Whether a line changes one of these `parts` of `constant`, or what is in one. `everywhere`: by what the match's own code puts it in
     * too, which `Sharing` asks of where it's put there. Where not even that changes it, the match's copy is as good as the one TypeScript has.
     */
    changed(constant: Constant, parts: readonly At[], everywhere?: boolean): boolean;
    /** ...of the constant that `e` is or is a part of, in what is read of it there. */
    isChanged(e: ts.Expression): boolean;
    /** The match has what `e` reads of constants, as it's written: `parts` of the one that `e` is, or each that it names. */
    use(e: ts.Expression, parts?: readonly At[]): void;
}
//# sourceMappingURL=outside.d.ts.map