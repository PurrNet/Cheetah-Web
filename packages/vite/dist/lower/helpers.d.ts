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
    /** The plain classes simulated code uses: what is in them is no page's code. */
    private readonly plain;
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
    /** The declarations a call of `m` may run. */
    bodiesOf(m: SimMethod): readonly ts.Node[];
    private body;
    private readonly plainBodies;
    /** What a body names, and what the plain classes' methods it calls do. */
    private reached;
    private plainBody;
    /** What of the match a plain class's method does that the page can't, itself or through those it calls (not its own object's fields: the page may have one too). */
    private plainUse;
    /**
     * Where a plain class's `method`, called on an object the list or Map `kept` holds, changes what `kept` holds, itself
     * or through those it calls (`self.parts[0]!.go(...)`): the object is out of it for the call, and is put back over that.
     */
    changesKept(method: ts.Node, kept: ts.Symbol): ts.Node | null;
    /** How far in what `kept` holds the change `n` is: 1 for one of itself (a push, an element replaced), 2 for one in an element. 0: it's none, or gives it another whole. `path`: only one in what is there in it (changedAt). */
    private changedIn;
    /** Where in what `kept` holds the change `n` is, from `kept`: a field's name, "[]" for an element, "()" for a method that changes what it's called on. Null where it's none. */
    private changedAt;
    /** Whether running `method` may change what `kept` holds, at least this deep in it (changedIn), or give it another whole (0). */
    private reachesIn;
    /** Whether `n` is `kept = ...`. */
    private gives;
    private readonly changing;
    /** Every change in the game's code of what `kept` holds, and each `kept = ...` (0 deep). */
    private changesOf;
    /**
     * What changes the object at `path` in what the field `kept` holds, anywhere in the game's code, where it may run once
     * `since` has: what fills a new object's own field as that spawns runs before any other code.
     */
    changesAt(kept: ts.Symbol, path: readonly string[], since: ts.Node): ts.Node | null;
    /**
     * What changes the field `kept` while a method waits, as any of the game's code may run then: at least this deep in it
     * (changedIn), or giving it another whole (0). A method's own variables are changed by no other code.
     */
    whileWaiting(kept: ts.Symbol, least: number, counts?: (_: ts.Node, deep: number) => boolean, path?: readonly string[]): ts.Node | null;
    /** Whether `n` fills a field of its own object as that spawns, before any method of it could wait: `@on(Events.Spawned) fill() { this.items.push(1); }`. */
    private setsUp;
    /**
     * What in `root` changes what `kept` holds (reachesIn), itself, by what it calls, or by a wait, while which other code
     * does. No `kept` is one that the caller changes: every wait. `path`: only what is there in it (changedAt).
     */
    changesIn(root: ts.Node, kept: ts.Symbol | null, least: number, path?: readonly string[]): ts.Node[];
    /**
     * Where `name`, a copy the match has of what `kept` holds, is read in `root` once that may have changed: TypeScript's
     * is the one that changed. `least`: 2 where it's an element of it, 1 where it's the whole.
     */
    staleAfter(name: ts.Symbol, root: ts.Node, kept: ts.Symbol | null, least: number): {
        readonly use: ts.Node;
        readonly by: ts.Node;
    } | null;
    /** ...of the parameter `at` of `method`, given what `kept` holds, of what it takes from it, and of those it hands it on to. */
    staleParameter(method: ts.Node, at: number, kept: ts.Symbol | null, least: number, seen?: Set<ts.Node>): {
        readonly use: ts.Node;
        readonly by: ts.Node;
    } | null;
    /** The variable `n` makes of an object that the list or the Map `from` has, and where it's there: `const cell = cells.find(...)!`, `for (const cell of cells)`. */
    private takenFrom;
    private readonly refound;
    /**
     * Whether a plain class's `method` changes the object it's called on: by name (Classes.plainChanges), or perhaps
     * another way before it reads it again (`g.brain.go(1); return this.state;`), where a copy would still have the old.
     */
    changesOwn(method: ts.Node): boolean;
    /** Whether `method` reads its own object after something that may change it through where the match keeps it. */
    private readsAfter;
    /** Whether `n` changes an object of `own`, or what has one, that an entity or a class keeps. */
    private changesOne;
    private readonly reaching;
    /** Whether running `method` runs a change `changesOne` finds. */
    private reachesOne;
    private readonly replacing;
    /** Whether running `method` may give a place that has an object of `own` another. */
    private replaces;
    /** Whether `n` gives a place an entity or a class keeps, which has an object of `own` or what one is in, another (`wolf.state = new Hunt()`). */
    private replacesOne;
    /**
     * Where a plain class's `method` uses its own object once the place that has it may have another
     * (`wolf.changeState(new Hunt()); this.timer = 0;`): TypeScript's is the old one still, and the match has the new one
     * there. Null where it doesn't, or where the method only reads its object, whose copy it has.
     */
    usedOnceReplaced(method: ts.Node): {
        readonly use: ts.Node;
        readonly by: ts.Node;
    } | null;
    private readonly handed;
    /**
     * Whether the method `method` puts its parameter `at`, an object of a plain class, somewhere the match keeps it, itself
     * or through one it hands it to (`changeState(next: WolfState) { this.state = next; }`): its caller gives it up.
     */
    keeps(method: ts.Node, at: number): boolean;
    private handedOn;
    /** Where the value `n` names goes: true into a place that keeps it, or the parameters it is handed to, or null where it's only read. */
    private goes;
    /** The game's own methods, or the constructor or the getter, that `call` may run: none for JavaScript's and the framework's. */
    callees(call: ts.CallExpression | ts.NewExpression | ts.PropertyAccessExpression): readonly ts.Node[];
    /** Whether `node` calls one of the game's own methods or waits: other code runs in it. */
    leaves(node: ts.Node): boolean;
    /**
     * Whether `n`, a variable or a parameter with an object of a plain class, may be given away where it is written: null
     * where it is neither, else the next use of it that may run after, which would be of the one that was given. Asking
     * whether it is null, or of which class, is none: a copy answers the same.
     */
    givenAway(n: ts.Identifier): {
        readonly after: ts.Node | undefined;
    } | null;
    /** The bodies a method may run. */
    private calledBy;
    private plainProblem;
    /** The methods or the constructor of a plain class `n` may call: one for each class under a base class's that has its own. */
    private plainCalled;
    /** A file's code that is no simulated class's: what it names of their methods. */
    private readonly outsides;
    private readonly outsidePlain;
    private outside;
    private names;
    /** What `root` does: a method's body, or a part of `method`'s. */
    private read;
    /** What `n` itself changes of the match, or does that only the match can. */
    private changeOf;
    /** The match's field a place is in (`this.gold`, `other.at.x`, `Unit.count`, `body.velocity`), or null for the page's or a local's. */
    matchField(place: ts.Expression): string | null;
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
/** Whether `n` is only asked whether it is there, or of which class: `n === null`, `if (n)`, `n instanceof Hunt`. */
export declare function onlyAsked(n: ts.Node): boolean;
//# sourceMappingURL=helpers.d.ts.map