import ts from "@typescript/typescript6";
import type { Classes, NamedPlace } from "./classes.js";
import { type Helpers } from "./helpers.js";
/** Where an object is, from the field or the variable `kept`: each step a field's name, or "[]" for an element. */
export interface Holder {
    readonly kept: ts.Symbol;
    readonly path: readonly string[];
}
/** What a line looks up in the list that has it, `this.bag.indexOf(slot)`: the variable that names it, and by what place: `this.bag[0]` of `const slot = this.bag[0]!`, and the list for a loop's. */
export interface Sought {
    readonly made: ts.VariableDeclaration;
    readonly of: ts.Expression;
    readonly each: boolean;
    readonly list: ts.Expression;
    readonly by: "indexOf" | "includes";
}
/** ...and the statement that takes it out: `line`, in `whole`, which is itself or an `if (at >= 0)`. */
export interface TakenOut extends Sought {
    readonly line: ts.Statement;
    readonly whole: ts.Statement;
}
/** One of a list's objects in a line that compares two: by the variable that names it, or by its index. */
export interface Spot {
    readonly list: ts.Expression;
    readonly made?: ts.Declaration;
    readonly index?: ts.Expression;
}
export type Plan = {
    readonly how: "copy" | "own" | "place";
}
/** A name for the place, and its own from each of `out` on, which takes the object out of it. */
 | {
    readonly how: "taken";
    readonly out: readonly ts.Statement[];
}
/** `by` has another object in the place, which `use` reads or changes after it. */
 | {
    readonly how: "moved";
    readonly by: ts.Node;
    readonly use: ts.Node;
}
/** The variable is given another object, and `use` changes the one it has. */
 | {
    readonly how: "renamed";
    readonly by: ts.Node;
    readonly use: ts.Node;
};
export declare class Names {
    private readonly checker;
    private readonly classes;
    private readonly helpers;
    private readonly plans;
    constructor(checker: ts.TypeChecker, classes: Classes, helpers: Helpers);
    /** What the variable `name`, which names a place's object (Classes.named), is in the match. */
    plan(name: ts.Identifier): Plan;
    /** Whether something changes the object by the variable `name`. */
    changes(name: ts.Identifier): boolean;
    /**
     * Where the variable `made`, a copy in the match of what one of `places` keeps, tells the two apart: `const r = high ? this.top : this.low;`
     * and then `by` changes the one it's of before `use` reads it, or changes the copy and doesn't put it back (`by` is `use`).
     */
    apart(made: ts.VariableDeclaration | ts.ParameterDeclaration, places: readonly ts.Expression[]): {
        readonly place: ts.Expression;
        readonly by: ts.Node;
        readonly use: ts.Node;
    } | null;
    /** Whether the variable `made` always has another value by the time `at` runs, a new one: `row = [];`. */
    private givenBefore;
    /** What keeps the object the variable `n` names, and all that has: `this.bag` of `const slot = this.bag[0]!`. */
    keepers(n: ts.Node): readonly ts.Symbol[];
    private planned;
    /** Whether the variable `n` names one of a list's objects that is where it was when `n` is read, so its place can be told. */
    private hasStill;
    /** The two that `a === b` compares where both are one list's objects, so the same one is the one at the same place. Null where the match can't tell. */
    same(node: ts.BinaryExpression): readonly [Spot, Spot] | null;
    private spotOf;
    /** Whether the function that has the object `made` of a list compares it with another of that list's: `this.ps.filter(q => q !== p)`. */
    isCompared(made: ts.ParameterDeclaration): boolean;
    private isListKept;
    /** What the variable `name` names, where it's given to one that keeps the place of what it has (NamedPlace.gets), or compared with another of its list's (`same`). */
    givesPlace(name: ts.Identifier): Pick<Sought, "made" | "of" | "each"> | null;
    /** The variable that named what `n` names first: `slot` of `const same = slot;`. */
    madeBy(n: ts.Identifier): ts.Declaration | undefined;
    /** What in `n` changes which objects the list or the Map `place` has, and leaves it that one: `this.rows[i]!.push(1)`. `but`: one that isn't asked. */
    regroupsIn(n: ts.Node, place: ts.Expression, but?: (by: ts.Node) => boolean): ts.Node | undefined;
    /** The statements that take the object the variable `made` names out of its place, once, with nothing before that in them that could look there. */
    private outs;
    /** Whether `of` is in a list that only its line has: `[...this.rows].sort(...)[0]`. */
    private isOfMade;
    /** What keeps the object, from the nearest: `cells` and then `rows` of `this.rows[y].cells[x]`. */
    holders(named: NamedPlace): Holder[];
    /** What the change `n` does to the object one of `holders` has: changes it, or may have another where it was. */
    private does;
    /** What in `n` may put another object where `place` is (`this.bag[0]`), or take that away. `but`: lines that aren't asked. */
    movesIn(n: ts.Node, place: ts.Expression, but?: readonly ts.Statement[]): ts.Node | undefined;
    /** What `this.bag.indexOf(slot)` or `this.bag.includes(slot)` looks for, `e` or a const that has it, where that is still where the variable named it when `at` runs. */
    sought(e: ts.Expression | undefined, at?: ts.Node | undefined): Sought | null;
    /** Whether something looks what the variable `name` names up in the list it's in (`sought`). */
    looksUp(name: ts.Identifier): Sought | null;
    /** Whether what the variable `made` names is only looked up in its list (`sought`), and nothing reads it. */
    onlySought(made: ts.VariableDeclaration): boolean;
    /** What the statement `n` takes out of its list by looking it up, and the line that does: `this.bag.splice(this.bag.indexOf(slot), 1);`, by itself or in an `if (at >= 0)`. */
    takesOut(n: ts.Statement): TakenOut | null;
    /** What `this.ps = this.ps.filter(q => q !== p)` leaves out of its list, `e` in the statement `at`. */
    private leavesOut;
    /** Whether `e` asks whether what it looks up is there, which it is: `at >= 0`, `this.bag.includes(slot)`. */
    private asksThere;
    /** The variable that names what `e` has by an element of a list, and no other in its life: `slot` of `const same = slot;` after `const slot = this.bag[0]!`. */
    private first;
    /** ...of the variable `made`, in whatever list it named it. */
    there(made: ts.Node, at: ts.Node): boolean;
    /** Whether the element of `list` that `made` names is still where it was when `at` runs, which runs once for each `made`. What is in it may have changed. */
    private isThere;
    /** Whether another list or element may be what `place` says when `at` runs, by another number or key in it. */
    private other;
    /** ...once `n` runs. */
    shifts(n: ts.Node, place: ts.Expression): boolean;
    private fieldsIn;
    /** Whether something that `is` finds, of what changes something, may run after the variable `made` is made and before `at` does. `kept`: what a wait may see changed. */
    private between;
    /**
     * Whether the loop over a copy of a list that `made` is of, `for (const slot of [...this.bag])`, may go over the list's own, one by one:
     * nothing in it puts one in the list or takes one out, but for lines that take out the one it's at.
     */
    oneByOne(made: ts.VariableDeclaration): boolean;
    /**
     * The first thing in the `loop` over some objects by where they are, which are `of`, that may move one or take it out before another
     * turn: not one that adds to a list of them, nor a line that takes out the one the loop is at.
     */
    regrouped(loop: ts.ForOfStatement, of: NamedPlace): ts.Node | undefined;
    /** The lines that take what the variable `made` names out of its list by looking it up. */
    linesOut(made: ts.VariableDeclaration): ts.Statement[];
    private readonly asking;
    /**
     * Whether the place whose object the variable `made` names has given it up by the time `at` runs, always:
     * `const slot = this.bag[0]!; this.bag.splice(0, 1); slot.count += 1;`. `swaps`: `this.bag[0] = this.bag[i]` does too, which
     * leaves the same one there where `i` is 0.
     */
    takenBefore(made: ts.Node, at: ts.Node, swaps?: boolean, but?: ts.Symbol | undefined): boolean;
    /**
     * Whether the place gives the object up after the change `n` of the variable `made`, always, and before anything could look
     * there. Of a `copy` of what the place has, whether it's put back there: `row.push(1); this.rows.set(1, row);`.
     */
    private takenAfter;
    /**
     * Whether `n` gives the variable `made` a new object that the lines after it put in the place it names, before anything could
     * look there: `if (!slot) { slot = new Slot(id); this.byId.set(id, slot); }`. The variable names what is there all along.
     */
    private putNext;
    /** Whether the variable `made` names a place that is the same one when `at` runs, which runs once for each `made`. */
    still(made: ts.Node, at: ts.Node): boolean;
    /** Whether a variable but `but` may still have the object that `line` takes out of `place`, and is used after it. */
    private alsoHad;
    /** Whether `place` is the same place still when `at` runs as where `made` named it. */
    private stays;
    /** Whether the statement `n` puts what the variable `name` has in `place`: `this.rows.set(1, row)`, `this.hand = hand`. */
    private puts;
    /** Whether the change `n` puts what the variable `made` names where it is already, which leaves it there: `this.byId.set(3, slot)`. */
    private putsBack;
    /** Whether the statement `n` takes the object out of `place`: `this.bag.splice(0, 1)`, `this.bag[0] = other`, `this.bag = []`, `this.byId.delete(id)`. */
    private takes;
    /** Whether the variables `value` and `made` name what two places had at one time: `const a = this.bag[j]!, b = this.bag[i]!;`. */
    private isAnother;
    /** The line by which the statement `n` takes what is in one of `places` out, by another variable that names it (`takesOut`). */
    takesOutOf(n: ts.Statement, places: readonly string[]): ts.Statement | null;
    private symbolOf;
}
/** What a variable is in, which it's gone after: a loop's own statement for the loop's. */
export declare function rootOf(made: ts.Node): ts.Node;
/** The first of `uses` that may run after `by`. A loop over one goes on over it as its lines run. */
export declare function usedAfter(by: ts.Node, root: ts.Node, uses: readonly ts.Node[]): ts.Node | undefined;
//# sourceMappingURL=names.d.ts.map