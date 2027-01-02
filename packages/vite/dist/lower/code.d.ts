import ts from "@typescript/typescript6";
import { type Classes } from "./classes.js";
import { type Problem, type PType, type Shown, type SimClass, type SimEntity, type SimMethod, type SimPlain, type SimStruct } from "./model.js";
import { Out } from "./out.js";
import { type Helpers } from "./helpers.js";
import { type Sharing } from "./sharing.js";
import type { Dispatch, Picked, Tree, Variant } from "./tree.js";
/**
 * For measuring what the simulation's code shares (purrc's `--sharing`): PURR_SAY_COPIES=1 writes `[...a]` as the copy it
 * is, which Purr says nothing of, as its values are copied wherever they are put. What is refused for sharing an object is
 * then written as it is: which places share one is purrc's to work out.
 */
export declare const saysCopies: boolean;
/** None, read, written. */
export type Access = 0 | 1 | 2;
/**
 * What a method's own lines reach: its parameters in Purr, or what the function it becomes is given. What the methods
 * it calls reach is theirs to say, and purrc's to carry here.
 */
export declare class Needs {
    self: Access;
    transform: Access;
    body: Access;
    capsule: Access;
    physics: Access;
    time: boolean;
    viewTime: boolean;
    timeScale: Access;
    chunksStreaming: Access;
    world: Access;
    /** The entity itself (this): a function is handed it. */
    entity: boolean;
    /** The components of the entity's other classes it reaches, those above the method's own or under it. */
    readonly components: Map<SimClass, Access>;
    readonly statics: Map<SimClass, Access>;
    /** One selection per component name. Defined entity markers only need the handle. */
    readonly queries: Map<string, boolean>;
    query(name: string, reads?: boolean): void;
    /** The queries its text goes through, in the order of their names. */
    private rows;
    /** What is the match's own, whichever entity the code is for. */
    match(): string[];
    /** The components of the entity the code is of, by its class's name for each: the method's own class's first. */
    entitys(owner: SimClass): string[];
    /** Where that entity is, and what of its body the code reads: a static tick's too, by the components it takes. */
    place(): string[];
    /** A function's `given` clause: nothing where its text reaches nothing. */
    clause(owner: SimClass, own?: readonly string[]): string;
    /** Sibling / ECS component parameters read (1) or written (2) by this method, keyed by TS parameter name. */
    readonly paramAccess: Map<string, Access>;
    /** Defined entities with compound parts / tilemaps spawned by this code. */
    readonly attachParts: Set<SimEntity>;
    component(cls: SimClass, access: Access): void;
    static(cls: SimClass, access: Access): void;
    param(name: string, access: Access): void;
    /** What of the match the code reached, as a worker's refusal names it: null for code that has only its own values. */
    reached(): string | null;
    /** Whether the code changes what the match keeps: a field, a place, a body, its time. Its spawns and sends aren't here. */
    changes(): boolean;
    /** Forgets what was reached, once a worker's refusal said it: the next line is checked alone. */
    forget(): void;
}
/** The lines of a function the lowering writes by itself. `is`: what the TypeScript calls it, `new Enemy`, and the code that purr's errors in it are said at. */
export type SupportLines = readonly string[] & {
    readonly is?: {
        readonly named: string;
        readonly at: ts.Node;
    };
};
/** What every method's code is lowered with: the program's classes, and what the writer keeps across methods. */
export interface Context {
    readonly checker: ts.TypeChecker;
    readonly classes: Classes;
    readonly tree: Tree;
    readonly helpers: Helpers;
    readonly sharing: Sharing;
    /** The match counts in the page's pixels (pixels.ts). */
    readonly pixels: boolean;
    /** Each `View(...)` call of a class's, numbered in the order they're written. */
    readonly shownIndex: ReadonlyMap<ts.CallExpression, number>;
    /** The functions of SUPPORT the game's code calls, which the writer adds once. */
    readonly support: Set<string>;
    /** Generated per-type support helpers written once after SUPPORT. */
    readonly customSupport: Map<string, SupportLines>;
    /** A function the code calls: the writer writes it once. */
    use(variant: Variant): void;
    /** An object of a plain class as its fields start, before its constructor: a literal. */
    started(plain: SimPlain): string;
    /** The starts of a plain class's own fields, each as a line that sets it: what it does once `super(...)` has run. */
    starts(plain: SimPlain): readonly {
        readonly code: string;
        readonly at: ts.Node;
    }[];
    /** The function that makes one of a class of a family, whose constructor or one above it runs. */
    make(plain: SimPlain): string;
    /** The function that runs the body of the class a family's value is of. */
    usePicked(picked: Picked): string;
    /** A call through a reference that tests the entity's class: the writer writes its function once. */
    useAny(dispatch: Dispatch): void;
}
/**
 * How a method is compiled: for which class (`view`, whose overrides its calls on `this` run), and as what: an entry's
 * system or handler, a function, or an entry as a function (`super.tick()`).
 */
