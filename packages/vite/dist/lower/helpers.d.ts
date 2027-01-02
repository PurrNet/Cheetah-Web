import ts from "@typescript/typescript6";
import { type Classes } from "./classes.js";
import { GivenAs } from "./given-as.js";
import type { Holds } from "./page-types.js";
import { Havings } from "./having.js";
import { Names } from "./names.js";
import { type Problem, type SimMethod, type SimStruct } from "./model.js";
import type { Tree } from "./tree.js";
import { Wholes } from "./wholes.js";
/** Something a body does, where it's written, and how a sentence says it: "changes gold", "uses document". */
export interface Use {
    readonly node: ts.Node;
    readonly said: string;
    /** A function or a value that could be the match's too, once written as the match's: no View is its fix. */
    readonly plain?: boolean;
    /** A constant that the match can't have as it is: what's wrong with it, and what to write instead. */
    readonly why?: string;
    /** The field of this machine's that it uses, whether it sets it, and where to do that instead. */
    readonly local?: {
        readonly name: string;
        readonly sets: boolean;
        readonly holds: Holds;
        readonly declared: boolean;
    };
}
/** What a helper is to those who call it. A `mixed` one is an error in itself, so its callers say nothing. */
export type Side = "either" | "match" | "page" | "mixed";
export declare const CHANGES: Set<string>;
export declare const MATCH_CLOCKS: Set<string>;
/** A list in what a field or a variable keeps: where in it, `["[]"]` of `this.rows[1]`, and its type. */
interface ListIn {
    readonly path: readonly string[];
    readonly type: ts.Type;
}
export declare class Helpers {
    private readonly checker;
    private readonly classes;
    private readonly tree;
    readonly sources: readonly ts.SourceFile[];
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
    /** The functions outside the classes, and those of them that simulated code runs. */
    private readonly modules;
    private readonly outsiders;
    readonly naming: Names;
    readonly having: Havings;
    readonly wholes: Wholes;
    readonly given: GivenAs;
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
    /** The method declared as `node`. */
    methodAt(node: ts.Node): SimMethod | undefined;
    /** One of the page's that calls or names the match's: its error is there, and not at its use of the page. */
    private crosses;
    private classify;
    private follow;
    private formCalls;
    /** The methods a call of `m` may run: its own, and each that overrides it. */
    family(m: SimMethod): readonly SimMethod[];
    /** The declarations a call of `m` may run: of a constructor its fields' starts too, and the one above it where it has none written. */
    bodiesOf(m: SimMethod): readonly ts.Node[];
    private body;
    /** What a constructor does: its fields' starts, its body, and the constructor above it. */
    private begun;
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
    changedAt(n: ts.Node, kept: ts.Symbol): readonly string[] | null;
    /** What has the object that `n` changes in it, from the nearest. */
    private changesOn;
    /** ...from `place`, which has what `n` changes at `path`. */
    private changedFrom;
    private readonly changersOf;
    /** The code of `file` that changes something or waits, in its order: asked for again and again, and little of all there is. */
    private changers;
    /** ...of `root`. */
    private changersIn;
    /** Whether running `method` may change what `kept` holds, at least this deep in it (changedIn), or give it another whole (0). */
    private reachesIn;
    /** Whether `n` is `kept = ...`, `kept += ...` or `kept++`. */
    private gives;
    /** What `changers` has by what it changes, of every file. */
    private changersBy;
    private changedBy;
    private readonly changing;
    /** Every change in the game's code of what `kept` holds, and each `kept = ...` (0 deep). */
    private changesOf;
    private readonly settled;
    /**
     * Whether nothing in the game's code changes a `struct` once it's made, so a copy of one is never told from it:
     * `class Point { constructor(readonly x: f32, readonly y: f32) {} plus(o: Point): Point { ... } }`.
     */
    isSettled(struct: SimStruct): boolean;
    private below;
    /**
     * What changes a field that is declared in a class or a type, by that and by all around it: null for a pattern. (By where
     * the field is declared: `list[0]!.x` has a symbol of its own for it)
     */
    private get changedBelow();
    private readonly swaps;
    /** The fields of `file` that a pattern gives values: `[at.x, at.y] = [at.y, at.x]`. */
    private swapped;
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
    /** What `is` finds in the code that making an object by the constructor `maker` runs, or null. */
    asMade(maker: SimMethod, is: (n: ts.Node) => boolean): ts.Node | null;
    /** Whether making a plain class's object by `made` does more than fill it: its constructor changes what it's handed, or something of the match. */
    doesMore(made: ts.NewExpression): boolean;
    /** Whether `n` fills a field of its own object as that spawns, before any method of it could wait: `@on(Events.Spawned) fill() { this.items.push(1); }`. */
    private setsUp;
    /**
     * What in `root` changes what `kept` holds (reachesIn), itself, by what it calls, or by a wait, while which other code
     * does. No `kept` is one that the caller changes: every wait. `path`: only what is there in it (changedAt).
     */
    changesIn(root: ts.Node, kept: ts.Symbol | null, least: number, path?: readonly string[]): ts.Node[];
    /** What in `root` does what `is` finds of the code that changes something: itself, by what it calls, or by a wait, while which other code may do it to a field of `kept`. */
    doing(root: ts.Node, is: (n: ts.Node) => boolean, kept: readonly ts.Symbol[]): ts.Node[];
    /** Whether the change `n` is of something that `root` looks at, itself or by what it calls. */
    isAsked(n: ts.Node, root: ts.Node): boolean;
    /** Whether `root` may look at what one of `kept` has, itself or by what it calls: a wait may, as other code runs. `but`: where naming one doesn't count. */
    looks(root: ts.Node, kept: readonly ts.Symbol[], but?: (n: ts.Identifier) => boolean): boolean;
    /** Whether `e` gives the same each time it's worked out, while no other code changes anything: `this.bag[this.at]`, not `this.bag[this.next()]` where `next` counts on. */
    steady(e: ts.Node): boolean;
    /** What of `is` running the method may do, itself or by what it calls. */
    private runs;
    /**
     * Where `name`, a copy the match has of what `kept` holds, is read in `root` once that may have changed: TypeScript's
     * is the one that changed. `least`: 2 where it's an element of it, 1 where it's the whole.
     */
    staleAfter(name: ts.Symbol, root: ts.Node, kept: ts.Symbol | null, least: number, path?: readonly string[], list?: ListIn): {
        readonly use: ts.Node;
        readonly by: ts.Node;
    } | null;
    /** ...of what the list in the place `list` holds, wherever that is: `this.rows[1]`. */
    staleOf(name: ts.Symbol, root: ts.Node, list: ts.Expression): {
        readonly use: ts.Node;
        readonly by: ts.Node;
        readonly waits: ts.Node | null;
    } | null;
    /** How many lists are in each other in what `of` is: 2 for `i32[][]`, and for a Map of lists. */
    private depthOf;
    /**
     * What a turn of a loop, or of the function of a list's method, changes that a later one reads of its own, `name`, where they go over
     * a copy of what the place `of` holds, or with `each` the list there: `for (const p of this.ps.filter(...)) { sum += p.x; this.ps[1]!.x = 50; }`.
     * `turn`: what each runs.
     */
    staleTurn(turn: ts.Node, name: ts.Symbol, of: ts.Expression, each?: boolean): ts.Node | null;
    /**
     * ...by the next turn of a loop over it, which `by` is in: `for (const s of slots) { sum += s.count; this.bag[2]!.count = 50; }`
     * goes over the copy, from before. A new list of the objects (`slots.filter(...)`) has the same ones, and no more.
     */
    private nextTurn;
    /** The variables that a loop has for what each turn is of. */
    private namesOf;
    /** Whether `n` names `name`. */
    readIn(n: ts.Node, name: ts.Symbol): boolean;
    /** ...of the parameter `at` of `method`, given what `kept` holds, of what it takes from it, and of those it hands it on to. */
    staleParameter(method: ts.Node, at: number, kept: ts.Symbol | null, least: number, seen?: Set<ts.Node>): {
        readonly use: ts.Node;
        readonly by: ts.Node;
    } | null;
    /** The variable `n` makes of an object that the list or the Map `from` has, and where it's there: `const cell = cells.find(...)!`, `for (const cell of cells)`. */
    private takenFrom;
    /** ...of what is in the object `from`, or in one of its lists: `const slot = bag.slot;`, `const first = bag.slots[0]!;`, and its place there (changedAt). */
    private partFrom;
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
    /** Whether the method `method`, or one it hands its parameter `at` on to, changes the object it's given there. */
    changesGiven(method: ts.Node, at: number): boolean;
    private handedOn;
    /** Where the value `n` names goes: true into a place that keeps it, or the parameters it is handed to, or null where it's only read. */
    private goes;
    /** The game's own methods, or the constructor or the getter, that `call` may run: none for JavaScript's and the framework's. */
    callees(call: ts.CallExpression | ts.NewExpression | ts.PropertyAccessExpression): readonly ts.Node[];
    /** ...and those of them that are handed its values: of `new Bullet(3)`, Bullet's own constructor and none of its entity's other classes. */
    takers(call: ts.CallExpression | ts.NewExpression): readonly ts.Node[];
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
    /** Whether `root` may run the code `n`: it's in it, or in what it calls. */
    mayRun(root: ts.Node, n: ts.Node): boolean;
    /** The bodies a method may run. */
    private calledBy;
    private plainProblem;
    /** The methods or the constructor of a plain class `n` may call: one for each class under a base class's that has its own. */
    private plainCalled;
    /** The function outside the classes that `n` is called by, where the match can have it. */
    outerAt(n: ts.Node): ts.FunctionDeclaration | ts.MethodDeclaration | null;
    /** Why the match can't have the function outside the classes that `callee` names, or null for what is none. */
    outerCannot(callee: ts.Expression): string | null;
    private isVariable;
    private readonly outers;
    /** What of the page a function outside the classes uses, itself or through those it calls. */
    private pageOfOuter;
    /** ...itself. What JavaScript has that the match hasn't is said where the function has it. */
    private outer;
    /** A file's code that is no simulated class's: what it names of their methods. */
    private readonly outsides;
    private readonly outsidePlain;
    private outside;
    private names;
    private readonly parts;
    /** What the line `root` does, or another part of a method: read once, as each place that an object goes asks what its lines do. */
    private doings;
    /** What `root` does: a method's body, or a part of `method`'s. */
    private read;
    /** What `n` itself changes of the match, or does that only the match can. */
    private changeOf;
    /** The match's field a place is in (`this.gold`, `other.at.x`, `Unit.count`, `body.velocity`), or null for the page's or a local's. */
    matchField(place: ts.Expression): string | null;
    /** Whether the value that a constructor sets this machine's field to can be where that is declared, and whether it's the scene's, as what `holds` a model is. */
    private howSet;
    /** What `n` itself uses of the page. */
    private pageOfNode;
    /** A function of the project's: one that only works something out could be a method of the match's. */
    private functionUse;
    /** A type of the browser's or a library's in a signature or a local's: `el: HTMLElement`. */
    private pageType;
    /** "changes gold (Purse.ts:12)": where, for a use said at another's line. */
    private said;
}
export declare const FRAMEWORK: RegExp;
/** The browser's or a library's type that `node` names. Null for the game's own, @purrnet/cheetah's and the language's. */
export declare function libraryType(checker: ts.TypeChecker, node: ts.TypeReferenceNode): ts.Symbol | null;
/** A literal, or what's worked out of literals alone: simulated code has it where it's read. */
export declare function inside(n: ts.Node, root: ts.Node): boolean;
export declare function isConstant(classes: Classes, node: ts.Expression): boolean;
/** Where `node` is, as a message says it: Purse.ts:12. */
export declare function placeOf(node: ts.Node): string;
/** Whether `n` is only asked whether it is there, or of which class: `n === null`, `if (n)`, `n instanceof Hunt`. */
export declare function onlyAsked(n: ts.Node): boolean;
export {};
//# sourceMappingURL=helpers.d.ts.map