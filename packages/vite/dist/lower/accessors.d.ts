/**
 * What a class's getters, setters and `#` names are read as (rewritten.ts): a simulated class's `get hp()` as a method
 * hp(), and `unit.hp` as `unit.hp()`; `set hp(v)` as set_hp(v), and `unit.hp = 3;` as `unit.set_hp(3);`; `#hp` as a private
 * _hp. A plain class's getters are the lowering's own to read. What can't be read so is said here.
 */
import ts from "@typescript/typescript6";
/** Whether `node` is what a calm getter was read as. */
export declare function isCalmRead(node: ts.CallExpression): boolean;
/** Whether `node` is what any getter was read as. */
export declare function isRead(node: ts.CallExpression): boolean;
/** Whether `node` reads a plain class's getter that runs or changes something. */
export declare function runsAsRead(node: ts.PropertyAccessExpression): boolean;
/** `said` without what only the lowering reads. */
export declare function unmarked(said: string): string;
/** What a member of a class was in the developer's file, where it's read as another here. */
export declare function wasWritten(member: ts.Node): {
    readonly as: "get" | "set" | "#";
    readonly name: string;
} | null;
/** What a line that runs `method` does, as the developer has it: "call fire", or "read hp" and "set hp" of a getter and a setter. */
export declare function does(method: {
    readonly node: ts.Node;
    readonly name: string;
}): string;
/** ...said of it: "calls fire", "reads hp". */
export declare function doesSo(method: {
    readonly node: ts.Node;
    readonly name: string;
}): string;
/** ...and what to do instead: "Call it", "Read it". */
export declare function doIt(method: {
    readonly node: ts.Node;
    readonly name: string;
}): string;
export declare function marked(as: "get" | "set" | "#", name: string): string;
/** What a name reads or sets, where it's a getter's or a setter's. */
export interface Accessor {
    readonly get: boolean;
    readonly set: boolean;
    /** Of a simulated class, whose getter is read as a method. */
    readonly simulated: boolean;
    /** What it's called here, and in the developer's file. */
    readonly name: string;
    readonly own: string;
    /** The class whose it is, or those that have it in an interface's place. */
    readonly of: readonly ts.ClassLikeDeclaration[];
    /** The getter itself, where it's no interface's. */
    readonly getter?: ts.GetAccessorDeclaration | undefined;
    /** Why it can't be set here. */
    readonly mixed?: string;
    /** ...or read: a class under its own has one half of it alone, which in JavaScript hides the other. */
    readonly unread?: string;
}
export interface Said {
    readonly node: ts.Node;
    readonly message: string;
    /** The class it's in, where that is one the match may have or not: the page's alone may do all of this. */
    readonly plain: ts.ClassLikeDeclaration | null;
    /** TypeScript has an error of its own for it. */
    readonly typeScripts: boolean;
}
export declare class Accessors {
    private readonly checker;
    private readonly sources;
    readonly said: Said[];
    private readonly kinds;
    private readonly hashes;
    private readonly setters;
    private readonly calm;
    private known;
    constructor(checker: ts.TypeChecker, sources: readonly ts.SourceFile[]);
    /** Whether a class is a simulated one, or one the match could keep: what is above it is the game's own too. */
    kindOf(node: ts.ClassLikeDeclaration): "simulated" | "plain" | null;
    private symbolOf;
    /** The files that have what the classes of `file` extend and implement. */
    above(file: ts.SourceFile): ts.SourceFile[];
    private over;
    private readonly aboves;
    /** The game's classes under `of`, and itself: asked at each line that reads a getter, so not gone through each time. */
    private under;
    private unders;
    /** A name of the game's own that no file has: `wanted`, or with more of `more`. */
    private free;
    /** What `#hp` is read as, `_hp`, and the class whose it is; null where that is the page's alone. */
    hash(node: ts.PrivateIdentifier): {
        readonly name: string;
        readonly of: ts.ClassLikeDeclaration;
    } | null;
    private hashesOf;
    private taken;
    /** A member's name as it's read here: `_hp` for `#hp`. */
    nameOf(name: ts.PropertyName | ts.MemberName): string;
    /** What the setter of `name` is called. */
    setter(name: string): string;
    /** Each setter's name here, and the developer's. */
    settersSaid(): [string, string][];
    /** The names of every getter and setter there is, which few of a file's names are. */
    get all(): ReadonlySet<string>;
    private names;
    /** `on`: what it's read or set on, where that is known. */
    of(symbol: ts.Symbol | undefined, on?: ts.Type): Accessor | null;
    /** A class that has only a getter, or only a setter, called `name`. */
    private halfOf;
    private allClasses;
    /** An interface's field that its classes have a getter or a setter for. */
    private faced;
    /** Whether an interface has `field` set by a method too, as each of its classes has a setter for it. */
    isFaced(field: ts.PropertySignature): boolean;
    /** The classes the match can keep that say they are `face`, but for the abstract ones. */
    private classesOf;
    private classes;
    private readonly faces;
    private isOf;
    at(node: ts.PropertyAccessExpression): Accessor | null;
    /** What is written after a getter's name where it's read. */
    read(of: Accessor): string;
    /** Whether a getter only reads, so that it may be read twice, or later: it, and those the classes under its own have in its place. */
    isCalm({ own: name, of }: Accessor): boolean;
    /**
     * `_items` for a getter that only gives an object a field keeps, `get items() { return this.#items; }`: the match reads
     * that field, as what a method gives it is a copy. Null for any other, and for one that a class under its own has too.
     */
    fieldOf({ getter, own, of: [on] }: Accessor): string | null;
    private readonly fields;
    /** `bag.items` of `this.bag.items`, where each is a field. */
    private path;
    /** Whether TypeScript has a `type` as an object that is the same one wherever it's put, which the match keeps a copy of at each place. */
    private isObject;
    private isUnder;
    /** The class above `node` that has none above it: two of which one is under the other have the same. */
    private top;
    /** By the topmost class, and the getter's name. */
    private getters;
    private isQuiet;
    /** Whether a call gives the same each time, and does nothing else: Math's, a vector's, what looks in a list. */
    private worksOut;
    say(node: ts.Node, message: string, typeScripts?: boolean): void;
    /** What a class has as a getter or a setter and one above it as a field, or the other way round: the match has the one or the other. */
    check(node: ts.ClassLikeDeclaration): void;
    /** What the nearest of `node` and the classes above it has as `name`. */
    private member;
}
/** What a class extends, as it is written. */
export declare function extended(node: ts.ClassLikeDeclaration): ts.Expression | undefined;
export declare function decorated(node: ts.Node): boolean;
//# sourceMappingURL=accessors.d.ts.map