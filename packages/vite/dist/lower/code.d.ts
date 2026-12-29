import ts from "@typescript/typescript6";
import { type Classes } from "./classes.js";
import { type Problem, type PType, type Shown, type SimClass, type SimEntity, type SimMethod, type SimPlain, type SimStruct } from "./model.js";
import { Out } from "./out.js";
import { type Helpers } from "./helpers.js";
import { type Sharing } from "./sharing.js";
import type { Dispatch, Picked, Tree, Variant } from "./tree.js";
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
/** What every method's code is lowered with: the program's classes, and what the writer keeps across methods. */
export interface Context {
    readonly checker: ts.TypeChecker;
    readonly classes: Classes;
    readonly tree: Tree;
    readonly helpers: Helpers;
    readonly sharing: Sharing;
    /** Each `View(...)` call of a class's, numbered in the order they're written. */
    readonly shownIndex: ReadonlyMap<ts.CallExpression, number>;
    /** The functions of SUPPORT the game's code calls, which the writer adds once. */
    readonly support: Set<string>;
    /** Generated per-type support helpers written once after SUPPORT. */
    readonly customSupport: Map<string, readonly string[]>;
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
    /** The variables and the fields (`this.puck`) that name what this code has just spawned, until it waits. */
    private pendingSpawns;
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
    /** The `@worker` this code is, or is called by: it has only what it is passed, and nothing of the match. */
    private readonly worker;
    /** The plain class whose method this is: `this` is the value it's called on, `purrMe`. */
    private readonly plain;
    /** The statement being lowered and its indent: what an expression needs done before it goes there. */
    private line;
    /** The parameters it gives away (Helpers.keeps) and changes before, whose own copy it has: each one's name in Purr. */
    private readonly taken;
    /** The calls that were done before their statement, and what each gave: an expression may be asked twice. */
    private readonly done;
    constructor(ctx: Context, method: SimMethod, out: Out, problems: Problem[], as?: Compile);
    /** A parameter's name in Purr (a Purr keyword gets a _). */
    purrName(name: string): string;
    /** The body's statements, each a line or more of `out`. False once something in it was refused. */
    body(indent: number): boolean;
    private statement;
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
    /** A switch of an i32 or an enum, its cases constants, none falling into the next. */
    private switchStatement;
    private branch;
    private scoped;
    /** Code that may not have run: what it spawned or waited for says nothing of the lines after it. */
    private apart;
    /** What a variable or a field of this entity names from now on: `value`, which may be just spawned. */
    private nowNames;
    /** `this.puck`, as pendingSpawns has it. */
    private ownFieldKey;
    /** With what `place` names, where that is just spawned. */
    private named;
    /** What runs an entity's own code before its @on(Events.EarlySpawned) has: refused of one this code has just spawned. */
    private tooEarly;
    private variable;
    /** Whether a variable is ever changed after it's declared: assigned, or a list/map/set of it changed in place. */
    private assigned;
    private forLoop;
    /** snap() is the match's word for its entity this tick, in a method another calls too; an input's code isn't the match's. */
    private snapHere;
    /** Every write to a variable keeps it whole: ++, --, or =, +=, -=, *= of a whole value (wholeText). */
    private writesWhole;
    /** An expression that is a whole number by what it says: a whole literal, Math.floor/trunc/round/ceil, a length, a
     *  whole local (or `self`, the variable being asked about), and +, -, *, % or ?: of those. */
    private wholeText;
    private changes;
    private step;
    /** for (const runner of Runner.findAll()): a query of the class's entities, in the match's order. */
    private forOf;
    /**
     * What a loop goes over. JavaScript's goes on over the one it began with where the place it's from is given another
     * (`this.items = this.items.filter(...)`), and Purr's over what the place has, so that loop has a copy of its own.
     */
    private iterated;
    /**
     * `for (const brain of this.brains) brain.tick();`: the list's own objects of a plain class, each changed where it is
     * in the list. False where the list isn't of those.
     */
    private forOfPlain;
    /** Recognizes `map`, `map.entries()`, `map.keys()`, `map.values()`, `set`, `set.keys()`, `set.values()`. */
    private iteratedContainer;
    /** Lowers `for ... of` over a Map or Set in insertion order. */
    private forOfContainer;
    private findAllOf;
    private findAllEntityOf;
    /**
     * `View(() => ...)`: an event the match sends at this line, carrying what the lambda reads of the match, which the
     * page's copy of the lambda hears.
     */
    private view;
    private expressionStatement;
    /** Whether a call only works something out, and a line that is one does nothing: Math's, and those of a value's methods that don't change it. */
    private onlyGives;
    /** A line that is a call. */
    private callStatement;
    /** `await Match.wait(s)`, `await Match.nextTick()`, or `await this.asyncHelper(...)` as a statement. */
    private awaitStatement;
    /** Recognizes `this.asyncHelper(...)`, `super.asyncHelper(...)`, or `Class.asyncStatic(...)` under `await`. */
    private tryAwaitHelper;
    private assignment;
    /** What `left op= right` changes a number by, refused where the place can't have what JavaScript gives: `this.hp *= 1.5` of an i32. */
    private changeBy;
    /** What an assignment changes: a local, a field of this entity or of the statics, or another entity's. */
    private target;
    /** `cell.x`, `this.cells[i].x`, `mesh.from.seed` as what an assignment changes: a field of the struct `object` is. */
    private structTarget;
    /** Refuses a change of a struct's field, or a plain class's method that changes it, where `object` is a copy the match made. */
    private ownObject;
    /**
     * What purr refuses in a list's element (`items[i]`), which it changes one plain field at a time: its text and
     * containers, set or changed where they are.
     */
    private elementWhole;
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
    /**
     * `this.position` / `this.rotation` of an object with a 2D body, which has no Transform, where its Body alone can say
     * it. `of`: the class of another object it was asked of.
     */
    private body2dPose;
    /** The place of an object of `of`, some of which have a body, to set. */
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
    /** Whether TypeScript has `node` as an agent. */
    private isAgent;
    private agentMember;
    /** What asks or changes the agent of the entity `code` names, in a function of its own. */
    private agentFunction;
    /** `agent.speed`, `dog.agent.remainingDistance`: read of this entity's own, which the method has in hand (`Local`), or another's. */
    private agentProperty;
    /** `agent.speed = 5`, `dog.agent.destination = home`, `agent.areaMask |= 1 << 3`. False for what is no agent's. */
    private agentAssignment;
    /** `agent.setDestination(goal)`, `dog.agent.warp(home)`. */
    private agentMethod;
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
    /**
     * What `node` before a dot, a bracket or a call is, its code tight enough for one: `(near ? a : b).hp`. The
     * parentheses TypeScript has there were for its own reading, and are put again where Purr's needs them.
     */
    private receiver;
    /** `target?.armed` where a value is taken: a bool that is false where there is no target, a reference that names none. Of any other, the match has no undefined to keep. */
    private settled;
    /** What a chain that may find nothing is refused with, where the match needs what it gives. */
    private mayBeUndefined;
    private expression;
    private expressionOf;
    /** Whether TypeScript says `node` is an array: a list, where the match has one. */
    private isList;
    /** Whether TypeScript says `node` is a Map (or ReadonlyMap). */
    private isMap;
    /** Whether TypeScript says `node` is a Set (or ReadonlySet). */
    private isSet;
    private textLiteral;
    /** `node`'s value as text shows it (in a template, joined by +, String(x)): text, a number or a boolean. */
    private asText;
    /** `[1, 2]`, `[]` where the list's type is known, `[...items]`, a copy of a list, and `[...items, 3]`. */
    private listLiteral;
    /** `[...items, 3]`: a new list of all of them, in the order they're written, which `[...items]` alone gives the type of. */
    private listJoined;
    /** What reads a list where it's written: `[1, 2].includes(x)`, `[a, b][i]`, `for (const x of [a, b])`. Null for one put in a place. */
    private readBy;
    /**
     * A list read where it's written, by `by`. No place says its type, so its items do, unless `[1, 2] as i32[]` said it
     * (`of`). Whole numbers beside no fraction are i32s where one is looked for, and take any i32's place as they are.
     */
    private listRead;
    /** `items[i]`: a list's element, the element type's zero past its end. */
    private element;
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
     * writes what it returns. `before`: what goes ahead of the names (reduce's start).
     */
    private listBlock;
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
    /** The list whose structs `node`'s list has too, in TypeScript: `[...cells]`, `[...cells, more]` and `cells.filter(...)` of `cells`. */
    private sharedFrom;
    /** A statement that changes a list where it is: push, pop, splice, sort, `length = 0`. */
    private listChange;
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
    /** The lists and Maps that an object, or the objects of a list, are in: `this.cells` of `this.cells[0]`, and of a const made of what it holds. */
    private holdersOf;
    /** What changes the variable `kept` once the call that `e` is an argument of has begun, where that isn't awaited. */
    private changedAfter;
    /**
     * `{ x: 1, y: 2 }` where a struct is expected: Purr's struct literal, every field given. `{ ...cell }` is a copy
     * of one, as `[...items]` is of a list.
     */
    private structLiteral;
    /** `{ r: 1, g: 0, b: 0, a: 1 }` where a shared library has a value the page has no class for, or `{ ...stats.tint }`. */
    private objectValue;
    private number;
    private identifier;
    private property;
    /**
     * `if (other?.isDown())`: where `other` names nothing it is TypeScript's undefined, which no condition takes for true,
     * is equal to nothing but another, and has no place in a field. So it goes with what asks whether there is one.
     */
    private chained;
    /** Whether more of the chain `node` is in follows it: `other?.next` of `other?.next.hp`. */
    private goesOn;
    /** What is said beside the chain `node` is in, `other?.hp === best` or `other?.hp ?? best`: `best`. Null for one that isn't beside anything. */
    private besideChain;
    /** Whether what `node`, of a chain, is read of is looked at before anything asks whether there is one: it's no mistake then, and purrc is told so (Maybe). */
    private asksLate;
    /**
     * `this.nearest()?.hp ?? 0`, `this.nearest()?.hp === 3`: whether there is one is asked beside what it has, so what has
     * a call in it is worked out once, on a line before. A condition alone needs none (truth).
     */
    private askOnce;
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
    private readableField;
    /** The class whose statics `node` reaches: `Runner`, or `this` in a static method. */
    private staticsAt;
    /** The class `node` names. `calls`: the static method called on it, by which a plain class is known for one of the match's. */
    private classAt;
    private entityAt;
    private call;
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
    /** `constructor(private speed: f32)`: the fields its parameters are. */
    private keepGiven;
    private construct;
    private spawnPose;
    private parentSpawn;
    private spawn;
    /** `Crate.spawn({ position: ..., crate: { hp: 50 } })` -> `Spawn(...)` (wrapped in `purrAttachParts_Crate` if compound). */
    /** A worker, or what one calls, spawning an entity: the match's alone to do. */
    private workerSpawn;
    private spawnEntity;
    /** The component that keeps a part, spawned with it as `made` says: the part's name is put in `names`, for purrAttachParts_. */
    private keptPart;
    /** The function that spawns a kind of collider as a part, and hands it back twice: to the component that keeps it, and by `out`. */
    private partMaker;
    /** Renders a physics option value (used in `defineEntity`, `spawn`, and query shape literals). */
    private renderPhysicsOption;
    /** ...as the field of a physics component keeps it. */
    private renderPhysicsField;
    private renderPhysicsComponent;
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
    /** `Navigation.setGround(this, mesh)`, and what's asked of the ground every object was given: findPath, nearest and raycast. */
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
     * `x instanceof Harvester`: whether the World's entity has Harvester's component (a class under the reference's),
     * or isn't null (a class at or above it).
     */
    private instanceOf;
    private binary;
    /** Whether `node` names a const of a chain that may have found nothing, `const armed = target?.armed`. */
    private ofChain;
    /** `left op right` of two values: arithmetic, a comparison, text joined. */
    private pair;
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
    /** `target?.next === undefined`, `target?.next == null` (`either`): of a chain, with nothing on its other side. */
    private chainIsNone;
    private prefix;
    /** The type two numbers are worked in: i32 when both are (or an i32 with an integer literal), f32 otherwise. */
    private arith;
    private common;
    /** What one of two references is, `near ? near : this`: the class above the other's, or any entity where one is untyped. */
    private eitherEntity;
    /** One of two references as `type`. A system's own `this` is any entity in Purr, so its class is said: `Entity<Hero>(this)`. */
    private arm;
    /** A value that may be missing used as a value: what to write instead. */
    private mayBeMissing;
    /** A value where a number of `type` is: an i32 in an f32's place as it is (Purr widens it). */
    private operand;
    /** A value given to a place of `type` (a variable, a field, a parameter): said where it can't be. `least`: how tight the place needs it. */
    private coerce;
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
    private declare;
    private refuse;
    /** Whether the expression `node` is in uses a variable whose own value was refused: that was said, and this follows from it. */
    private ofUnknown;
}
/** A number as Purr's float literal: the same 32-bit value, with a point so it's never an int. */
export declare function floatText(value: number): string;
/** The text a string literal or a template with no `${}` holds, or null for anything else. */
export declare function textOf(node: ts.Expression): string | null;
/** Text as Purr's literal: its escapes are \", \\, \n, \r and \t; other control characters it can't write. */
export declare function purrText(text: string): string | null;
/** A type's zero as Purr writes it, for an element of a list written out. */
export declare function zeroOf(type: PType): string;
/** Functions the lowering's code calls where TypeScript's meaning takes more than one of Purr's: written once. */
export declare const SUPPORT: Readonly<Record<string, readonly string[]>>;
export declare function intText(h: number): string;
/** What a message writes after `new`: a class of a family, as its root may be an interface or abstract. */
export declare function madeOf(struct: SimStruct): string;
/** The class whose constructor runs for one of `plain`: its own, or the nearest above it with one. */
export declare function maker(plain: SimPlain | null): SimPlain | null;
//# sourceMappingURL=code.d.ts.map