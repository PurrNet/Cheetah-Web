import ts from "@typescript/typescript6";
import type { Classes } from "./classes.js";
import { type Helpers } from "./helpers.js";
/** What is refused: where, and why. */
export interface Halved {
    readonly at: ts.Node;
    readonly said: string;
}
export declare class Sharing {
    private readonly checker;
    private readonly classes;
    private readonly helpers;
    private readonly busy;
    private readonly landed;
    constructor(checker: ts.TypeChecker, classes: Classes, helpers: Helpers);
    /** The objects in what `node` gives that a place has too, itself among them (`path` []) where it is no new one. */
    private shared;
    private read;
    /** Whether `on.field` is a part of the variable or the value that `on` is: what a field of the match's is not. */
    private within;
    private variable;
    /** The elements a new list or Map has of `of`'s, `said` what makes it. */
    private kept;
    /** The lists and structs in `of` that `{ ...of }`, `said`, has too: its other fields are its own. */
    private parts;
    /** What the game's own method gives, as its caller has it. */
    private returned;
    /** A place a method names by `this`, as its caller names it. */
    private calledOn;
    /** Each value `n` puts in a place, and the places that is: `this.low = cells`, `this.low.push(cell)`, `this.byId.set(3, cell)`. */
    private put;
    private places;
    /** Where `method`, and those it hands it on to, puts its parameter `at` or what is in it. */
    private landings;
    /** Why the match can't put `value` where `n` (an assignment, a `push`, a `set`) does. Null where it can. */
    halvedBy(n: ts.Node, value: ts.Expression): Halved | null;
    /** ...have the variable `name` start as `value`, a struct (a list's are Lowerer.unchangedFrom's). */
    halvedIn(name: ts.Identifier, value: ts.Expression): Halved | null;
    /** ...give `value` as the parameter `at` of what `call` may run, `methods`, which puts it somewhere. */
    halvedGiven(call: ts.Node, value: ts.Expression, methods: readonly ts.Node[], at: number): Halved | null;
    private halved;
    /** What changes an object that `to` and what it shares it with both have, and so would be two in the match. */
    private changed;
    /**
     * Whether `place` is given another whole once the two share an object, before either changes it: `this.old = [...this.cells];
     * this.cells = [];`, or the rest of what a filter took out. That statement.
     */
    private takenOut;
    /** Whether `place` is given another whole after `n`, before anything reads what is in it: `this.bag = { ...changed };`. */
    private givenAfter;
    /** Where `root` reads what is at `place`, or something it is in. */
    private uses;
    private isRead;
    private why;
    /** The struct that a list or a Map, which `e` is or copies, has. */
    private elementOf;
    private typeOf;
    private isObject;
}
/** What a function gives: each `return`'s value, and none of a function's in it. */
export declare function returnsOf(f: ts.Node): ts.Expression[];
//# sourceMappingURL=sharing.d.ts.map