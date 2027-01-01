/**
 * Objects whose type has no name: `spots: { x: number; y: number }[]`, `const best = { of: null, far: 9 }`, `return { min, max };`.
 * The match's structs have names, so the lowering reads each such type as one that is declared (rewritten.ts), `Object_x_y`.
 * Objects that the code gives to each other have one type, which TypeScript tells: the type of a value has the `{ ... }` that made
 * it. One that is given to a type of the game's own is of that type, and a field is a whole number where all that it gets is.
 */
import ts from "@typescript/typescript6";
/** A field of such a type: what it's written as, and by whom. */
interface Field {
    readonly name: string;
    readonly text: string;
    readonly maybe: boolean;
    readonly from: ts.Node;
}
/** Such a type, declared at the end of the first file that has one. */
export interface Shape {
    readonly name: string;
    readonly file: ts.SourceFile;
    /** What is said of it. */
    readonly said: string;
    readonly fields: readonly Field[];
    /** The game's own type that it is. */
    readonly own?: ts.Type;
}
export declare class Objects {
    private readonly checker;
    private readonly files;
    private readonly isMatchs;
    private readonly isPages;
    private readonly isTaken;
    private readonly shapes;
    private readonly nodes;
    private readonly groups;
    private readonly linked;
    private readonly whole;
    /** The constants outside the classes that the match reads, and what of them it reads by a key, and whole. */
    private readonly outer;
    private readonly tables;
    private readonly wholes;
    /** The object types with no name that the match's code says, and the types of the game's that it names. */
    private readonly asked;
    private readonly named;
    private looked;
    /** `files`: those that are read so. `isMatchs`: whether a place in them is the match's, and `isPages` whether it begins what is the page's. */
    constructor(checker: ts.TypeChecker, files: ReadonlySet<ts.SourceFile>, isMatchs: (node: ts.Node) => boolean, isPages: (node: ts.Node) => boolean, isTaken: (name: string) => boolean);
    /** Every object and type of those files, before the first is written. */
    private look;
    /** What `n`, which is the match's, gives to what. `later`: the constants outside the classes that it reads. */
    private linksOf;
    /** The object types in `node`, which the match says, and in what the types of the game's that it names are. */
    private typesIn;
    /** Whether `start` is what one of our functions makes of what it's given: `defineEntity({ state: Runner })`. */
    private isMade;
    /** The constant outside the classes that `name` reads is the match's too, and what it starts as. */
    private reads;
    /** `{ rat: { hp: 3 }, orc: { hp: 9 } }`, where each has the same fields. */
    private tableOf;
    /** What a class's own members give in place of those above it. */
    private inherits;
    private itemOf;
    /** One of `a` is given to `b`, or both to one: what each has at one place is of one type. */
    private link;
    /** What a list, a Map or a Promise holds. */
    private partsOf;
    /** `type`, and every nameless one in it, is a library's to read. */
    private isTheirs;
    private groupOf;
    private join;
    /** The field `name` of `of` gets `value`: null for what isn't told. */
    private put;
    /** The fields that `place = value` sets, each with what it gets: null for one that isn't told. */
    private setsIn;
    /** What the object `node` gives its fields. */
    private takes;
    /** What the field `field` gets, where it's one of an object's that says no type. */
    private filled;
    /** The object or the written type that `type`, which has no name, is of. */
    private nodeOf;
    private namelessIn;
    /** What the type `node` is read as: null where it's the alias's that names it, or none that the match can have. */
    typed(node: ts.TypeLiteralNode): Shape | null;
    /** What the type `node` says of its fields, each in its own words. Null where one is nothing that a struct has. */
    private fieldsOf;
    /** `node` as another file can have it: its own words, with a name for each object type in it. */
    private textOfNode;
    /** Whether `node` names a type parameter, or a library's type, which no struct has. */
    private isNone;
    /** What makes two such types one: their fields in the order of their names, and where the types of those are from. */
    private keyOf;
    private shape;
    /** The game's own type `type`, as the shape of what is given to it. */
    private own;
    /** How a line of `file` names it. */
    nameIn(shape: Shape, file: ts.SourceFile): string;
    all(): Iterable<Shape>;
    /** Those that `file` declares. */
    of(file: ts.SourceFile): readonly Shape[];
    /** The type `type` as a line can write it, with a name for each object type in it: null where it can't. */
    text(type: ts.Type, at: ts.Node): string | null;
    /** What the object or the type `node`, which has no name, is called in the file of `at`. */
    private nameAt;
    private shapeOf;
    /** Whether the game's own `type` has just these fields, and an i32 for none that may be a fraction. */
    private isLike;
    /** What the field `p` is in all of `group`: `T | null` where one gives it null. */
    private textOf;
    /** The type that `value` says, in its own words: `new Map<i32, string>()`, `[] as i32[]`, a field with one. Null where `file` can't have those. */
    private wordsOf;
    /** The type that is written after the name `made` declares, `const best: Object_of_far = { ... }`: null where TypeScript needs none. */
    declared(made: ts.VariableDeclaration | ts.PropertyDeclaration | ts.ParameterDeclaration): string | null;
    /** `Object_n_gap[]` for a list of such objects, and `Record<"rat" | "orc", Object_hp>` for one that has one for each name, which `made` starts as. */
    private allOf;
    /** What `[ ... ] as Object_n_gap[]` says, for a list or a table of such objects in a constant outside the classes: `const CONFIG = { waves: [ ... ] };`. */
    within(node: ts.ObjectLiteralExpression | ts.ArrayLiteralExpression): string | null;
    /** Whether `type` is an object's that the game itself has a name for. */
    private isGames;
    /** The type that `{ ... } as Object_min_max` says, for one that nothing around it gives one: `return { min, max };`. */
    said(node: ts.ObjectLiteralExpression | ts.ArrayLiteralExpression): string | null;
    /** What `f` gives back, where that is such an object each time. */
    given(f: ts.FunctionLikeDeclaration): string | null;
    /** `type Object_x_y = { x: number; y: number }`, each part of it at the place that it's from. */
    declares(shape: Shape): readonly {
        readonly text: string;
        readonly at: ts.Node;
    }[];
}
/** Why the match can't have the object or the type `node`, which has no name, and what to write. */
export declare function whyNameless(checker: ts.TypeChecker, node: ts.Node): string;
export {};
//# sourceMappingURL=objects.d.ts.map