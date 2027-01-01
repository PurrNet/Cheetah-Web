import ts from "@typescript/typescript6";
/** From what a name has to an object in it, or to a part of one: each step a field's name, or null for any place in a list. */
export type At = readonly (string | null)[];
/** The methods that change the list, Map or Set they're called on. */
export declare const CHANGES: ReadonlySet<string>;
export declare class Changes {
    private readonly checker;
    private readonly sources;
    private readonly simulates;
    private indexed;
    private readonly files;
    private readonly like;
    private readonly seen;
    private readonly found;
    /** Whether the match's own code is followed all the way too. */
    private everywhere;
    /** `simulates`: whether a class is the match's, in which `Sharing` finds what an object is put in. */
    constructor(checker: ts.TypeChecker, sources: readonly ts.SourceFile[], simulates: (cls: ts.ClassDeclaration) => boolean);
    /**
     * What a line changes of the object that `symbol` has: ["volume"] for `SETTINGS.volume = 1`, and [] where it's given another one. What
     * the match's code puts in a field or in a list is `Sharing`'s to find, unless it's looked for `everywhere`.
     */
    of(symbol: ts.Symbol, everywhere?: boolean): readonly At[];
    private hit;
    /** Whether a value of `type` is an object that a line can change: not a text or a number, and not a Vec3, which never changes. */
    holds(type: ts.Type): boolean;
    /** ...by each use of the name `symbol`. `itself`: it's the object's own name, so another value for it is a change too. */
    private by;
    private get index();
    private made;
    /** Where `symbol` may be named: by its own name, and by what a file calls it. A name that a file keeps to itself is in no other. */
    private usesOf;
    private is;
    /** Whether the destructured `e` takes the field `symbol`. */
    private isTaken;
    /** Whether the name `as` may be the member or the variable `symbol`: an interface's `list` is that of each class that can be given for it. */
    private maySay;
    /** ...by what the names in `name` are given: a variable's, a parameter's, those of `{ size, speed }`. */
    private named;
    /** Where what is in an object or a list of `type` is in a new one of the same things: `{ ...RULES }` has none of RULES itself. `without`: the names it has others for. */
    private copies;
    /** The names of what an object of `type` has. Null for a list, and where TypeScript can't say. */
    private namesOf;
    /** ...by what is done with `e`, in which the object is `way.at`. */
    private at;
    /** ...by a method called on it, or where the object is in what the method gives. */
    private method;
    /** ...by a place that is given it: `this.steps = STEPS`, `all[2] = STEPS`. */
    private put;
    /** ...by what a call does with what it's given at `n`, or where the object is in what it gives. */
    private given;
    /** What `Reflect.set(RULES, "lives", 4)` and the others of `CHANGE` change of what they're given first. Null for what isn't known. */
    private changedBy;
    /** Whether the call `n` may run `f`. */
    private runs;
    /** Whether what is read as the member `as` may be the member `of`, of the same name: where what has `of` can be given for what has `as`. */
    private fits;
    private isBelow;
    /** The function that `e` is, or names. */
    private functionOf;
    /** The other methods that a call of `f` may run: those by its name of what may be given for what has `f`. */
    private methodsLike;
    /** ...by what is done with what the function around `e` gives, at each call of it. */
    private result;
    /** Whether the match runs `e`: `Sharing` finds what that puts in a second place. */
    private inMatch;
    /** Whether `symbol` is a field that the match keeps, which has a copy of what it's given. */
    private isMatchs;
}
/** Whether a change of the part `change` of an object is one of what is read of it. */
export declare function isOf(change: At, read: At): boolean;
/** What `CONFIG.ship`, `CONFIG["ship"]` reads. Null for a place that isn't written there. */
export declare function stepOf(e: ts.PropertyAccessExpression | ts.ElementAccessExpression): string | null;
export declare function keyOf(name: ts.PropertyName | ts.BindingName): string | null;
/** `e` with the parentheses and the types around it. */
export declare function outer(e: ts.Expression): ts.Expression;
/** `e` without what says its type and its parentheses. */
export declare function bare(e: ts.Expression): ts.Expression;
/** Whether a line gives `e` another value: `e = 1`, `e += 1`, `e++`, `delete e`, `[e, other] = [other, e]`. */
export declare function isGiven(e: ts.Expression): boolean;
//# sourceMappingURL=changes.d.ts.map