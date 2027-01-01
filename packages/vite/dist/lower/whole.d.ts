import ts from "@typescript/typescript6";
/** After a number's type: it's whole, so an i32's place takes it. */
export declare const WHOLE = "/*purr:whole*/";
/** Whether `type`, a number's, was said to be whole. */
export declare function isSaidWhole(type: ts.TypeNode | undefined): boolean;
/** What a parameter gets: a value, an item of a list, or an item's place in one. */
export type Given = ts.Expression | {
    readonly itemOf: ts.Expression;
} | "place";
/** All that a field gets: a value, or the variable or the field that it's taken from. */
export type Filled = readonly (ts.Expression | ts.Symbol)[];
/** What the one that asks knows of a variable: undefined for one it has not seen. */
type Known = (name: ts.Identifier) => {
    readonly whole: boolean;
    readonly list: boolean;
} | undefined;
export declare class Whole {
    private readonly checker;
    private readonly known;
    private readonly given;
    private readonly gives;
    private readonly filled;
    private readonly says;
    private readonly laters;
    private readonly i32s;
    /** The functions and variables that `hasI32` has asked about for one of them. */
    private readonly asking;
    /** `given`: what every call gives a parameter, `gives`: what a function gives back, and `filled`: what a field gets, where all of it is known. `says`: the type that a function says it gives. */
    constructor(checker: ts.TypeChecker, known?: Known, given?: (p: ts.ParameterDeclaration) => readonly Given[] | null, gives?: (runs: ts.Node) => readonly ts.Expression[] | null, filled?: (field: ts.Symbol) => Filled | null, says?: (runs: ts.SignatureDeclaration) => ts.TypeNode | undefined);
    /** Every write to the variable `name` keeps it whole: ++, --, or =, +=, -=, *= of a whole value. */
    isKept(name: ts.Identifier): boolean;
    /** ...and all that is put in the list `name`, or in one that it has: `own[0] = 1`, `own.push(this.level)`, `rows[y]![x] = 1`. */
    isListKept(name: ts.Identifier): boolean;
    private isList;
    /** ...one of a fixed length too: `[[1, 0], [0, 1]] as const`. */
    private isListType;
    /** Whether `e`, an item of a list, is a whole number, or a list of those. */
    private item;
    /** Whether `e` is a whole number by what it says, where it's there at all. `self`, the variable that is asked about, is one. */
    number(e: ts.Expression, self?: ts.Symbol): boolean;
    /** What of JavaScript's own `e` is: a list, a text, or a Map or a Set. */
    private kindOf;
    /** All that `list.reduce((a, b) => a + b, 0)` may be, where the function is written there: what it starts as, and what each turn gives. */
    private sum;
    /** The type that the code says of the keys (0) and the values (1) of the Map `e`, or of what the Set `e` has. */
    private heldNode;
    /** Whether all that the function `runs` gives back is, or each item of the lists that it does. */
    isGiven(runs: ts.Node, list?: boolean): boolean;
    /** ...the field `field`, or each item of it, by its type or by all that it gets. */
    private isField;
    /** ...what a field gets. */
    fills(value: ts.Expression | ts.Symbol, list: boolean): boolean;
    /** ...and is an i32 in the match. */
    fillsI32(value: ts.Expression | ts.Symbol): boolean;
    private isI32Field;
    /** What `find` says of `of`, which is whole while it looks: one whose own writes read it is whole where all else is. */
    private found;
    /** Whether what a loop over the Set `e`, or the keys or the values of a Map, has is an i32. Undefined for any other `e`. */
    private heldIn;
    /** Whether each item of the list `e` is, as `self`'s are. Of a list of lists: all that is in those. */
    list(e: ts.Expression, self?: ts.Symbol): boolean;
    private givesList;
    /** ...the variable or the parameter `symbol`, or each item of it, by where it's made and what it's given. */
    isVariable(symbol: ts.Symbol | undefined, list: boolean): boolean;
    /** What the name of `const { n } = this.slot` or `for (const [i, v] of list.entries())` is: a field, one of a list, a place in one, or of the type that a Map has. */
    private takenFrom;
    /** Whether the whole number `e` is an i32 in the match too, and not an f32 that holds one, as `let sum = 0` is. */
    hasI32(e: ts.Expression): boolean;
    /** Whether any of `all`, which the function or the variable `runs` gives, is one. Asked once: one that isn't is asked no more for another that asks it. */
    private anyI32;
    /** What each item of `list.map(...)` is, where `e` is that: all that its function gives. */
    private mapped;
    isI32Variable(symbol: ts.Symbol | undefined): boolean;
    /** Whether `p` is what `reduce` gives its function of all before, and that is whole. */
    private isSum;
    /** Whether `p` is what a list's method gives its function: the place of an item, or an item of a list that `holds`. */
    private isItem;
    private isI32;
    private isListOfI32;
    /** Whether `type` says a number, or a list of them, and not which ones. */
    private isNumbers;
    private everyUse;
}
export {};
//# sourceMappingURL=whole.d.ts.map