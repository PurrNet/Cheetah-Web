import ts from "@typescript/typescript6";
import { type Classes } from "./classes.js";
import { type Problem, type SimMethod } from "./model.js";
import type { Tree } from "./tree.js";
/** Something a body does, where it's written, and how a sentence says it: "changes gold", "uses document". */
export interface Use {
    readonly node: ts.Node;
    readonly said: string;
    /** A function or a value that could be the match's too, once written as the match's: no View is its fix. */
    readonly plain?: boolean;
}
/** What a helper is to those who call it. A `mixed` one is an error in itself, so its callers say nothing. */
export type Side = "either" | "match" | "page" | "mixed";
export declare const MATCH_CLOCKS: Set<string>;
export declare class Helpers {
    private readonly checker;
    private readonly classes;
    private readonly tree;
    private readonly sources;
    private readonly byNode;
    private readonly byName;
    private readonly bodies;
    private readonly families;
    private readonly match;
    private readonly page;
    /** The helpers simulated code runs, through others too, and those the page does. */
    private readonly simulated;
    private readonly shown;
    /** Those a worker runs. */
    private readonly worked;
    private readonly helpers;
    constructor(checker: ts.TypeChecker, classes: Classes, tree: Tree, sources: readonly ts.SourceFile[]);
    side(m: SimMethod): Side;
    /** Whether the match's Purr has it: what simulated code runs, and what mixes the two, whose lowering says where. */
    lowered(m: SimMethod): boolean;
    /** Whether the page's bundle keeps it: one that changes nothing of the match, but for a worker's part, which is the game's program's. */
    kept(m: SimMethod): boolean;
    /** What the match has and the page can't do that `m` does: "changes gold (Purse.ts:12)". */
    changes(m: SimMethod): string;
    /** What of the page `m` uses: "uses document (Hud.ts:12)". */
    uses(m: SimMethod): string;
    /** The change a mixed helper makes, for the page's line in it. */
    alsoChanges(m: SimMethod): string | null;
    /** The first of the page's that `node`, in `m`, uses, itself or through a helper it calls. */
    pageUse(m: SimMethod, node: ts.Node): Use | null;
    /** Why simulated code can't call `m`, one of the page's, and what to write at `call`. */
    refusal(m: SimMethod, call: ts.CallExpression | null, asked: boolean): string;
    /** The page's code that calls one of the match's helpers, or names it as a value: said there. */
    problems(): Problem[];
    /** The helper of the page's that a call of `m` may run. */
    pageOf(m: SimMethod): SimMethod | undefined;
    /** ...and the match's. */
    matchOf(m: SimMethod): SimMethod | undefined;
    /** The method a name after a dot is, of a simulated class. */
    named(node: ts.Node): SimMethod | undefined;
    /** One of the page's that calls or names the match's: its error is there, and not at its use of the page. */
    private crosses;
    private classify;
    private follow;
    private formCalls;
    /** The methods a call of `m` may run: its own, and each that overrides it. */
    private family;
    private body;
    /** A file's code that is no simulated class's: what it names of their methods. */
    private readonly outsides;
    private outside;
    private names;
    /** What `root` does: a method's body, or a part of `method`'s. */
    private read;
    /** What `n` itself changes of the match, or does that only the match can. */
    private changeOf;
    /** The match's field a place is in (`this.gold`, `other.at.x`, `Unit.count`, `body.velocity`), or null for the page's or a local's. */
    private matchField;
    /** What `n` itself uses of the page. */
    private pageOfNode;
    /** A function of the project's: one that only works something out could be a method of the match's. */
    private functionUse;
    /** A type of the browser's or a library's in a signature or a local's: `el: HTMLElement`. */
    private pageType;
    private constant;
    /** "changes gold (Purse.ts:12)": where, for a use said at another's line. */
    private said;
}
/** A literal, or what's worked out of literals alone: simulated code has it where it's read. */
export declare function isConstant(classes: Classes, node: ts.Expression): boolean;
//# sourceMappingURL=helpers.d.ts.map