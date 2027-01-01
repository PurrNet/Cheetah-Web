import ts from "@typescript/typescript6";
/** A class, or an interface classes implement. */
export type Declared = ts.ClassDeclaration | ts.InterfaceDeclaration;
/** A method or a getter with its code. */
export type Bodied = ts.MethodDeclaration | ts.GetAccessorDeclaration;
export interface Group {
    /** Its classes and interfaces, each after those above it. */
    readonly nodes: readonly Declared[];
    /** What it's named for: the interface they implement, or the topmost class. */
    readonly root: Declared;
    /** The classes one can be made of, in the files' order: which one a value is of is its place here from 1, and 0 is null. */
    readonly kinds: readonly ts.ClassDeclaration[];
}
/** What a name after a dot runs of a plain class's: a method called, or a getter read. */
export interface Runs {
    /** What TypeScript says it is: a body, an abstract method, or an interface's. */
    readonly declared: ts.Node;
    /** The class or the interface of the family it's found in: where `declared` is, or what extends that interface. */
    readonly within: ts.Node;
    /** Each body it may run and the kinds that run it (none are named where the class is of no family). */
    readonly cases: readonly {
        readonly body: Bodied;
        readonly kinds: readonly number[];
    }[];
    /** A kind it may be of has none: an interface's `exit?()`. */
    readonly missing: boolean;
    /** The kinds that have a field of the name, where others have a getter. */
    readonly fields: readonly number[];
}
export declare class Families {
    private readonly checker;
    private readonly own;
    private readonly simulated;
    private readonly sources;
    private groups;
    private readonly ups;
    private readonly found;
    private readonly typed;
    /** `own`: the declaration of the game's own a symbol is, that the match may keep; `simulated`: the simulated classes. */
    constructor(checker: ts.TypeChecker, own: (symbol: ts.Symbol | undefined) => ts.Node | undefined, simulated: () => Iterable<ts.ClassDeclaration>, sources: readonly ts.SourceFile[]);
    /** The family of a class or an interface, or undefined for a class alone. */
    of(node: ts.Node | undefined): Group | undefined;
    /** The plain class `node` extends. */
    above(node: ts.Node): ts.ClassDeclaration | undefined;
    /** `node` and the classes above it. */
    chain(node: ts.ClassDeclaration): ts.ClassDeclaration[];
    /** The kinds of `group` that are `node` or a class under it. */
    kindsUnder(node: ts.Node, group: Group): number[];
    /** What the name `name` (`tick`, in `this.state.tick(this)`) runs, or undefined where it is no method or getter of a plain class. */
    runs(name: ts.Node): Runs | undefined;
    private look;
    /** What an object of `kind` has as `name`: a method, a getter or a field, its own or the nearest above it. */
    private member;
    /**
     * The kinds of `group` a value of TypeScript's `type` may be of: those under its class, and any TypeScript takes for
     * one, as it does a class with the same members.
     */
    private kindsOf;
    /** The interfaces `node` names after `implements`, or after an interface's `extends`, and those above them. */
    faces(node: Declared, out?: Set<ts.InterfaceDeclaration>): Set<ts.InterfaceDeclaration>;
    /** The interfaces that some object literal is one of, and those above them. */
    private written;
    /**
     * Every family: classes that extend one another, or implement an interface that the match's code names as a type (one
     * only the page's code names is no reason to keep its classes as one); and a class alone that may be null
     * (`shape: Shape | null`), which needs to say so as they do. An interface with no methods that an object is written
     * for, `{ area: 1 }`, is a struct's fields, and no family.
     */
    private find;
}
/** `null` as a type. */
export declare function isNull(node: ts.TypeNode): boolean;
//# sourceMappingURL=families.d.ts.map