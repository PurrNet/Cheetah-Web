/**
 * Small functions that a method makes and calls itself, `const twice = (x: number) => x * 2;`: read as methods of its
 * class (rewritten.ts), `twice(3)` as `this.run_twice(3)`. What one reads of the variables around it is given to it at
 * each call, as they are then: that is what TypeScript's has too, as long as it sets none of them. One that can't be
 * read so stays where it is, and is refused there with what `cannot` says.
 */
import ts from "@typescript/typescript6";
import { type Gives } from "./gives.js";
import { type ModuleFunctions, type Outer } from "./modules.js";
import { type Objects } from "./objects.js";
import { type Rests } from "./rests.js";
import { Whole } from "./whole.js";
export type Func = ts.ArrowFunction | ts.FunctionExpression | ts.FunctionDeclaration;
export interface Lifted {
    readonly f: Outer;
    /** Its own name, and the method's. */
    readonly own: ts.Identifier;
    readonly name: string;
    /** What it's called on: the object, its class, or nothing where it's outside the classes too. */
    readonly on: "this" | "class" | null;
    /** What it's given of the variables around it, with the type of each. */
    readonly given: readonly {
        readonly name: string;
        readonly type: string;
    }[];
    /** The constants it reads as what they are: `const w = 8;`. */
    readonly constants: ReadonlyMap<ts.Symbol, string>;
    /** Its parameters that every call gives a whole number. */
    readonly wholes: ReadonlySet<ts.ParameterDeclaration>;
    /** What it gives back: null for nothing. */
    readonly gives: string | null;
}
/** Why a function can't be read as a method, and where to say so. `said` is empty where another line says it. */
interface Cannot {
    readonly at: ts.Node;
    readonly said: string;
}
/** Whether the method `member` was a function that another method makes. */
export declare function wasMade(member: ts.Node): boolean;
export declare function madeText(l: Lifted): string;
/** The function that a variable or a function's own line makes. */
export declare function functionOf(made: ts.Node | undefined): Func | null;
/** What a function's own first line says in the match: which of its parameters are whole numbers, and what it gives. */
export type Head = Pick<Lifted, "wholes"> & {
    readonly gives: string | null | undefined;
};
export declare class LocalFunctions {
    private readonly checker;
    private readonly isTaken;
    readonly modules: ModuleFunctions | null;
    readonly reached: ReadonlySet<Outer>;
    private readonly objects;
    private readonly rests;
    private readonly methods;
    private readonly known;
    private readonly heads;
    /** Those being looked at, which another of them may call. */
    private readonly busy;
    readonly whole: Whole;
    /** `isTaken`: whether a method can't be named so. `modules`: the functions outside the classes, and `reached` those that simulated code calls. */
    constructor(checker: ts.TypeChecker, isTaken?: (name: string) => boolean, modules?: ModuleFunctions | null, reached?: ReadonlySet<Outer>, objects?: Objects | null, rests?: Rests | null, methods?: Gives | null);
    /** Where the code names the function `f`: null for one that isn't read here. */
    private usesOf;
    /** What all the calls of a function that a method makes, or that is outside the classes, give its parameter `p`. */
    private givenTo;
    /** What such a function gives back, or a method that says no type, where that is a number each time. One list for each. */
    private givenBack;
    private readonly backs;
    private backOf;
    /** `this.list.filter(odd)`, whose method gives the function that `use` names all that it takes. */
    private listGiven;
    /** The function that `node` gives a list's method by its name. */
    handed(node: ts.Identifier | ts.PropertyAccessExpression): Lifted | null;
    /** The function outside the classes that `node` names, called as it's named there. */
    private outer;
    /** What the first line of the function `f` outside the classes says in the match. `gives` is undefined where it says that itself, or can't be told. */
    head(f: Outer): Head;
    private wholesOf;
    /** Whether `f` says that it gives a number, which is a whole one each time. */
    isWhole(f: Outer): boolean;
    /** The type of a parameter that says none, as TypeScript has it from what is around the function. */
    typeOfParameter(p: ts.ParameterDeclaration): string | null;
    /** What the function `made` is read as, or null. */
    of(made: ts.Node | undefined): Lifted | null;
    /** Why it can't be. */
    cannot(made: ts.Node): Cannot | null;
    /** Whether only functions that are read as methods, which have what it is, read the constant that `d` makes: `const w = 8;`. */
    isPutIn(d: ts.VariableDeclaration): boolean;
    /** The one that `node` calls. */
    called(node: ts.CallExpression): Lifted | null;
    private look;
    private lift;
    /** Why `f` can't be read so, where `g`, which it calls, can't: that is said where `g` is, unless nothing looks in there. */
    private because;
    /** What in the body of `f` only the method itself can do. */
    private inside;
    /** `f` and the functions of the same method that it calls, and those that they do. */
    private family;
    /** The variables around `f` that it and its family read, in the order they're made, each with where it's read. */
    private reads;
    /** The field that the variable `at` names an object or a list of: `this.stat` of `const { stat } = this;`. */
    private keptAt;
    /** One of `reads` that `f` gives another value (`whole`), or changes: a list, a Map, a Set or a plain object, which a method would have a copy of. */
    private sets;
    private isCopied;
    /** (Which has nothing but its values and `sample`) */
    private isInput;
    private uses;
    /** A use of the function that isn't a call a method can be called by. */
    private wrongUse;
    /** The type of a variable that `f` is given, as TypeScript writes it. */
    private typeOf;
    /** The type of what `e` is a copy of: `{ ...slot }`, or a variable that has one. */
    private copied;
    /** The type that the code says of what `e` reads, where that has an i32 in it, which TypeScript has as a number: `Map<string, i32>`. */
    private said;
    /** ...as the code says it there. */
    saidOf(e: ts.Expression): string | null;
    /** The type `text`, which has an i32 in it, as it's said at `at`. */
    saidIn(text: string, at: ts.Node): string | null;
    private isPlain;
    written(type: ts.Type, at: ts.Node): string | null;
    /** What `type` may be instead of a value. */
    none(type: ts.Type): string;
    /** The type of a whole number, or of a list of them. Null for one that may be missing and is no i32, which only its value says. */
    wholeText(isI32: boolean, list: boolean, none: string): string | null;
    /** What `f` gives back: null for nothing, and undefined where its type can't be written. */
    private gives;
    private givesOf;
    private givesWhole;
    /** The method, the constructor or the getter of a class that `node` is in, or the function outside the classes. */
    private memberOf;
    private symbolOf;
}
/**
 * The text of `f` on one line, each character where it was: what a line's end says there is said with a `;`, and what is
 * written beside the code is left out.
 */
export declare function onOneLine(f: ts.Node, file: ts.SourceFile): string;
export {};
//# sourceMappingURL=lifted.d.ts.map