export interface Compile {
    readonly view: SimClass;
    readonly form: "entry" | "function" | "base";
    /** The `@worker` that reaches this method, where it is checked as what a worker calls. */
    readonly worker?: SimMethod;
}
/** A component's parameter in a method of `owner`'s: its own is purrSelf, another class's purrUnit. */
export declare function componentName(cls: SimClass, owner: SimClass): string;
/** Lowers one method's body into `out`, at `indent`, and says what it reached. */
export declare class Code {
    private readonly ctx;
    private readonly method;
    private out;
    private readonly problems;
    readonly needs: Needs;
    /** Whether an input's sample reads `devices.camera` or `devices.screen`: it takes PurrPageCamera. */
    usesCamera: boolean;
    /** Whether it reads the camera every input carries by Three.js's names (`devices.camera.fov`): it takes PurrCameraNow. */
    usesCameraNow: boolean;
    /** Its `View(() => ...)`s, as lowered. */
    readonly shown: Shown[];
    private readonly scopes;
    private temps;
    /** The call a statement is made of, which may change another entity's components (other.damage(2);). */
    private statementCall;
    /** The call of an async method `await` is before. */
    private awaited;
    /** The Edits that call asked for, which the statement wraps it in. */
    private edits;
    private readonly inHelper;
    private readonly isInput;
    private readonly checker;
    private readonly classes;
    private readonly tree;
    /** Which numbers are whole, by the variables that are in scope and by what the code says of the others. */
    private readonly whole;
    /** The entities whose starting value was refused (`const car = Car.spawn({ wrong })`), of which nothing is known. */
    private readonly unknown;
    private readonly shownIndex;
    private readonly support;
    private readonly customSupport;
    /** The method's class: its component is purrSelf. */
    private readonly owner;
    /** The class the code is compiled for: its calls on `this` run that class's overrides. */
    private readonly runsFor;
    private readonly form;
    /** If this method takes a physics Body sibling parameter, its TS name (reused for `this.position` and `ignore: this`). */
    private readonly bodyParamName;
    /** If this method takes a physics CapsuleCollider sibling parameter, its TS name (reused for CharacterController). */
    private readonly capsuleParamName;
    /** Whether this method runs per-entity (non-static, OR static ECS system with component parameters). */
    private readonly hasMatchedEntity;
    /** Nesting depth of `for (... of Foo.findAll())` query loops (Purr forbids `await` inside query loops). */
    private inQueryLoop;
    private edit;
    private readRow;
    /** The function given to a list's method, while its body is lowered: what its `return`s give (listBlock). */
    private block;
    /** Calls that give a list's own struct (`cells.find(...)`), as a Map's `get` gives the Map's. */
    private readonly ownStructs;
    /** The statements lowered so far, whatever came of each (told). */
    private readonly reached;
    /** Those that are no part of the match, for a reason said: nothing inside one is looked at. */
    private readonly outside;
    /** How many lines the statements inside the one being lowered wrote, which aren't its own. */
    private nested;
    /** The calls and changes of the body being lowered, each held to account. None outside one. */
    private effects;
    /** Why the one being lowered writes no line, once said (because). */
    private reason;
    /** What this code works out that's written beside its body: a parameter's value where none is given, a field's as it starts. */
    private readonly workedOut;
    /** The innermost statement that was refused. */
    private refusedAt;
    /** The `@worker` this code is, or is called by: it has only what it is passed, and nothing of the match. */
    private readonly worker;
    /** The plain class whose method this is: `this` is the value it's called on, `purrMe`. */
    private readonly plain;
    /** The statement being lowered and its indent: what an expression needs done before it goes there. */
    private line;
    /** The parameters it gives away (Helpers.keeps) and changes before, whose own copy it has: each one's name in Purr. */
    private readonly taken;
    /** The parameters whose objects the method changes, which are its caller's: only with PURR_SAY_COPIES. */
    readonly handedBack: Set<string>;
    /** The code being lowered, all that can name its variables: the method's body, or the start of a field that a constructor works out. */
    private root;
    /** What a call hands each parameter, where other classes' methods stand in for this one: each's own type otherwise. */
    private readonly hands;
    /** The calls that were done before their statement, and what each gave: an expression may be asked twice. */
    private readonly done;
    /** Whether each call that was asked about only asks: onlyAsks. */
    private readonly harmless;
    /** What each expression was last made into: inTurn. */
    private readonly made;
    /** The expressions that are asked whether they have a value (asItIs). */
    private readonly unsure;
    constructor(ctx: Context, method: SimMethod, out: Out, problems: Problem[], as?: Compile);
    /** A parameter's name in Purr (a Purr keyword gets a _). */
    purrName(name: string): string;
    /** Has nothing said of `name`, whose parameter is refused where it's declared. */
    private leaveOut;
    /** The body's statements, each a line or more of `out`. False once something in it was refused. */
    body(indent: number): boolean;
    private bodyOf;
    /**
     * Lowers `node` by `run`, and holds it to every front end's one rule: a statement ends as Purr, as an error, or as
     * nothing for a reason given to because(). One that ends as none of them is marked, and purrc says so at its line.
     */
    private told;
    /** The statement being lowered writes no line of its own, and this is why. */
    private because;
    /** `node`, which is never lowered, and why. */
    private leftOut;
    /** `node`'s Purr by `make`, with its mark in it where it does something: Effects. */
    private effect;
    /** Whether something in `node` that is still to be worked out does something. */
    private acts;
    /** Whether a call is the engine's or TypeScript's own, and runs no method or constructor of the game's. */
    private givenCall;
    /** Whether nothing is lost with `node`: a call that only works out a value or looks something up, a `new` that only makes one (harmless.ts). */
    private onlyAsks;
    /** Marks each call or change in `body` that was dropped from the line it's in. */
    private effectsLost;
    /** Marks each statement in `node` that the lowering never came to. A function's are the match's where one of them is. */
    private neverReached;
    /** Whether the method gives its parameter `p` another value: one that is copied wherever it goes, so what the caller has stays. */
    private setsOwn;
    /** Whether the `i`th parameter, which always has a value, is handed as one that may have none: a method that stands in for this one may be called without it. */
    private opened;
    /** What the parameter `p` is, `from` what its call handed over: that, or its default where the call left it out. */
    private givenOr;
    /** What a call hands `method`: each value it gives, and none for each it leaves out. `bodies`: those it may run. */
    private handedTo;
    private statement;
    /** Lowers statements of one block. What is refused in one is said, and then what is in the next ones. */
    private each;
    /** What is refused in the branches of `node` and in its loop, whose own line was refused before they were come to. */
    private underRefused;
    /**
     * `this.hp + await this.damage()`: TypeScript reads this.hp before the wait, and Purr after it. What a wait in `node`
     * comes after is read on a line before, where other code may change it meanwhile.
     */
    private readFirst;
    private readBefore;
    private keepFirst;
    /** Whether `node` is an object of the match's, whose fields are changed where it is. */
    private namesObject;
    /**
     * Whether nothing changes what `node` gives while the method waits: a constant, a variable of its own, a field that is
     * only set as its object spawns. `whole`: whether it is the same one, whatever is in it.
     */
    private steady;
    /**
     * In a worker, or what one calls: refuses what `node`'s code just reached of the match, so the innermost place that
     * reached it is the one named. Every way to the match is a need (Needs), so nothing gets by unseen.
     */
    private alone;
    /** A worker's refusal at `node`: what it can't do and what to write, said of the method the worker calls where it is one. */
    private workerCant;
    /** `await` in a worker, or in what one calls: a worker runs to its end. */
    private workerAwait;
    /** A worker, or what one calls, starting the worker `other`. */
    private workerStarts;
    /** `Workers.start(Terrain.build, { ... }, ...)` in simulated code or in a worker: refused as the worker's plain call is there. */
    private workersCall;
    private statementOf;
    /** Refuses a function made here that isn't one of the class's methods to the match (lifted.ts). */
    private notMade;
    /** The cases of a switch as Purr has them: of a whole number or an enum, each a constant, and no two the same. Null where one is not. */
    private constantCases;
    /** ...of any other value, and of cases that are worked out: which of them is the first that is equal, asked in their order, is what Purr's switch is of. */
    private askedCases;
    /** A switch, none of whose cases falls into the next. */
    private switchStatement;
    private branch;
    private scoped;
    /** Keeps the name of a variable whose declaration was refused, so that later lines say nothing wrong of it. */
    private stillNamed;
    private variable;
    private declared;
    /** `[...this.scores].sort(...)`, `this.scores.toSorted(...)`: a new list, put in order. Null for one that sorts a list where it's kept. */
    private sortOfCopy;
    /**
     * What a variable names (Classes.named), where that is written by its place: with PURR_SAY_COPIES a second name shares the
     * object as it is, and only one that a line looks up (`this.bag.indexOf(slot)`) needs to know where it is.
     */
    private named;
    /** Whether `name` itself is assigned: `x = [1];`, not `x.push(1);`. */
    private replaced;
    /** Whether code asks if the variable `name` has a value, which TypeScript may be sure of and wrong: `const slot = this.slots[i]; if (slot)`. */
    private asksOf;
    /** Whether `node` is given to what may have nothing, and has that too then: `return slot;` of a method that gives `Slot | undefined`. */
    private isForNone;
    /** Whether a variable is ever changed after it's declared: assigned, or a list/map/set of it changed in place. */
    private assigned;
    private forLoop;
    /** snap() is the match's word for its entity this tick, in a method another calls too; an input's code isn't the match's. */
    private snapHere;
    /** What `const own = [];` holds, by what is put in it: `own.push(this.name)`, `own[0] = 1`. */
    private putIn;
    private changes;
    private step;
    /** for (const runner of Runner.findAll()): a query of the class's entities, in the match's order. */
    private forOf;
    /** How many `list` has as the loop `node` begins, where its body may make a list longer and a `forEach` goes no further: null where nothing does. */
    private noFurther;
    /** Whether `e` is where a list is kept, and no list that is made there: `this.rows[0]!.items`, `this.byId.get(id)!`. */
    private keeps;
    /**
     * What a loop goes over. JavaScript's goes on over the one it began with where the place it's from is given another
     * (`this.items = this.items.filter(...)`), and Purr's over what the place has, so that loop has a copy of its own.
     */
    private iterated;
    /** ...of a copy of what `of` has, `[...this.hand]`, which is written as `this.hand` where the loop leaves that as it is. */
    private iteratedCopy;
    private heldOver;
    /** A loop that changes its elements, as it's written with PURR_SAY_COPIES: by number, each a name for the list's own. */
    private forOfNamed;
    /** Whether a turn of the loop `node` over what is picked of a list changes what a later one reads: `for (const p of [...this.ps]) { sum += p.x; this.ps[1]!.x = 50; }`. */
    private turnsStale;
    /**
     * `for (const brain of this.brains) brain.tick();`: the list's own objects, each changed where it is in the list, or read
     * there once something else changed it. Of `this.brains.filter(...)` too, which goes over the places of the ones it picks.
     */
    private forOfPlace;
    /**
     * `for (const p of [this.a, ...this.ps]) p.hp = 3;`, over the objects of a list written there, where its lines change them or what a
     * later turn reads. The loop has its lines once for each thing in the list, and there the variable is a name for where that is kept.
     */
    private forOfListed;
    /** Forgets what was worked out of `node`'s lines, which are lowered again. */
    private afresh;
    /** The variable with the places in `list`, which is what `over` has, of those that `picked` picks: written on the lines before the loop over them. */
    private placesPicked;
    /** Recognizes `map`, `map.entries()`, `map.keys()`, `map.values()`, `set`, `set.keys()`, `set.values()`. */
    private iteratedContainer;
    /** Lowers `for ... of` over a Map or Set in insertion order. */
    private forOfContainer;
    /** Whether a loop over a Map changes the object that `name` is a name for, which PURR_SAY_COPIES writes as one. */
    private changesValue;
    private nameValue;
    /**
     * A loop's value that is the Map's own, where the loop changes it, or something else does before it's last read. Null where the loop has a copy.
     * `over`: the loop, where it goes over a copy of the pairs, `[...this.byId]`, each of which is then still to be there by the time of its turn. `by`: the key's name.
     */
    private mapValueOf;
    private findAllOf;
    private findAllEntityOf;
    /**
     * `View(() => ...)`: an event the match sends at this line, carrying what the lambda reads of the match, which the
     * page's copy of the lambda hears.
     */
    private view;
    private expressionStatement;
    /** `e`, a part of the line `node` that runs by itself, as a line in a block. */
    private lineOfOwn;
    private readonly ownLines;
    /** `e`, one of the lines that the line `node` is: what it wrote is its own. */
    private partOfLine;
    /** `this.target?.hurt(this.next());`, whose next runs only where there is a target: the line is an if's. Whether it is one. */
    private guardedLine;
    private readonly guarding;
    /** A line that is a call. */
    private callStatement;
    /** `await Match.wait(s)`, `await Match.nextTick()`, or `await this.asyncHelper(...)` as a statement. */
    private awaitStatement;
    /** Recognizes `this.asyncHelper(...)`, `super.asyncHelper(...)`, or `Class.asyncStatic(...)` under `await`. */
    private tryAwaitHelper;
    /** Whether `call` may put another where `on` is, or where what has it is. */
    private movedBy;
    /** Works out on a line before the calls that find the place `left`, which is looked at and then written: `this.bags[this.next()]!.n ??= 7`. */
    private placeOnce;
    /** `left = right` in a block, which runs where `left ||= right` sets it: all that `right` does is on lines there. */
    private setWithin;
    private assignment;
    /** Refuses a change of a method's parameter, which is the caller's value: Purr's are read-only, so one is made to a copy. */
    private ownParameter;
    /** The lines that change what is at `target`, each written of the place: another entity's in an Edit of its component, a Map's value where it has one. */
    private changeAt;
    /**
     * `this.nearest().hp = this.roll()`, `this.at(1).items[this.next()] = 2`: whose place it is comes first in TypeScript,
     * then each index, then the value. Another entity's is changed once its value is known, so those are kept before it.
     */
    private placeFirst;
    /** Whether what `part` gives may be another once `later` is worked out. */
    private mayMove;
    /** Whether `by` gives a variable that `part` reads another value: `marks[at] = at++`. */
    private setsVariableOf;
    /** Whether what `place` has may be another once `by` is worked out. */
    private changedBy;
    /** Works `part` out on a line before the one it's in. */
    private keptFirst;
    /** What `left op= right` changes a number by, refused where the place can't have what JavaScript gives: `this.hp *= 1.5` of an i32. */
    private changeBy;
    /** What a change of what is at `node` changes: the value there, of a place that may have none. */
    private target;
    /** The value in a place that may have none, which is changed where there is one: `slot!.count = 2`. */
    private within;
    /** The lines to write for a `set` or an `add` on what another gave, `node` one of them: `m.set(1, a); m.set(2, b);` for `m.set(1, a).set(2, b)`. */
    private chainOf;
    /** What an assignment changes: a local, a field of this entity or of the statics, or another entity's. */
    private place;
    /** `cell.x`, `this.cells[i].x`, `mesh.from.seed` as what an assignment changes: a field of the struct `object` is. */
    private structTarget;
    /** Refuses a change of a struct's field, or a plain class's method that changes it, where `object` is a copy the match made. */
    private ownObject;
    /** ...of a list, a Map or a Set in another: `copy[0]!.push(1)` of `const copy = [...this.rows]`. */
    private inOwn;
    /** ...where what `object` is in is a parameter's, or a list whose objects another has too. `name`: what of it is changed, where the line says. */
    private ownRoot;
    /** The variable that what `e` is in is: `low` of `low[0]!.at`. Null for what a field has. */
    private rootLocal;
    private readonly places;
    /**
     * Where the match keeps the object that `e` gives (Classes.heldAt), which stays that one: what finds it is worked out on
     * a line before, where it could be another later (`this.cells[this.at]`, `this.bag.find(...)`).
     */
    private keepPlace;
    /** `this.bag.find(...)` or `this.byId.get(id)` as the place it finds. */
    private foundPlace;
    /** The place of what `[...this.ps].sort(...)[0]` picks (pickedBy): which one of the list's it is is worked out on a line before. */
    private pickedPlace;
    /** The variable with which one of `list`, which is what `on` has, `by` picks (listPicked), worked out on the lines before. Under 0 where it picks none. */
    private placeBy;
    /** Which one of `list`, which `e` gives one of, that is: `e` is given to a variable that keeps the place of what it has (NamedPlace.gets). Under 0 where it gives none. */
    private placeOf;
    /** `at`, or -1 where `list` has none there. */
    private inListAt;
    /** The key `key` of a Map, of the type `type`, worked out on a line before where it may be another later. */
    private keptKey;
    /** `this.byId.get(id)`: what a Map has. */
    private isGotten;
    /** Works out on a line before what `e` finds its place by, where it may be another later: its indexes and keys, the entity it's of. */
    private holdStill;
    /** Whether what `e` gives is the same for as long as this method can name it: a constant, `this`, a const. */
    private stays;
    /** Whether `e` is the same number, text or truth whatever runs before it's read: `2`, a parameter, a const. */
    private keepsValue;
    /** A line before the statement being written. */
    private ahead;
    /** The list or the Map that what `e` is is in, itself or in one of its elements. */
    private elementOf;
    /** Whether a change of what `place` is of is written as a change of the caller's own: only where the Purr says each copy (PURR_SAY_COPIES). */
    private givesBack;
    /**
     * `const slot = this.bag.find(...)`, which names an object that a place keeps (Names). False where the match's variable is
     * a copy, which is written as any other.
     */
    private nameObject;
    /** `let best = this.ps[0]!;`, which names one of a list's objects and then another (NamedPlace.gets), by a variable with the place of the one it has. */
    private nameGiven;
    /** Whether the list `name`, one of what `from` has, has whole numbers alone, and gets no other. */
    private staysWhole;
    /** The variables whose object a statement takes out of the place they name (`taken` of Names). */
    private readonly takings;
    /** The line that says where the loop over a copy of a list goes on, after one that takes the one it's at out of that. */
    private readonly stepsBack;
    private takenBy;
    /** Gives the variable `name` its object on the line before one that takes that out of the place it named until then. */
    private takeOut;
    /** Where in their lists the objects are that a line looks up by a variable (Names.sought), by the variable. */
    private readonly indexes;
    /** Keeps where in its list the object is that `name` names, for the lines that look it up: `this.bag.indexOf(slot)`. True where that is what a `find` gives. */
    private lookedUp;
    /** `p !== best` of two of one list's objects (Names.same), by where each is there. Null for any other two. */
    private samePlace;
    /** What a variable that names an object is refused with where its place may have another before it's last used. */
    private movedOn;
    /** Refuses `this.bag.pop()` where a variable has a copy of what it gives, and reads that once it was changed (Havings.changedSince). */
    private notHadStill;
    private ownReceiver;
    private requireTransform;
    private parentArgument;
    /** Whether TypeScript has `node` be null or undefined here: `this.target`, and not `this.target!` or one it narrowed */
    private absentToo;
    private hierarchyRead;
    private checkLocalWrites;
    private rotationChain;
    private otherPose;
    /**
     * The function that reads or sets the place of an entity of any class (`owner: Simulated`) in a game with physics:
     * its Body's where it has one, as a typed reference's is, else its Transform's.
     */
    private anyPose;
    /** The function that gives the angle of a 2D body turned as a quaternion says: C#'s UnityAngle2D. */
    private bodyAngle;
    /** The place or the turn of an object, some of whose class have a body, to set. */
    private eitherPose;
    /** ...to read. */
    private eitherPoseRead;
    /** Pose target (`this.position` / `this.rotation`) on the current entity: Body when 3D physics-backed, else Transform. */
    private selfPoseTarget;
    /** Pose read (`this.position` / `this.rotation`) on the current entity: Body when physics-backed, else Transform. */
    private selfPoseRead;
    /** Checks whether `expr` evaluates to a `defined` entity handle without throwing on non-defined targets. */
    private tryDefinedExpr;
    /** Why a field a step leaves can't be set. */
    private leftByStep;
    /** The entity of the collider a parameter asks for by its name: kept by this entity's component, or handed to a function. */
    private partOf;
    /** `lid.size = ...`, `crate.lid.size = ...`: a field of a second collider of a kind, on its own entity. */
    private partTarget;
    /** Whether TypeScript has `node` as a wheel. */
    private isWheel;
    /** A wheel's Wheel, to read. */
    private wheelRead;
    private wheelMember;
    /** The type of a wheel's member: a curve's and a spring's is a struct of the match's, by TypeScript's own type of it. */
    private wheelType;
    /** `wheel.rpm`, `car.frontLeft.steerAngle`: read of the wheel, as the last step and the code before left it. */
    private wheelProperty;
    /**
     * `wheel.motorTorque = 300`, `wheel.steerAngle += turn`, `wheel.sidewaysFriction.stiffness = 2`: set in an Edit of the
     * wheel, held to what Unity holds it to. False for what is no wheel's.
     */
    private wheelAssignment;
    /** `wheel.groundHit()`, `wheel.worldPose()`, and what changes the wheel, which is a statement of its own. */
    private wheelMethod;
    /** The Body a wheel holds up: this entity's own, the one it was reached through, or the one it's a part of. */
    private wheelBody;
    /** This entity's Body, to read. */
    private ownBody;
    /** Whether TypeScript has `node` as an agent, an obstacle or a link, and which. */
    private navOf;
    private navMember;
    private navReadOnly;
    /** What asks or changes the agent, the obstacle or the link of the entity `code` names, in a function of its own. */
    private navFunction;
    /** `agent.speed`, `dog.agent.remainingDistance`: read of this entity's own, which the method has in hand (`Local`), or another's. */
    private navProperty;
    /** Whether every value `given` can have is known here and in `member`'s range. One that's known and isn't is refused, and so is a size of nothing. */
    private navKnown;
    /** Whether a size is known to be none: a number that isn't above 0, or a Vec3 that's 0 some way. */
    private isNothing;
    /** What sets a member that's a field, at `place`: kept in its range where it isn't `known` to be. */
    private navField;
    /** `agent.speed = 5`, `dog.agent.destination = home`, `door.obstacle.enabled = false`, `link.activated = open`. False for what is of none of them. */
    private navAssignment;
    /** `agent.setDestination(goal)`, `dog.agent.warp(home)`. */
    private navMethod;
    /**
     * A new obstacle, `Navigation.Obstacle { ... }`: what its options say, and `over` them what a spawn's do. Its size is said one
     * way, and one that says no shape is round where that is by a radius, and else a box.
     */
    private obstacleMade;
    /** The member that a new obstacle or link is given by the option `name`. */
    private navOption;
    /** What a new link is like, `Navigation.LinkInfo { ... }`. `later`: it's one of defineEntity's, whose ends the game's code may set after it's spawned. */
    private linkMade;
    /** Notes the settings that are only a hole's, of an obstacle that nothing says cuts one: they do nothing unless the game turns `carving` on somewhere. */
    private carvingAsked;
    /** The settings `given` writes out, as `Navigation.setObstacle` and `Navigation.setLinks` take them: there, in a const at the top of a file, or in a `new PurrNavMeshObstacle`. Null for any other. */
    private settingsOf;
    private settingsRead;
    /** A link's settings the code keeps, `this.jump`: each of them, over what's said before. */
    private settingsWhole;
    /** Whether `node` makes an obstacle or a link, whose settings are a value: `new PurrNavMeshObstacle({ ... })`. */
    private isNewSettings;
    /** Which of them `node` makes: `new PurrNavMeshLink({ ... })`. */
    private newNav;
    private settingsUnread;
    /** The settings of an obstacle, a link or a list of links that a variable with no type starts from, where what's done with `name` asks for them. */
    private settingsNamed;
    /** A new wheel, `Box3D.Wheel { ... }`: what defineEntity says of it, then what spawn does, a curve's or a spring's field by field. */
    private wheelComponent;
    /** `sidewaysFriction: { stiffness: 1.5 }`: the fields it gives, over those given before. */
    private wheelValue;
    /** A field of an entity of `cls`, and the class that declares it: its component holds it. */
    private instanceField;
    /**
     * What an `if`, a loop, a `?:` or a `!` asks of a value, as TypeScript does: a reference is true where it names an
     * object, a whole number where it isn't 0, text where it has some. `a && b` of those is asked here alone: as a value
     * it is one of the two, not whether they are true.
     */
    private condition;
    /** Whether a value is what JavaScript takes for true (`names`), or that it isn't. */
    private truth;
    /** Whether `node` names a method its object has, `if (state.exit) state.exit();`: one always has its class's. Null where it names none. */
    private hasMethod;
    /** Whether a value that may be missing is (`none`), or isn't. */
    private isNone;
    /**
     * What `node` before a dot, a bracket or a call is, its code tight enough for one: `(near ? a : b).hp`. The
     * parentheses TypeScript has there were for its own reading, and are put again where Purr's needs them.
     */
    private receiver;
    /** `target?.armed` where a value is taken: a bool that is false where there is no target, a reference that names none. Any other keeps that there is none only in a variable (`named`). */
    private settled;
    /** What a chain that may find nothing is refused with, where the match needs what it gives. */
    private mayBeUndefined;
    /** ...what `node` is, where it's a list, a Map or a Set: `this.rows.get(1)!` is one that is there. */
    private beforeDot;
    private expression;
    private expressionOf;
    /** What a place that may have no value is read as: its value where TypeScript knows there is one, else one that may be missing. */
    private read;
    /**
     * `node` where whether it has a value is asked (`this.best === undefined`, `this.best ?? 0`, `if (this.best)`): as one
     * that may have none, whatever TypeScript has it be. It takes `this.best = 3; this.reset(); this.best` for a 3 still.
     */
    private asItIs;
    private ask;
    /** `value` for a place that may have none. */
    private orNothing;
    /** Whether `node` can be worked out twice: it has no call in it but a Map's `get` and `has`, and Math's own. */
    private steadily;
    /** A value that may be missing, with what asks whether it is, as a chain's has. */
    private asked;
    /** What TypeScript has `node`, a name or a call, be where it has no value, whatever it knows of it here. */
    private declaredNone;
    /** Refuses `one === null` of what is undefined where it has no value, and the other way round: never true in TypeScript. */
    private asksRight;
    /** Whether TypeScript says `node` is an array: a list, where the match has one. */
    private isList;
    /** What to write where a loop over `list` can't take each item apart as `pattern` does. */
    private notApart;
    /** Whether `node` is `[4, 6, 9] as const`, or a variable made with one. */
    private isWrittenList;
    /** ...a text. */
    private isText;
    /** Whether TypeScript says `node` is a Map (or ReadonlyMap). */
    private isMap;
    /** Whether TypeScript says `node` is a Set (or ReadonlySet). */
    private isSet;
    private textLiteral;
    /** What a template and String(x) show of `node`. */
    private textShown;
    /** `node` beside a + or a += that joins text: an item that isn't there is undefined there too. */
    private joinedOn;
    /** `this.best ?? "none"`, `armed ? this.hp : "-"` as text shows it: each side by itself, where the two are of no one type. null for any other. */
    private eitherText;
    /** `node`'s value as text shows it (in a template, joined by +, String(x)): text, a number or a boolean. */
    private asText;
    /** The text of a value that may be missing, and is worked out once: `none` where it is. */
    private textOr;
    /** ...one that is there. */
    private textOfValue;
    /** `[1, 2]`, `[]` where the list's type is known, `[...items]`, a copy of a list, and `[...items, 3]`. */
    private listLiteral;
    /** Refuses `this.hand.concat(this.draw())` where draw() changes the hand: TypeScript reads it after, and `[...this.hand, this.draw()]` before. */
    private readsAfter;
    /** Refuses `[this.a, this.ps[this.hurt()]!]` where hurt() changes this.a: the match's list has a copy from before it, and TypeScript's the one that changed. */
    private itemsStay;
    /** `[...items, 3]`: a new list of all of them, in the order they're written, which `[...items]` alone gives the type of. `isRead`: only its line has it (readBy). */
    private listJoined;
    /** What reads a list where it's written: `[1, 2].includes(x)`, `[a, b][i]`, `for (const x of [a, b])`. Null for one put in a place. */
    private readBy;
    /**
     * A list that no place says the type of: one read where it's written, by `by`, and one a variable is made with (null).
     * Its items say it, unless `[1, 2] as i32[]` did (`of`). Whole numbers beside no fraction are i32s where one is looked for, and take any i32's place as they are.
     */
    private listRead;
    /** `items[i]`: a list's element, the element type's zero past its end. */
    private element;
    /**
     * Whether `this.rows[i]![--i]!` in the middle of a line goes to a function, which has the list found before the index is worked
     * out: where the index only counts, so that the list has the same items after it.
     */
    private inOrder;
    /** `text[i]`: the character at a place in it, and "" past its end, where TypeScript has nothing. */
    private letter;
    /** What `[...set]`, `[...map.keys()]` and `[...map.values()]` go over, as a list, in the order that TypeScript has it. Null where `e` is none of those. */
    private listedFrom;
    /** A text as the list of its characters, as a loop and `[...text]` go over it. */
    private eachOf;
    /** What `list.slice(...)` and `list.join(...)` are given goes ahead of the list, which TypeScript looks into once that is worked out. */
    private listLast;
    /** The list `from`, found on a line before where that may change what its method is given: `this.bags[this.next()]!.items.slice(this.n)`. */
    private foundFirst;
    /** Whether `part` reads something that working `by` out changes. */
    private readsChanged;
    /** `names.join(", ")`: the text of each item, with what is given between them. */
    private joinedText;
    /** Whether `e`, a number of the type `type` or a list of those, is whole in all a constant has there: `STATS[this.kind].hp`, `MAP[y]`. */
    private isWholeConstant;
    /** `STATS[this.kind]`, `DAMAGE[this.kind].rat`: what a constant object has by a key that is worked out. Null for anything else. */
    private row;
    /** `Object.keys(STATS)` of a constant object: its names, in the order that JavaScript has them. */
    private namesOf;
    /** What to write for the `at` that isn't read as an index (forms.ts). */
    private notAt;
    /** A place in a list or text: an i32 (a number may be a fraction, which names no place). */
    private index;
    /** `text.method(...)`: what Purr's text has of TypeScript's string's. */
    private textMethod;
    /** A list's methods that read it: `items.includes(x)`, `indexOf(x)`, `slice()`. Changing it is a statement. */
    private listMethod;
    /**
     * `items.filter(x => x > 0)` and the others that take a function, which is written there: Purr's list has them as
     * blocks, each the loop a person would write, so nothing is called for an item.
     */
    private listFunction;
    /**
     * The function a list's method is given, `(x, i) => ...`, as Purr's names and block: `(x, i) { return ...; }`. `gives`
     * writes what it returns. `before`: what goes ahead of the names (reduce's start). `list`: the one that an item is in by its place, which the block is given.
     */
    private listBlock;
    /** Names `name` what `list` has at a place that Purr's block is given, and gives the name of that. */
    private itemAt;
    /** The lists and Maps whose own struct `node` gives: `this.cells` of `this.cells.find(...)`, both sides' of a `??`. */
    private ownersOf;
    /** The lists whose structs a list has, itself the first: `this.cells` of `this.cells.filter(...)` and of a const of that. */
    private listsOf;
    private readonly giving;
    /** ...of what the game's own method gives: `this.cells` of `this.low()`, which returns `this.cells.filter(...)`. */
    private listsGiven;
    /** What a place is by, whatever it's of: `this.cells`' field, a variable. */
    private placeName;
    /**
     * `const cell = this.cells.find(...)!; this.cells[0]!.hp -= 1; this.sum += cell.hp;`: TypeScript's `cell` may be the one
     * that changed, and the match's is a copy from before. Refuses a copy read once what it's of may have changed.
     */
    private unchangedFrom;
    /**
     * ...of what each turn over a copy has, which a turn before it may have changed: `for (const p of [...this.ps])`, `[this.a, this.b].map(p => ...)`.
     * `turn`: what each runs, with `name` for what it's of.
     */
    private unchangedTurns;
    /** ...of `const row = high ? this.top : this.low`, a copy of the one it picks, and refuses a change of that, which TypeScript makes in the one it's of. */
    private unchangedPick;
    /** What `[this.top, this.low][i]` is one of, or any other way to take one out of a list written there. `whole`: what that list itself has. Null for any other `node`. */
    private listedIn;
    /** The places whose list, Map or Set `node` may give, where it picks one: both sides' of a `? :` or a `??`, and what a method of the game's gives back. */
    private picksOf;
    /** What `place`, which `method` gives back, is to the `call` of it: nothing of the caller's where it's in a variable of the method's own, and what it was given for a parameter. */
    private pickedFrom;
    /** The list whose structs `node`'s list has too, in TypeScript: `[...cells]`, `[...cells, more]` and `cells.filter(...)` of `cells`. */
    private sharedFrom;
    /** Whether `e` copies what a method of the game gives, `[...this.make(3)]`, which is nobody else's unless that gives a list's own. */
    private isNewCopy;
    /** The line that puts the list `list`, of `of`, in the order the call `node` gives. `places`: the list that `list` has the places in, of what the order is asked of. */
    private sortLine;
    /** A statement that changes a list where it is: push, pop, splice, sort, `length = 0`. */
    private listChange;
    /** `this.hand.push(...this.deck.splice(0, 4))`: a `splice` in the middle of a line, which gives what it takes out. */
    private cutOut;
    /** A Map's methods read in expression position: `has(k)`, `get(k)`, and `delete(k)` on a plain map. */
    private mapMethod;
    /** A Set's methods read in expression position: `has(k)`, and `delete(k)` on a plain set. */
    private setMethod;
    /** A statement that changes a Map in place: `set(k, v)`, `delete(k)`, `clear()`. */
    private mapChange;
    /** A statement that changes a Set in place: `add(k)`, `delete(k)`, `clear()`. */
    private setChange;
    /**
     * A list, Map or Set put whole in a place (a variable, a field, a return): TypeScript would share it, where the
     * match puts a copy, so it's a new container or a copy written as one (`[...items]`, `new Map(m)`, `new Set(s)`).
     */
    private notShared;
    /** Whether `node` goes in a place that Sharing looks at (notHalved): a variable, an assignment's, a `push`'s, a `set`'s, itself or in a new list or struct. */
    private goesInPlace;
    /** What holds the value `node` gives (mapValue): "Map" or "list". */
    private ownerOf;
    /** Whether `node` is a Map's `get(key)` or a list's `find(...)`: in TypeScript the value it holds, not a copy of it. */
    private mapValue;
    /** Whether what `node` gives may be a Map's own value: its `get(key)`, or one side of a `?:` or a `??` that is. */
    private holdsMapValue;
    /** A value put in a list (push, splice, a literal's item): a struct is new there, or a copy written as one. */
    private stored;
    /** Refuses a new list or struct of `type` with objects in it that another place has too, once anything changes one (Sharing). */
    private notHalved;
    /** ...given as the parameter `at` of what `e`'s call may run, `bodies`. */
    private notHalvedGiven;
    /**
     * The argument `e` for the parameter `at` of what a call may run, `bodies`: where one keeps an object of a plain class
     * (`changeState(next)`), it is given up here, as it would be the same one in two places.
     */
    private handed;
    /** Refuses `go(this.items)` where what `go` runs changes this.items and then reads what it was given: a copy, which has them as they were. */
    private unchangedIn;
    /**
     * Refuses `add(this.bag[0]!, this.spend())` where what comes after `e` in the call changes what `e` is of: the match's
     * copy is from before that, and TypeScript's `add` has the one that changed.
     */
    private unchangedByLater;
    /**
     * Refuses `this.bag[0]!.count = this.spend()`, and `this.bag[0]!.hit(this.spend())`, where what is worked out after the
     * object `on` may have another there, or none: TypeScript changes the one that was there before. `isSet`: an assignment, which
     * reads its place first by itself.
     */
    private staysDuring;
    /** `this.bag[i]!.items.push(i++)`: which one it is is read before what comes `after` it is worked out. Whether that took a line. */
    private heldBefore;
    /** Whether a `?.` before the end of `e` may leave out what comes after it: `this.near?.rows[this.next()]`. */
    private mayNotRun;
    /** Whether an index in the place `e` that runs something may be left out by a `?.` before it. */
    private leavesOut;
    /** What `object` is found by that may be another once what comes `after` it is worked out: `i` of `this.rows[i]![--i]`. */
    private movedIn;
    /** What `given` is, or is of: a field or a variable, and how deep in it a change is one of `given` (changesIn). */
    private placesOf;
    /** The places that have `node` itself: a field, a variable, and what that names, `this.items` of `const items = this.items;`. */
    private wholesOf;
    /** The lists and Maps that an object, or the objects of a list, are in: `this.cells` of `this.cells[0]`, and of a const made of what it holds. */
    private holdersOf;
    /** What changes the variable `kept` once the call that `e` is an argument of has begun, where that isn't awaited. */
    private changedAfter;
    /**
     * `{ x: 1, y: 2 }` where a struct is expected: Purr's struct literal, every field given. `{ ...cell }` is a copy
     * of one, as `[...items]` is of a list.
     */
    private structLiteral;
    /** Puts every field that `...slot` has of `struct`'s in `given`, over what is there. */
    private spreadInto;
    /** What `...slot` spreads, which each of its fields is read from: in a variable where it's a call's, or what comes after it may change it. `given`: what is before it, and `typeOf` what each of those is. */
    private spreadOnce;
    /** What `...slot` gives that has it before the line it's in: in a variable of the match's, or of the developer's. */
    private readonly spreadFirst;
    /** Whether `e` is a const, or a parameter, that has an object of its own in the match, which nothing changes. */
    private isOwn;
    private cantSpread;
    /** `{ r: 1, g: 0, b: 0, a: 1 }` where a shared library has a value the page has no class for, or `{ ...stats.tint }`. */
    private objectValue;
    private number;
    private identifier;
    /**
     * What a constant from outside the classes gives, or a part of one: `TAU`, `CONFIG.ship.size`, `STEPS`. Null for anything else, and where
     * the place is worked out as the match runs (`STEPS[i]`), which is then a place of what `STEPS` gives.
     */
    private constant;
    private property;
    /**
     * `if (other?.isDown())`: where `other` names nothing it is TypeScript's undefined, which no condition takes for true,
     * is equal to nothing but another, and has no place in a field. So it goes with what asks whether there is one.
     */
    private chained;
    /** What `node`, a chain, hands on after a `?.`, and whether that does something. */
    private handsOn;
    /** `value`, of a chain, as one that is only worked out where `tests` hold, and is none elsewhere. */
    private guarded;
    /** What the `?.`s of the chain `node` ends ask, the first of them first, and what is before one and can't be asked twice (`once`). */
    private guards;
    /** Whether more of the chain `node` is in follows it: `other?.next` of `other?.next.hp`. */
    private goesOn;
    /** What is said beside the chain `node` is in, `other?.hp === best` or `other?.hp ?? best`: `best`. Null for one that isn't beside anything. */
    private besideChain;
    /** Whether what `node`, of a chain, is read of is looked at before anything asks whether there is one: it's no mistake then, and purrc is told so (Maybe). */
    private asksLate;
    /**
     * `this.nearest()?.hp ?? 0`, `this.nearest()?.hp === 3`: whether there is one is asked beside what it has, so what has
     * a call in it is worked out once, on a line before. A condition alone needs none (truth), but where what it hands on
     * is to run only where there is one. `const hp = this.nearest()?.hp`, which hands on that there's none, does.
     */
    private askOnce;
    /** Whether all that is asked of `node` is whether it's true. */
    private isCondition;
    /** Whether the chain `node` is read of a constant as one, with what its `?.`s ask: `PAIRS[this.kind]?.orc`. */
    private isConstants;
    /** Works out on a line before each part of the chain `node` ends that a `?.` asks of, and that has a call in it. */
    private onceEach;
    /** `value`, what `e` is, worked out on a line before. */
    private keptOnce;
    /** Whether the reference `entity`, of `cls`, names one. */
    private there;
    /**
     * `target !== null` (`names`) or `=== null`: whether the reference names an object that is in the match. One that was
     * destroyed is null, as in every engine, so the World is asked. What the tick itself gave is there or is none, as
     * nothing is destroyed before the tick ends, and is asked with no lookup.
     */
    private namesOne;
    /** Whether the simulation gave `node` this tick: a parent, what a ray, a query or an event met, or a const of one, which no wait came after. */
    private givenNow;
    /** What is wrong with `name` in simulated code where it's this machine's by its type. */
    private pagesOwn;
    private readableField;
    /** The class whose statics `node` reaches: `Runner`, or `this` in a static method. */
    private staticsAt;
    /** The class `node` names. `calls`: the static method called on it, by which a plain class is known for one of the match's. */
    private classAt;
    /**
     * A call, or a `new`, with what the engine's own members are given worked out as TypeScript does: once, and in the order it's written.
     * The Purr one becomes may have it twice (`animator.play(name, layer)`), or in another order (`Physics3D.sweep(body, by,
     * { from })`), so where a call in it changes something, all up to that is worked out on lines before.
     */
    private inTurn;
    /** What a call of the engine's is given, in the order it's written: what it's called on, where that is a value, each argument, and each of an object's and a list's own. */
    private partsOf;
    /** Whether something in `node` that is still to be worked out changes anything but its own variables: a method of the game's that only reads doesn't. */
    private changesMatch;
    private entityAt;
    private call;
    /** A call of a function outside the classes, `clamp(3)` or `Utils.clamp(3)`. Null for any other, and for a static method of a plain class that the match has. */
    private outerCall;
    /** `tiles.isSolid(col, row)`, `level.tiles.setSolid(col, row, false)`: a cell of a TilemapCollider's, on its own entity (DUG_TILES). */
    private tilesCall;
    /** A cell's column or row: the one a fraction is in, as the page has it. */
    private cellOf;
    /** A function of the project's own: `function clamp(...) {}` or `const clamp = (...) => ...`, here or imported. */
    private isPageFunction;
    /** Whether the match may run a plain class's `method`: said where it is declared, or called. */
    private plainReady;
    /** Whether a value of a family is one of a class (`names`), or null. */
    private isThere;
    /** Whether a value of a family is of one of `kinds`. */
    private isKind;
    /** Whether `node` may be worked out twice: a variable, a field or an element, with no call in it but one done on a line before. */
    private placed;
    /**
     * What the `?.`s of the chain `node` ends ask of a family's values (`this.state?.exit(this)`): that each is one, the
     * first of them first. A line's (`alone`) whose last is of a function that asks itself (Picked) needs no other for it.
     */
    private askedOf;
    /** What the chain `node` ends may not find: "WolfState", `this.target`. */
    private familyIn;
    private leftOutAbove;
    /** `s.area`, a getter in some of the classes under `struct` and the field `field` in others: read as either where both have one type. */
    private eitherOf;
    /** Refuses a method of a family's whose own differs from what it stands in for, `declared`, in what it takes or gives. */
    private sameShape;
    /**
     * `this.brain.go(next)`: a method of a plain class's object, as a function handed the object, which it changes where
     * it is. A list's or a Map's own is taken out for the call and put back, as purr changes no whole element in place.
     * Where the classes under a base class have each their own, it is the function that picks one by the value's (Picked).
     */
    private plainCall;
    /** Whether `node` is worked out first in its statement and always: what it does can be done on lines before that. */
    private first;
    /**
     * `camera.pointerRay()`, `camera.screenToWorld(point, depth)` and `ray.pointAtHeight(y)`: worked out in Sample from
     * the camera the page wrote this frame (PurrPageCamera) and the player's pointer.
     */
    private cameraMethod;
    /**
     * `PlayerCamera.of(player)`: the camera every input carries, read from the player's input in
     * the world, so only where the match has it: a system's or a handler's own body, as purrc asks.
     */
    private playerCameraOf;
    /** Whose a name that simulated code can't use is, as a refusal says it. */
    private declaredWhere;
    /** `target.giveOwnership(player)` -> `target.Add(Owner { player = p })`; `target.removeOwnership()` -> `target.Remove(Owner)`. */
    private ownershipCall;
    /** The event class `node` names, or undefined. */
    private eventAt;
    /** `Match.send(Hit, { ... })` to the whole match (target null), `target.send(Hit, { ... })` to an entity. */
    private sendEvent;
    private args;
    private math;
    /** `THREE.MathUtils.clamp(x, 0, 1)`, by Three.js's own formula. */
    private threeMath;
    /** `Math.max(a, b, c)` and `Math.max(0, ...this.scores)`. */
    private most;
    /** The list that `...items` spreads. */
    private spreadList;
    private numeric;
    private quatStatic;
    private typed;
    private vectorMethod;
    /** `new Machine(3)`: its fields as they start, handed to its constructor where it has one. */
    private constructPlain;
    /** What `new Machine(3)` or `super(3)` hands the constructor of `by`, its defaults too. */
    private makerArgs;
    /** `super(speed);` in a constructor of a family's class: the one above it, then this class's own starts and the fields its parameters are. */
    private superConstruct;
    /**
     * What a simulated class's constructor runs at `super(...)`, or alone where none is written: the constructor above it, the
     * class's own starts and the fields its parameters are, in the order JavaScript does it.
     */
    private begin;
    /** What `new Enemy(3)` or `super(3)` hands the constructor `maker`. */
    private makerGiven;
    /** `shots = this.barrels * 2;`: the line of the constructor that gives the field its start, which sees none of its parameters. */
    private startField;
    /** `constructor(private speed: f32)`: the fields its parameters are. */
    private keepGiven;
    /** `new Set(items)`: each of them once. */
    private setOf;
    private construct;
    /** `new Enemy(3)`: an entity of the class, which its constructor runs on where it has one. Of a class that one defineEntity has, the whole of that. */
    private make;
    /** The entity that `new` and `spawn` of `cls` make, where one defineEntity has the class: refused where more have. */
    private wholeOf;
    /**
     * `new Bullet(at, 300)` of the class that `ent` has: a spawn of it, whose other classes' constructors have their defaults
     * and run first. Bullet's own is handed the values, and nothing that the spawn gives is set again after it.
     */
    private makeWhole;
    /** What a constructor that is handed nothing runs with, each its own default: refused where one has none, by what `made` it. `with`: whose `new` would do. */
    private madeAlone;
    /** Refuses making one of `cls` where this code can't, or where the class can't be made. */
    private canSpawn;
    /** The components an entity of `cls` spawns with, its own first: each with its fields as `set` has them, and none yet in those that its constructor starts. */
    private componentsMade;
    /**
     * The function that runs the constructors of `parts` on an entity just spawned, and then sets the fields a spawn gives,
     * which TypeScript has only once there is an object. Its place, which the spawn gives it from the start, is set again
     * where they may have moved it. Handed what `params` are, the values, and the entity last, which it gives back: as an
     * object of `gives`, where it's the `new` or the `spawn` of that class.
     */
    private makingFunction;
    /**
     * A spawn that runs the constructors of `parts`, whose parameters it can't give: `Enemy.spawn({ hp: 5, position: at })`.
     * `spawned`: the entity with its place, `component` and its fields that `pose` gives, and what goes on it after: `whole`,
     * where it's the spawn of a class that one has.
     */
    private spawnMade;
    private spawnPose;
    private parentSpawn;
    private spawn;
    /** The field `name` that a spawn of `cls` gives. */
    private spawnField;
    /** A field that a spawn sets once the constructor has run, by the name its function has it. */
    private spawnValue;
    /** A worker, or what one calls, spawning an entity: the match's alone to do. */
    private workerSpawn;
    /**
     * `Crate.spawn({ position: ..., crate: { hp: 50 } })` -> `Spawn(...)` (wrapped in `purrAttachParts_Crate` if compound).
     * `of`: it's `CrateState.spawn({ position: ..., hp: 50 })`, or the `new` of that class, which one defineEntity has.
     */
    private spawnEntity;
    /** The component that keeps a part, spawned with it as `made` says: the part's name is put in `names`, for purrAttachParts_. */
    private keptPart;
    /** The function that spawns a kind of collider as a part, and hands it back twice: to the component that keeps it, and by `out`. */
    private partMaker;
    /** ...and the one that spawns a TilemapCollider whose tiles code changes, with its cells as defineEntity has them (DUG_TILES). */
    private dugMaker;
    /** Renders a physics option value (used in `defineEntity`, `spawn`, and query shape literals). */
    private renderPhysicsOption;
    /** ...as the field of a physics component keeps it. */
    private renderPhysicsField;
    private renderPhysicsComponent;
    /** What a TilemapCollider's options say, each a constant: its grid, and its `extraFields`, a collider's in Purr. */
    private tilemapGrid;
    /**
     * Evaluates a compile-time constant TilemapCollider into `Box { ... }` and `Chain { ... }` Purr strings. Boxes side by
     * side have seams that what slides over them catches on, so a level's surface is its outline, in chains, which have
     * none; its boxes are inside of that, where the tiles are solid still. A chain is no trigger and doesn't meet another,
     * so the tiles of a trigger, and of a body that isn't static or kinematic, are boxes alone, whole.
     */
    private tilemapShapes;
    private unwrapConst;
    private constNumber;
    private constVec2;
    private constVec3;
    private constBoolArray;
    /** Resolves an `EntityTarget` expression (`this`, `crate`, `body`, `floor`, `e.other`) to a Purr `Entity` expression. */
    private entityTargetCode;
    /** Resolves `options.ignore` to a Purr `Body` value (`body`, `purrWorld.Get<${PACKAGE}Body>(...)`, or `default`). */
    private ignoreBodyCode;
    /** Parses a shape expression (`new Physics3D.SphereCollider({ radius: 2 })` or a collider component parameter). */
    private physicsShapeArg;
    private parseOptionsMap;
    /** Of every category unless it says: QueryFilter's own default is layer 1's, which misses a body whose mask leaves that out. */
    private queryFilterCode;
    private queryRewind;
    /** `Physics3D.raycast / raycastAll / cast / castAll / sweep / sweepAll / overlap / inside` & `Physics2D.*` equivalents. */
    private physicsQuery;
    /** `Physics3D.distanceJoint(a, b, opts?)` -> `Spawn(${PACKAGE}Joint { a = ..., b = ..., ... }, DistanceJoint { ... })`. */
    private physicsJoint;
    /** Compiles the extra compound / tilemap `Part` spawns for a `defineEntity`, used by `Writer.attachPartsFunction`. */
    compileEntityParts(ent: SimEntity): {
        params: string[];
        lines: string[];
    };
    /**
     * A call of a function: a method on this entity (the body the class the code is compiled for runs), through
     * `super`, or a static one. Handed what it reaches, as this code names it.
     */
    private helperCall;
    /** `super.tick()`: the body above, compiled for the class this code runs for (`Unit_tick_Harvester_base`). */
    private superCall;
    private meshColliderCall;
    private chunksCall;
    private audienceStaticCall;
    private audienceMethod;
    private visibilityCall;
    /** `Navigation.setGround(this, mesh)`, `Navigation.setObstacle(this, { radius: 1 })`, `Navigation.setLinks(this, links)`, and what's asked of the ground every object was given: findPath, nearest and raycast. */
    private groundCall;
    /** The class or the defined entity `node` is, where a 2D body has its place; null for any other. */
    private flatEntity;
    private navMeshMethod;
    /** The name an argument is of: a literal, or PurrAnimator.stringToHash's of one, also kept in a const. Null where only the game knows. */
    private animName;
    /** Has purr check a name against the controllers of the entities this class is on. */
    private animUses;
    private animParamCode;
    private animStateCode;
    private animatorMethod;
    private animStateMethod;
    private animTransitionMethod;
    private entityExpr;
    private geoMeshMethod;
    private geoBoundsMethod;
    /** A behavior tree's run or reset on this entity. */
    private behaviorTreeCall;
    /** `Guard.tree.reset(other)`: that entity's place in the tree, through the World. */
    private resetOther;
    /**
     * Where this entity keeps its place in a tree: a field of the component of the class that declares it, so it takes
     * `this`, in that class's own methods. `another`: what to do about another entity's.
     */
    private formPlace;
    /** A call of its Run for the class this code runs for, and that each step it runs is written. */
    private formRun;
    /**
     * A call of a `@viewCall` method in simulated code: the send of its event, which carries the call's values (a
     * default where the call leaves one out) to the page's method, on `self`'s object.
     */
    private viewCallSend;
    /** A method the match's code may call: one with no mark. */
    private unmarked;
    /**
     * A method called on another entity of `cls` (target.damage(2)): purrc hands it that entity's components, in an Edit
     * of those it changes (`F(2) at target`). Where classes under `cls` run another body for it, the call is of the
     * function that picks one by the entity's class (`Unit_takeDamage_any`).
     */
    private otherCall;
    /**
     * Whether what a method is called on has to be worked out before what it's handed, as JavaScript does and Purr's `F(2) at
     * target` doesn't: `this.pick().hurt(this.hp)`, whose pick may change this.hp.
     */
    private runsLate;
    /** The function that calls `called`, a method of `cls`, on the entity it's handed first. */
    private calledOn;
    /**
     * `x instanceof Harvester`: whether the World's entity has Harvester's component (a class under the reference's),
     * or isn't null (a class at or above it).
     */
    private instanceOf;
    private binary;
    /** `given ?? node.right`, `given` being what the first of `node`'s two is. */
    private otherwise;
    /** `this.name || "none"`, `this.target && this.target.hp`: the one of the two that JavaScript's truth of the first picks, as it is. */
    private eitherIn;
    /** What `node` is where JavaScript takes it for true, and none elsewhere: what `||` gives before it looks at its other side. */
    private truthy;
    /** The function that gives a number, a text, a boolean or an enum's value on where JavaScript takes it for true (`purrSome`), or for false. */
    private truthOf;
    /** One of two values, by `is`: `near ? 3 : this.hp`. */
    private oneOf;
    /** Whether `node` names a const of a chain that may have found nothing, `const armed = target?.armed`. */
    private ofChain;
    /** Whether `node` always has a value, here and in TypeScript: `??` never gives its other side, and it is never undefined. */
    private always;
    /** `is`, the answer to what is asked of `node`, once what `node` calls has run: `this.bump() !== undefined` is true, and bumps. */
    private known;
    /** What is wrong with asking whether `node` is `asked` where the match can't answer as TypeScript does, and what to write instead. */
    private neverNone;
    /** ...with `node ?? other` and `node ??= other`. */
    private neverOther;
    /** ...in the words of its declaration where that is what's wrong, or with `else_`. */
    private refuseUnset;
    /** What is wrong with asking whether `node` has a value where it's declared as one that has, and nothing gives it one: `hp!: i32`. */
    private unsetSaid;
    /** ...where a line gives it what may be missing, and its type doesn't say so: `const name: string = this.names[i]!`. */
    private unsaid;
    /** `left op right` of two values: arithmetic, a comparison, text joined. */
    private pair;
    /** `value`, a fraction that `|`, `>>` or `~` takes: whole, and round to the other end past 32 bits, as in JavaScript. */
    private cut;
    /** `left op right` of two numbers worked in `as`. */
    private beside;
    /** A value that is there, refused where it may not be. */
    private present;
    /** Whether TypeScript has `node` be undefined here, which the match keeps no value for. */
    private maybeUndefined;
    /** What to write where a value has to be asked first and working it out twice would do it twice. */
    private inConstFirst;
    /**
     * `target?.hp === 3`: undefined where there is no target, which is equal to nothing but another such. What's beside it
     * with a call in it runs whether there is a target or not, so the asking comes after it.
     */
    private chainsEqual;
    /**
     * `this.items[this.next()] === 3`, `this.other?.hp === this.next?.bump()`: one that may be missing, where either side has a
     * call in it. Each side is worked out once and in its turn, and a function of the match's compares what they gave. Null
     * where chainsEqual does.
     */
    private equalOnce;
    /** The code of an `of` that may be missing, as an `as` that may be: an enum's number, a whole number as an f32. */
    private numberOf;
    /** `target?.next === undefined`, `target?.next == null` (`either`): of a chain, with nothing on its other side. */
    private chainIsNone;
    private prefix;
    /** `items[i++]`, `--this.lives`: Purr's own, which reads and writes in its turn, left to right as in TypeScript. */
    private stepped;
    /** `if ((this.best = this.next()) > 0)`, `this.vx = this.vy = 0`: the place first, then the value, which is what it gives. */
    private assignedIn;
    /** `const n = (this.n ||= this.next())`: what is there, or what is put there where that is asked for, which alone works it out. */
    private settledIn;
    /** What gives `value` and has `place` have it by then. */
    private setIn;
    /** The place that `node`, a part of a line, writes. What more than that an assignment's own line does is left to one. */
    private writtenIn;
    /** The type two numbers are worked in: i32 when both are (or an i32 with an integer literal), f32 otherwise. */
    private arith;
    private common;
    /** What one of two references is, `near ? near : this`: the class above the other's, or any entity where one is untyped. */
    private eitherEntity;
    /** One of two references as `type`. A system's own `this` is any entity in Purr, as one just made is, so its class is said: `Entity<Hero>(this)`. */
    private arm;
    /** A value that may be missing used as a value: what to write instead. */
    private mayBeMissing;
    /** A value where a number of `type` is: an i32 in an f32's place as it is (Purr widens it). */
    private operand;
    /** A value given to a place of `type` (a variable, a field, a parameter): said where it can't be. `least`: how tight the place needs it. */
    private coerce;
    /** Says what stops `value`, an object of a class, from being read as what the interface `type` asks for (given-as.ts). */
    private givenAs;
    /** The `to` in `value`, a `from` with every field that one has (`interface Gun extends Item`): null where it hasn't. */
    private cutTo;
    private self;
    /** This entity as one of `owner`'s: an Entity<Unit> said so from this code's own. */
    private entityAs;
    /** That the code reaches this entity's component of `cls`, as it does: purrSelf for its own class. */
    private need;
    private componentName;
    /** A reference of `from` where one of `to` is: `Entity<Harvester>(target)`, which checks nothing. */
    private cast;
    /** The class TypeScript knows a reference of `of` is where it's read: a class under it after instanceof. */
    private narrowed;
    /** The Simulated class TypeScript narrowed an untyped `Entity` (`e.other`, `hit.entity`) to after `instanceof`. */
    private narrowedAny;
    /** Whether `node` names a simulated class with a static `name`. */
    private staticAt;
    private find;
    private checkName;
    private twice;
    private declare;
    private refuse;
    /** Whether the expression `node` is in uses a variable whose own value was refused: that was said, and this follows from it. */
    private ofUnknown;
}
/** Whether an object may be written without the field `node`: `aim?: Vec3`. */
export declare function maySkip(node: ts.Node): boolean;
/** A number as Purr's float literal: the same 32-bit value, with a point so it's never an int. */
export declare function floatText(value: number): string;
/** The text a string literal or a template with no `${}` holds, or null for anything else. */
export declare function textOf(node: ts.Expression): string | null;
/** Text as Purr's literal: its escapes are \", \\, \n, \r and \t; other control characters it can't write. */
export declare function purrText(text: string): string | null;
/** A type's zero as Purr writes it, for an element of a list written out. */
export declare function zeroOf(type: PType): string;
/** ...as a value that is there, where a place may have none and `default` would say that: null where Purr has no such words. */
export declare function typedZero(type: PType): string | null;
/** Functions the lowering's code calls where TypeScript's meaning takes more than one of Purr's: written once. */
export declare const SUPPORT: Readonly<Record<string, readonly string[]>>;
export declare function intText(h: number): string;
/** What a message writes after `new`: a class of a family, as its root may be an interface or abstract. */
export declare function madeOf(struct: SimStruct): string;
/** The class whose constructor runs for one of `plain`: its own, or the nearest above it with one. */
export declare function maker(plain: SimPlain | null): SimPlain | null;
//# sourceMappingURL=code.d.ts.map