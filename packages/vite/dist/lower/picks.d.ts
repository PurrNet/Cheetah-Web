import ts from "@typescript/typescript6";
/** The methods of a list that give some of what it has or another order of it, and nothing else. */
export declare const REORDERS: ReadonlySet<string>;
/** ...that are given a function which has one of its objects first, and then the place of that. */
export declare const EACH: ReadonlySet<string>;
export interface Picks {
    /** The list whose objects they are: `this.ps` of `[...this.ps].sort(...).slice(0, 3)`. */
    readonly of: ts.Expression;
    /** What picks them, in the order it runs: the calls of `sort` and `slice`. */
    readonly steps: readonly ts.CallExpression[];
}
/** What a list written in its line has: an object by its place, or each of another list's. */
export interface Part {
    readonly of: ts.Expression;
    readonly each: boolean;
}
/** What `[this.a, ...this.ps]` has, each by where `heldAt` says it's kept. Null for any other list, and for one with something that no place keeps. */
export declare function partsOf(e: ts.Expression, heldAt: (e: ts.Expression) => ts.Expression | null): Part[] | null;
/** What a list written in its line has its objects from, `this.a` and `this.ps` of `[this.a, ...this.ps]`. Null for any other expression. */
export declare function sourcesOf(e: ts.Expression): ts.Expression[] | null;
/** The Map whose pairs or values `e` is a new list of, where that is one: `this.byId` of `[...this.byId]`, `[...this.byId.values()]` and `Array.from(this.byId.entries())`. */
export declare function mapCopied(e: ts.Expression): {
    readonly target: ts.Expression;
    readonly mode: "entries" | "values";
} | null;
/** Whether `e` is `null` or `undefined`. */
export declare function isNothing(e: ts.Expression): boolean;
/** What `e` gives but for what it says nothing by: `this.ps.find(...)` of `this.ps.find(...) ?? null`. */
export declare function orNothing(e: ts.Expression): ts.Expression;
/** The list one of whose own objects `e` gives: `this.ps` of `[...this.ps].sort(...)[0]!` and `this.ps.reduce((a, b) => a.hp > b.hp ? a : b)`. Null for an element of a list itself, which its index says, and for any other. */
export declare function listPicked(e: ts.Expression): ts.Expression | null;
/** Whether a `reduce`'s function gives one of the two it has each time: `(a, b) => a.hp > b.hp ? a : b`. */
export declare function givesOne(written: ts.Expression): boolean;
/** The place in `list` of the one that `pick` gives, as an element of it whose index is what finds `pick` (pickedBy). */
export declare function placeIn(list: ts.Expression, pick: ts.Expression): ts.ElementAccessExpression;
/** What finds the object whose place `e` is (placeIn). Null for a place that the code says itself. */
export declare function pickedBy(e: ts.Expression): ts.Expression | null;
/** What `e` picks of another list. Null where it's that list itself, as it is after a `sort` of its own, and for any other list. */
export declare function pickOf(e: ts.Expression): Picks | null;
//# sourceMappingURL=picks.d.ts.map