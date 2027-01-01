import ts from "@typescript/typescript6";
import type { Classes } from "./classes.js";
import { type Helpers } from "./helpers.js";
import type { PType } from "./model.js";
/** What is refused: where, and why. */
export interface Halved {
    readonly at: ts.Node;
    readonly said: string;
}
export declare class Sharing {
    private readonly checker;
    private readonly classes;
    private readonly helpers;
    private readonly sources;
    /** What is being asked about, and how many were before it. */
    private busy;
    private depth;
    /** The first of `busy`, and of `found`, that what is being asked came back to: its answer is no whole one without. */
    private leans;
    private asks;
    /** What the values of each variable being asked about share, as far as it's known, and how many were before it (`values`). */
    private readonly found;
    /** Whole answers: what each value, and what each variable's values, share. */
    private readonly known;
    /** ...and those by what `found` has now. */
    private now;
    private readonly numbers;
    private readonly landed;
    /** Every value the game puts somewhere, by the field or the variable that has an object of it. */
    private puts;
    constructor(checker: ts.TypeChecker, classes: Classes, helpers: Helpers, sources: readonly ts.SourceFile[]);
    /** The objects in what `node` gives that a place has too, itself among them (`path` []) where it is no new one. */
    private shared;
    private read;
    /** Whether `on.field` is a part of the variable or the value that `on` is: what a field of the match's is not. */
    private within;
    private variable;
    /**
     * What each value the variable is given shares. One may be of the variable's own, `out = add(out, 1)`: it's asked with what the
     * values were found to share so far, until they share nothing new. (Asking each inside another takes as many turns as they have orders)
     */
    private values;
    /** A number of its own for each name. */
    private numberOf;
    /**
     * Whether the objects in the list that the variable `made` starts with are its alone from there on, as what had them gives them up:
     * `const dead = this.bag.filter(s => s.count < 1); this.bag = this.bag.filter(s => s.count >= 1);`. Where only another variable
     * that may still have one keeps it from that, how that's said.
     */
    ownsThose(made: ts.VariableDeclaration): boolean | string;
    /** Where the variable's own object was put before `e` names it: `this.units.push(unit)`, and then `this.byId.set(unit.id, unit)`. */
    private putBefore;
    /** Whether `n` may put an object somewhere, or what has one, as `{ ...c }` has: a number shares nothing, so nobody asks where it goes. */
    private putsAny;
    private readonly putting;
    /** The lines of `root` that put something, in their order: looked for once, as each name in it asks for those of its own. */
    private putsIn;
    /** What the variable's own list or struct was given before `e` names it: `low.push(this.cells[0]!)`. */
    private putInto;
    /** The steps from the variable `name` to what `e` is, or null where `e` isn't in it. */
    private pathFrom;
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
    /** ...have the variable `name` start as `value`: a struct, or a list's own items. (What it has of other lists is Lowerer.unchangedFrom's.) */
    halvedIn(name: ts.Identifier, value: ts.Expression): Halved | null;
    /** ...give `value` as the parameter `at` of what `call` may run, `methods`, which puts it somewhere. */
    halvedGiven(call: ts.Node, value: ts.Expression, methods: readonly ts.Node[], at: number): Halved | null;
    private halved;
    /** Whether `value`, a list that takes the place of the one its objects are from, may have one of them by both `a` and `b`: `keep.push(slot); keep.push(slot); this.bag = keep;`. */
    private twice;
    /** ...that `to`, or a place it goes on to from there, and another have: `this.low.push(this.bag[0]!); this.high.push(this.bag[0]!); this.bag = [];`. */
    private changedToo;
    /** The other places that the object of `s` was put in, or is, till `out` takes it from where it's from. */
    private putToo;
    private putsOf;
    /** `place`, and each but `past` that what it has once `since` ran goes on to, by what: `got`, and `this.low` by `this.low = got;`. `but`: one put that is none. */
    private reach;
    private readonly keys;
    private keyOf;
    /** Whether the put `p` may be of the object that `s` puts at `at`, before the line `out` takes that out of where it's from. */
    private mayMeet;
    /** Whether the object of `a`, put at `at`, may be that of `put`, put at `to` before it, or by a variable's first value, both from one list as `lines` of `block` run. */
    private mayBeOne;
    /** Whether `a` and `b` can't be one object of a list by what each was asked, which nothing that `lines` do changes: `s.count < 3` and `s.count >= 3`. */
    private apart;
    /** What a loop runs that counts the place of both up or down, `for (let i = 0; i < n; i++) this.low.push(this.bag[i]!);`. Null where a turn may have one again. */
    private counting;
    /** What changes an object that `to` and what it shares it with both have, and so would be two in the match. */
    private changed;
    /**
     * Whether `place` is given another whole once the two share an object, before either changes it: `this.old = [...this.cells];
     * this.cells = [];`, or the rest of what a filter took out. That statement.
     */
    private takenOut;
    /** What changes, in `root` or anywhere, an object by a variable that took it out of `place`, after `since` if that's given: `const slot = this.bag.pop()!; slot.count += 1;`. */
    private changedOut;
    /** The type of what is at the step `name` in one of `type`. */
    private typeIn;
    private sameType;
    /** ...which a variable may still have. */
    private givenUp;
    /** Whether what `v`, a list that takes the place's by `out`, has of it isn't the object of `s`: `for (const s of this.bag) if (s.count > 0) keep.push(s); else this.low.push(s); this.bag = keep;`. */
    private otherOne;
    /**
     * Whether `n` changes what a loop's variable has, before the loop puts that in `to`: `for (const s of this.bag) { s.count += 1; this.low.push(s); }`.
     * The next turn changes another object.
     */
    private beforePut;
    /**
     * The next statement sure to run after `from` that gives one of `texts` another whole, where none before it, nor `from`'s own (`itself`), is one that `stops`.
     * `made`: the variable that names what is there, by which a line may look it up.
     */
    private nextGiven;
    /** Whether `n` may have another element where `place` is, by a change of the list it's in. */
    private moves;
    /** Whether `place` is given another whole after `n`, before anything reads what is in it: `this.bag = { ...changed };`. */
    private givenAfter;
    /** Where `root` reads what is at `place`, or something it is in. */
    private uses;
    private isRead;
    /** ...where the one place gives it up, and a variable has it still. */
    private whyHad;
    /** The variable that may still have what `out` takes out of `place` once `into` has it, and is used after. `by`: what changes one. */
    private whoHad;
    private why;
    /** ...of one object that two places get: `this.low.push(this.bag[0]!); this.high.push(this.bag[0]!); this.bag = [];`. Null where the code names a list of them. */
    private whyToo;
    /** ...of an object put whole in a second place: `this.held = this.bag[0]!`, `this.last = this.hand`. */
    private whyWhole;
    /** Whether the object that `e` is is one that a Map has. */
    private inMap;
    /** The struct that a list or a Map, which `e` is or copies, has. */
    private elementOf;
    private typeOf;
}
/** Whether a kept value of `type` is an object that TypeScript puts in two places as one. */
export declare function isKept(type: PType): boolean;
export declare function bare(node: ts.Expression): ts.Expression;
/** An expression's code, the same for each way to write one place. */
export declare function written(e: ts.Expression): string;
/** Whether the object that `...of` is in writes the field `name` after it: `{ ...slot, count: 1 }` has nothing of slot's count. */
export declare function isReplaced(of: ts.SpreadAssignment, name: string): boolean;
/** What a function gives: each `return`'s value, and none of a function's in it. */
export declare function returnsOf(f: ts.Node): ts.Expression[];
/** What of the statement `n` says which place it's about: `this.bag` and `i` of `this.bag.splice(i, 1);`. */
export declare function whereOf(n: ts.Statement): readonly ts.Node[];
/** Whether `n` gives a variable that `text` finds an element by another value. */
export declare function counted(n: ts.Node, text: string): boolean;
/** Whether no item passes both of two filters: `c => c.hp > 0` and `c => c.hp <= 0`, `c => c.open` and `c => !c.open`. */
export declare function apart(a: ts.Expression, b: ts.Expression): boolean;
//# sourceMappingURL=sharing.d.ts.map