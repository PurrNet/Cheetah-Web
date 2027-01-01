/**
 * A line that keeps what it takes out of a list: `const [card] = this.deck.splice(i, 1);`, `const hand = this.deck.splice(0, 3);`.
 * It's read as one that keeps those items, and one that takes them out (rewritten.ts): `const card = this.deck[i]; this.deck.splice(i, 1);`.
 */
import ts from "@typescript/typescript6";
/** Before the place that such a `splice` is given: what it was given is worked out on the line before. */
export declare const CUT = "/*purr:cut*/";
export interface Cut {
    readonly made: ts.VariableDeclaration;
    readonly call: ts.CallExpression;
    readonly list: ts.Expression;
    /** The variable that gets the only item: `card`. Undefined where it's all of them that are kept. */
    readonly one?: ts.Identifier;
    /** 0 of `const [card = 0] = ...`. */
    readonly or?: ts.Expression;
    /** Whether it says that there is one: `this.deck.splice(i, 1)[0]!`. */
    readonly isSure: boolean;
}
/** What the line `node` takes out, or null. */
export declare function cutOf(node: ts.VariableStatement): Cut | null;
/** Whether `e` is a `splice`, whose list nothing else has: `this.events.splice(0)`. */
export declare function isCut(e: ts.Expression): boolean;
/** What the last `?.` of the chain `e` asks for: `this.near` of `this.near?.bag.splice(0, 1)`. */
export declare function askedFirst(e: ts.Expression): ts.Expression | null;
/** Whether the `splice` takes one item and puts none in. */
export declare function takesOne({ arguments: given }: ts.CallExpression): boolean;
/** Of `value`, what the line `const hand = this.deck.splice(0, 3);` keeps: the statement after it, which takes that out. Null for any other. */
export declare function takenBy(value: ts.Node): ts.Statement | null;
/** What the `splice` with `given` was given in the developer's line, where that keeps what it takes out. */
export declare function givenToCut(given: readonly ts.Expression[]): readonly ts.Expression[];
//# sourceMappingURL=cuts.d.ts.map