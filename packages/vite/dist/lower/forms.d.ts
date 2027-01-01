/**
 * Forms that say what another does, which the match has already: `do { ... } while (left > 0);`, `Boolean(this.hp)`,
 * `Number(this.isOn)`, `this.bag.concat(more)`, `this.bag.at(-1)`, `Array.from(this.bag)`, and what goes over the names of a constant object:
 * `for (const kind in STATS)`, `kind in STATS`, `Object.values(STATS)`. What each is read as is written here (rewritten.ts).
 */
import ts from "@typescript/typescript6";
import type { GivenAs } from "./given-as.js";
/** What stands for a name of its own in a form's text. */
export declare const NAME = "\u0001";
/** What `list.at(i)` was given that the lowering reads as the place `index`, or null. */
export declare function givenToAt(index: ts.Expression): ts.Expression | null;
/** Whether `list` was a `concat`. */
export declare function isConcat(list: ts.ArrayLiteralExpression): boolean;
/** What a call is read as: text, and the arguments between, each by its place in the call. */
export type Form = readonly (string | ts.Expression | ts.Block)[];
export declare class Forms {
    private readonly checker;
    private readonly stays;
    private readonly isLine;
    private readonly given;
    /** `stays`: whether an expression is the same each time it's worked out, where nothing runs in between. `isLine`: whether nobody asks what it gives. */
    constructor(checker: ts.TypeChecker, stays: (e: ts.Expression) => boolean, isLine: (e: ts.Expression) => boolean, given?: GivenAs | null);
    /** What the call `node` is read as, or null. */
    of(node: ts.CallExpression): Form | null;
    /** `new Array(9).fill(0)` as `[...Array(9).keys()].map(() => 0)`, and `Array.from({ length: 9 }, (_, i) => i * 2)` as `[...Array(9).keys()].map((i) => i * 2)`. */
    private filled;
    /** Whether `e` is an object of a class or a type, a list, a Map or a Set, which `fill` puts itself in each place. */
    private isObject;
    private reads;
    /** `list.at(-1)` as `list[list.length - 1]`, and that of a list which is made there as `made.slice(-1)[0]`. Of a text too. */
    private at;
    /** Whether `e` can be worked out twice for the same: `i`, `i - 1`, `Math.floor(this.left / 2)`. */
    private isSteady;
    /** `kind in STATS` as `Object.keys(STATS).includes(kind)`. */
    has(node: ts.BinaryExpression): Form | null;
    /** Whether `for (const kind in STATS)` goes over a constant's names. */
    isOver(node: ts.ForInStatement): boolean;
    /** STATS of `for (const [kind, stat] of Object.entries(STATS))`. */
    entries(node: ts.ForOfStatement): ts.Expression | null;
    /** What `Object.name(of)` is given. */
    private objectIn;
    /** `[Kind.Rat, Kind.Orc]`, of an enum of texts. (One of numbers has its names among its values) */
    private valuesOf;
    /** Whether `e` names a constant object outside the classes, or one in it: `STATS`, `CONFIG.stats`. */
    private isConstant;
    private symbolOf;
    /** Whether `name` is JavaScript's own. */
    private isOwn;
    private isAll;
    /** `orNone`: or nothing. */
    private isList;
    /** Whether `[...e]` is what `Array.from(e)` gives: of a list, a text, a set, a map's keys or values. */
    private isListed;
    /** Whether `e` is never a list: `concat` puts in one as it is. */
    private isNoList;
}
/** Whether `body`, a loop's, has a `continue` of that loop. */
export declare function goesOn(body: ts.Node): boolean;
/** Whether what is after the lines of `body`, put with them, would read one of their variables for another by the name. */
export declare function hides(body: ts.Block, after: ts.Node): boolean;
//# sourceMappingURL=forms.d.ts.map