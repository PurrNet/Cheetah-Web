import type { Shared } from "../shared.js";
import ts from "@typescript/typescript6";
import { type AnimatorUse, type SimAnimatorController } from "./animator.js";
import { Families, type Declared, type Runs } from "./families.js";
import { Nones } from "./nones.js";
import { Outside } from "./outside.js";
import { FunctionNames, type PType, type Problem, type NavKind, type NavSlot, type SimClass, type SimEntity, type SimPlain, type SimStruct, type SimField, type SimMethod } from "./model.js";
import { type PhysicsDim } from "./physics.js";
import { PageTypes } from "./page-types.js";
import { type PhysicsSlot } from "./wheels.js";
import { GrowingMap, GrowingSet } from "./growing.js";
/** Where @purrnet/cheetah's own declarations are: what a name of the game's code is checked against. */
export declare const OWN_FILE: RegExp;
/** What a variable names (Classes.named). `each`: one of those in `of`, which a loop goes over, or a copy of that: `for (const slot of [...this.bag])`. */
export interface NamedPlace {
    readonly of: ts.Expression;
    readonly each: boolean;
    readonly copied?: boolean;
    /** All that the variable is ever given, each one of one list's objects or nothing: `let best = null; for (const p of this.ps) if (...) best = p;`. `of` is then whichever it has. */
    readonly gets?: readonly ts.Expression[];
}
/** The name @purrnet/cheetah exports `symbol` as, or undefined for a symbol of anything else. */
export declare function ownName(checker: ts.TypeChecker, symbol: ts.Symbol | undefined): string | undefined;
/** Whether holdsSimulated may find something in a file of this text. */
export declare function mayHoldSimulated(text: string): boolean;
/**
 * A file the lowering reads: one SIMULATED_TEXT finds, or one whose top-level class extends a simulated class of
 * another file (`class Coin extends Pickup`), or that marks something by another name (`import { simulate as tick }`),
 * which names none of those words.
 */
export declare function holdsSimulated(checker: ts.TypeChecker, file: ts.SourceFile): boolean;
export declare const EVENTS: readonly ["Started", "EarlySpawned", "Spawned", "Destroyed", "PlayerJoined", "PlayerLeft"];
export declare class Classes {
    private readonly checker;
    private readonly files;
    readonly shared: Shared;
    private readonly sources;
    readonly defines: boolean;
    readonly options: ts.CompilerOptions;
    readonly all: SimClass[];
    /** Only enums referenced by the match, including imports from files with no simulated class. */
    readonly enums: GrowingSet<ts.EnumDeclaration>;
    /** The structs the match's code names, by their declarations, in the order they were first named. */
    readonly structs: GrowingMap<ts.ClassDeclaration | ts.TypeAliasDeclaration | ts.InterfaceDeclaration, SimStruct>;
    /** How many structs are being read (one names another), and those asked whether they hold themselves. */
    private structsOpen;
    private readonly structsAsked;
    readonly byNode: Map<ts.ClassDeclaration, SimClass>;
    /** The plain classes under a base class or an interface, and what a call of their methods runs. */
    readonly families: Families;
    readonly pageTypes: PageTypes;
    readonly entities: SimEntity[];
    readonly byEntityNode: Map<ts.VariableDeclaration, SimEntity>;
    readonly animatorControllers: SimAnimatorController[];
    readonly byAnimatorControllerNode: Map<ts.VariableDeclaration, SimAnimatorController>;
    /** Each controller an entity of the match plays, by its Purr name: the classes on those entities. */
    private readonly animatorPlayers;
    /** The names the match's code uses of an animator, each once where it's written. */
    readonly animatorUses: Map<string, AnimatorUse>;
    readonly problems: Problem[];
    /** Which physics package the game uses (3 = Box3D, 2 = Box2D), or null when none. */
    physics: PhysicsDim | null;
    /** First AST node that referenced Physics3D / Physics2D, used as origin for `using Box3D;` / `using Box2D;`. */
    physicsOrigin: ts.Node | null;
    parenting: boolean;
    /** The game names a Body's `layer`, `mask` or `group` anywhere, so every body says what its are (CollisionFilter). */
    usesLayers: boolean;
    /** ...and one is set as the game runs or by a spawn, which every collider of the body then follows (FiltersAsBody). */
    setsLayers: boolean;
    /** A Body's member that is BodySettings' is named (`body.force`, `body.lockRotationX`), so every 3D body has them. */
    usesBodySettings: boolean;
    usesAnimator: boolean;
    /** Which of PurrNavMeshAgent, PurrNavMeshObstacle and PurrNavMeshLink the game has anywhere. */
    readonly usesNav: Set<NavKind>;
    /** Where the first of them is. */
    navOrigin: ts.Node | null;
    /** Whether the game's code sets an obstacle's `carving`, and each setting of one that has a hole, of one that's told of none, by what it does. */
    setsCarving: boolean;
    readonly carvingAsks: Map<ts.Node, string>;
    /** Whether the game's code gives an object its ground (`Navigation.setGround`), and each line that asks for the match's, by what it does. */
    laysGround: boolean;
    readonly groundAsks: Map<ts.Node, string>;
    /** Whether code gives anything an obstacle, and where it takes one away. */
    givesObstacles: boolean;
    readonly removesObstacles: ts.Node[];
    /** ...and any links, and where it only takes them away. */
    givesLinks: boolean;
    readonly removesLinks: ts.Node[];
    /** The members of a link that code sets anywhere, and what's wrong with one that's made unless code sets one of `unless`. */
    readonly setsLink: Set<string>;
    readonly linkAsks: Map<ts.Node, {
        readonly why: string;
        readonly unless: readonly string[];
    }>;
    private readonly pendingBehaviorTrees;
    /** The static marked @matchResult, whose class declares it, and whether the lowered code sets it. */
    matchResult: SimField | null;
    private matchResultOf;
    matchResultSet: boolean;
    /** The methods marked @after or @before, said once every class is read. */
    private readonly orders;
    /** Each override of a @simulate or @on method, and what it replaces: an unmarked one runs where that does. */
    private readonly replaces;
    readonly localCommands: Map<ts.MethodDeclaration, {
        name: string;
        args: {
            name: string;
            type: string;
            values?: Record<string, number | string>;
        }[];
        isStatic: boolean;
    }>;
    private scanLocalCommands;
    /** The class each class under another extends, by its declaration, until every class is found. */
    private readonly above;
    /** What each method is as a function of Purr's. */
    readonly functions: FunctionNames;
    /** What a reference whose type doesn't say is where it names nothing. */
    readonly nones: Nones;
    /** The constants outside the classes. */
    readonly outside: Outside;
    private readonly anys;
    /** `files`: those with simulated code. `sources`: every file of the project's own, which may name a collider. */
    constructor(checker: ts.TypeChecker, files: readonly ts.SourceFile[], shared: Shared, sources?: readonly ts.SourceFile[], defines?: boolean, options?: ts.CompilerOptions);
    private useNav;
    /** Records that the game uses Physics3D or Physics2D; refuses mixing both in one game. */
    usePhysics(dim: PhysicsDim, at: ts.Node): void;
    enumOf(symbol: ts.Symbol | undefined): PType | undefined;
    /** The declaration of a type that may be a struct: an alias, an interface or a plain class of the game's own, or one of @purrnet/cheetah's that is (ownStruct). */
    private structNode;
    /** The declaration of an alias, an interface or a class that is no simulated one, the game's or a library's. */
    private typeNode;
    /** As structNode, for the game's own only: asking about one of @purrnet/cheetah's gives the game no struct of it. */
    private gamesNode;
    /** One of @purrnet/cheetah's values that is a struct of the match's (a TrackedTransform, a wheel's curve, spring or pose), by its declaration. */
    private ownStruct;
    /** What the match keeps one of `type`'s values as, of a type that says which there are: `"idle" | "run"`, `-1 | 0 | 1 | null`. Undefined for any other. */
    private pickedOf;
    /** The enum that an input could have for the texts it can't: `enum Action { Jump, Duck }`. */
    private enumFor;
    /** The aliases that are being followed, and what each that was is. */
    private readonly followed;
    /**
     * What another name for a type is: `type Kind = "idle" | "run"`, `type Seed = i32`, `type Team = Runner[]`. Undefined for one of an
     * object's fields or of several objects, which structOf has.
     */
    private aliased;
    /**
     * The struct a type's name declares: `type Cell = { x: i32; y: i32 }`, or an interface of
     * that shape. undefined for a name that is no such type; null after saying, at `at`, why a type of the game's
     * that isn't an object's can't be one.
     */
    private structOf;
    /** Why the field `field` of the struct `name` can't be of `type`, or null where it can. */
    private structCantHold;
    /**
     * The struct a plain class declares: `class Machine { state = State.Idle; go(next: State): void { ... } }`, whose
     * fields the match keeps and whose methods are functions of one. A class of a family (Families) is one struct with
     * the others: which class it is, and every class's fields. What the match can't have of one is said in it, with
     * where simulated code named it, since a class of the page's may be the one that is out of place.
     */
    private plainOf;
    /** Reads one plain class's fields and constructor, or an interface's members, into its struct. */
    private readPlain;
    /** The type of a parameter: as it's written, or its default's. null after saying which the match can't hold. */
    private typeOfParam;
    /**
     * A parameter that a call may leave out, `by?: i32`, `by: i32 = 1`, and any other as it is. null after saying what
     * can't be told apart: null from a value left out, where one is the default and the other is null.
     */
    private mayLeaveOut;
    /** Whether an entity has a part of `other` beside one of `cls` (defineEntity). */
    private besideOn;
    private readonly outsiders;
    /** The function outside the classes `node` as a static method of its file, of the constant object or of the class it's in. */
    outsideMethod(node: ts.FunctionDeclaration | ts.MethodDeclaration): SimMethod | undefined;
    /** The files of the functions outside the classes that the match has. */
    outsideFiles(): readonly ts.SourceFile[];
    private readonly plainRead;
    /** A plain class with its methods, and those above it with theirs. Read as the code first asks: one that only the page calls may take or give anything. */
    plainMethods(plain: SimPlain): SimClass;
    /** What the plain class or the family's interface `node` declares is, once the match's code has it. */
    plainAtNode(node: ts.Node): SimPlain | undefined;
    /** The class of a family `x instanceof Hunt` names, and the kinds that are of it. */
    familyOf(name: ts.Node): {
        readonly plain: SimPlain;
        readonly kinds: readonly number[];
    } | undefined;
    /** The plain class a value's name is, for its static methods: one the match's code has, or that gives one of itself (`Machine.idle()`). */
    plainAt(symbol: ts.Symbol | undefined, method: string): SimClass | undefined;
    /** The plain class `new Machine(...)` makes one of, or undefined for what is no plain class of the game's. */
    plainMade(node: ts.NewExpression): SimPlain | undefined;
    private readonly plainAsked;
    /** Whether the match can have the class `node` as a plain one: its own already, or one with nothing to refuse. Says nothing. */
    canBePlain(node: ts.Node): node is Declared;
    /** What `ask` gives, with what it declared for the match and said forgotten, but where it `keeps`. */
    tried<T>(ask: () => T, keeps?: (got: T) => boolean): T;
    /** Whether `node` is a place that keeps a value: a variable, a field, an element. */
    isPlace(node: ts.Expression): boolean;
    /** The method of a plain class's a name after a dot is: of one the match's code has. An abstract one's or an interface's too. */
    plainMethod(name: ts.Node): SimMethod | undefined;
    /** The method a declaration in a plain class is. */
    plainMethodOf(node: ts.Node, within?: ts.Node): SimMethod | undefined;
    /** What a name after a dot runs of a plain class's the match's code has. */
    plainRuns(name: ts.Node): Runs | undefined;
    /** Whether a call of the plain class's method `name` changes the object it's called on: any body it may run. */
    plainCallChanges(name: ts.Node): boolean;
    /**
     * What `n` changes, as TypeScript has it: the place an assignment or `++` writes, the container a method of its own
     * changes, or the object of a plain class one of its methods does.
     */
    changed(n: ts.Node, methods: (name: string) => boolean, plainly?: (method: ts.Node) => boolean): ts.Expression | null;
    /** Whether TypeScript has `node` as a vector or a rotation, whose methods all give another: a Vec3's add() isn't a Set's. */
    private isVector;
    private readonly names;
    /**
     * What a variable names that is in another place too, and no new one: `this.bag[0]` of `const slot = this.bag[0]!`, the list
     * of `for (const slot of this.bag)`. Null for one with a value of its own, and for what is no variable.
     */
    named(e: ts.Node): NamedPlace | null;
    private namedBy;
    /** ...which it is, of `e` that is known to (getsOf). */
    pickAt(e: ts.Expression): ts.Expression;
    /** The place of the object that `e` picks of a list's own: `[...this.ps].sort(...)[0]!`. Null for any other. */
    private placePicked;
    /** Whether TypeScript says `e` is a Map (or ReadonlyMap). */
    isMap(e: ts.Expression): boolean;
    private holdsList;
    /** What the `let` that `made` is names where each that it's given is one of the same list's objects, or nothing. */
    private getsOf;
    /** The lists that the variable `name` has one of when it's given `e`: none for `null`, and for what it has itself. Null where it may have another. */
    private listsFor;
    /** Whether `e` is one list wherever a method says it: `this.ps`, and `bag.slots` of a const. */
    private isOneList;
    /** The list that `[...this.bag]` copies or `this.bag.filter(...)` picks from, where a place keeps it. */
    private copiedList;
    /** The place that keeps the object `e` gives: a variable, a field, an element, a list's `find(...)` or a Map's `get(...)`. Null for a new object, and one of several places'. */
    heldAt(e: ts.Expression): ts.Expression | null;
    /** Whether the field `name` of `cls` is there and refused, which is said where it's declared and at none of its uses. */
    refusedField(cls: SimClass, name: string): boolean;
    /** Whether a value of `type` is an object that TypeScript puts in two places as one: a struct, a plain class's, a list, a Map, a Set. */
    isKept(type: ts.Type): boolean;
    /** Whether `e`, in a plain class's method, is the object it's called on or something in it. */
    ownPlace(e: ts.Expression): boolean;
    /** Whether an object of the struct `whole` is one of `part`, or has one in it. */
    holds(whole: SimStruct, part: SimStruct, seen?: Set<SimStruct>): boolean;
    private readonly plainChanging;
    /** Whether a plain class's method changes the object it's called on, itself or through those it calls on it. */
    plainChanges(method: ts.Node): boolean;
    /**
     * Refuses each struct that holds itself with no list, Map or Set between (`type Link = { next: Link }`), which
     * would have no end: asked once every struct a type's reading named is whole.
     */
    private structLoops;
    /** Whether TypeScript has `node` as an entity (a class's, a handle, a wheel, an agent, an obstacle, a link): what is written through it changes no variable that names it. */
    isReference(node: ts.Expression): boolean;
    /** The struct TypeScript's type `type` is, where the game's code already named it as one. */
    structOfType(type: ts.Type): SimStruct | undefined;
    /** The struct `node` is or has: a variable that took its type from a copy (`const mine = { ...slot }`) has slot's, by a type with no name. */
    structAt(node: ts.Node): SimStruct | undefined;
    /** The struct that `{ ...slot, count: 1 }` is another of, where no place says its type: slot's, that has every field it names. */
    structSpread(node: ts.ObjectLiteralExpression): SimStruct | undefined;
    /**
     * The struct of the family the classes named by `types` (a union's) are of: undefined where one is no plain class, null
     * after saying that they are of no one family, as `name` where the union has a name.
     */
    private oneFamily;
    /**
     * The struct an object literal is, by the type TypeScript expects where it is written (a parameter's, a field's,
     * `as Cell`): undefined where that is no struct.
     */
    structExpected(type: ts.Type | undefined, at: ts.Node): PType | null | undefined;
    /** Resolve through the member symbol so imports and namespace aliases keep the declaration's name. */
    enumMember(node: ts.Expression): {
        code: string;
        type: PType;
    } | undefined;
    /** The number or the text that an enum's member (`Walk.Run`) is. */
    enumValue(node: ts.Expression): number | string | undefined;
    /** The number an enum's member (`Walk.Run`) is. */
    enumNumber(node: ts.Expression): number | undefined;
    private readonly entitiesBy;
    /** The entities that have `cls` itself, and not just a class under it, among their parts: `new` and `spawn` of it make the one, where it's one (Code.wholeOf). */
    entitiesOf(cls: SimClass): readonly SimEntity[];
    /** The defined entity of a variable symbol's declaration. */
    entityOf(symbol: ts.Symbol | undefined): SimEntity | undefined;
    /** The defined AnimatorController of a variable symbol's declaration. */
    animatorControllerOf(symbol: ts.Symbol | undefined): SimAnimatorController | undefined;
    /** An entity of `ent` plays a controller: its classes' names are the controller's. */
    animatorPlays(ctrl: SimAnimatorController, ent: SimEntity): void;
    /** The controllers the entities play, those spawned with another than their definition's as well. */
    playedAnimators(): ReadonlyMap<string, ReadonlySet<string>>;
    /** What applies root motion: the controllers named beside an applyRootMotion that isn't `false`, and whether a line sets it for any. */
    private rootMotion;
    private movesByRoot;
    private findAnimatorController;
    private readonly bodies;
    private spawnedAlone;
    /** The bodies of `cls`'s objects, those of the classes under it too: `some` where other objects of it have none. */
    private bodiesOf;
    /** The classes the game spawns by themselves, `Spin.spawn()` or `new Spin()` of one that no entity has: an entity with a Transform and no body. */
    private alone;
    /** The dimension of the physics body that objects of `cls` have, of it or of a class under it: null where none has one. */
    bodyDimFor(cls: SimClass): PhysicsDim | null;
    /** Whether some objects of `cls` have a body and others don't, so that only each object says where its place is. */
    bodyOnSome(cls: SimClass): boolean;
    /** Whether an entity can't be under another as one of `cls`: every one has a body, or one that `cls` itself is on does. */
    noParentFor(cls: SimClass): boolean;
    private scanPhysics;
    /** What the simulated files name of a Body that isn't its Body component's: a component the body must have to say it. */
    private scanBodies;
    /** Keep the direct local pose fast path when no simulated method can parent an entity. */
    private scanMatchFeatures;
    private findEntity;
    /** Refuses an agent whose object isn't its to move: a dynamic body's, which the physics step moves, or a 2D one's. And an obstacle or a link in 2D, or an obstacle that cuts away its own agent's ground. */
    private walks;
    /** What's wrong where an entity's agent and its obstacle are both on, and that carves, by what defineEntity or a spawn gives the two; null for nothing. (One without a hole is in everyone's way but its own agent's.) */
    inItsOwnWay(name: string, agent: NavSlot, walks: ReadonlyMap<string, ts.Expression>, obstacle: NavSlot, blocks: ReadonlyMap<string, ts.Expression>): string | null;
    /** What's wrong with the agent of an entity with a `body`, by what defineEntity or a spawn gives the two; null for nothing. */
    agentsBody(name: string, agent: ReadonlyMap<string, ts.Expression>, body: PhysicsSlot, options: ReadonlyMap<string, ts.Expression>): string | null;
    /**
     * A physics component's options, as `new Physics3D.BoxCollider({ size, friction: 1 })` writes them, or with a constant
     * of them put in (`{ ...WHEEL, center }`): each by its name, a later one in an earlier one's place.
     */
    private optionsOf;
    /** The object literal `node` is, or that the const it names was given: undefined for anything else. */
    constantObject(node: ts.Expression): ts.ObjectLiteralExpression | undefined;
    /** The options `node` writes out, there, by a const or in a `new PurrNavMeshLink`, into `into`. False where one isn't by its name. */
    constantOptions(node: ts.Expression, into: Map<string, ts.Expression>): boolean;
    /** Marks the colliders of an entity that are parts of it, and refuses wheels where they could hold nothing up. */
    private parted;
    /** The text `node` is, or that the const it names was given. */
    constantText(node: ts.Expression): string | undefined;
    /** Whether the game's code asks or changes what a TilemapCollider's cells are, so each it names is a map of the Tiles package. */
    get digs(): boolean;
    private digging;
    /** Whether the project's code reaches a collider by its name (`crate.lid`, a parameter, a spawn's option), past `definition`. */
    private namesPart;
    /**
     * The component that keeps the collider a parameter asks for by its name, where that's a second one of its kind on
     * its entity; undefined for the one on the entity itself, which is asked for by its type. null after saying why not.
     */
    private extraPart;
    /** Refuses a method's wheels that no entity it runs for has, with those there are. */
    private wheelsAsked;
    private findNestedEntity;
    /**
     * `@after(...)` and `@before(...)`: each a method of the match (`Wolf.prototype.move`), a class's @simulate methods
     * (`Sheep`), or every other @simulate method (`Stages.Tick`), as the Purr names of the systems or handlers.
     */
    private order;
    /** Whether `cls` isn't declared yet where `at` is: its own class, or one below it in the file. */
    private notYet;
    /** `Stages.Tick`'s Tick. */
    private stageOf;
    /** What `@after(...)` names: a simulated class, or one of its marked methods. */
    private orderTarget;
    /** The simulated class of a class symbol's declaration. */
    classOf(symbol: ts.Symbol | undefined): SimClass | undefined;
    /** An event of the project's .purr files, as the class purr.generated.d.ts has of it: none of the game's own classes. */
    private sharedEvent;
    private readonly sharedEvents;
    private compiled;
    /** The decorator's name where it's one of the framework's. */
    private markOf;
    /** The match runs nothing of a class that isn't simulated, so what is marked in one would be lost without a word. */
    private unread;
    private find;
    /** The class each class under another extends, once every class is found. */
    private link;
    private findNested;
    /**
     * What a class extends: Simulated, Input or MatchEvent (`root`), directly or through another simulated class
     * (`above`, its declaration). Undefined for a class of the page's; an input or an event under another is refused.
     */
    private baseOf;
    private read;
    /** A simulated class's constructor: the match runs it as it makes one (making.ts). */
    private constructorOf;
    /** Whether the field `node` of `name`, which the match has whole, is refused for its type: one of the page's objects. */
    private cantHoldPages;
    /** Whether the field `node` is this machine's by its type, as if it had `@local`: one of the page's objects. */
    private isPages;
    /** The field a constructor's parameter is, `constructor(private speed: f32)`: a new one of `cls`, or one above it that it declares again. */
    private fieldOfParam;
    /** An event's class holds its fields, which it carries, and nothing else. */
    private readEvent;
    private decorators;
    private field;
    /** Whether the field `name` can't be of `type`, after saying at `at` what to write instead. */
    private cantKeep;
    /** Why a static marked @matchResult can be no result, with what to write instead; null where it can. */
    private whyNoResult;
    /** The first field in a result that holds an entity, and what it holds. */
    private objectIn;
    /** Once every method is lowered: a result nothing sets would be its default in every match. */
    resultUnset(): Problem | null;
    /** The type of a field: its annotation, or its initializer's. */
    private fieldType;
    /** ...null, with no word, for anything else and where the match has no such type. */
    containerQuietly(init: ts.Expression): PType | null;
    /** `new Map([["low", 1]])`, `new Set(["a", "b"])`: the type that what they start with gives. Undefined for an empty one and a copy. */
    private filledWith;
    /** Reads explicit type arguments on `new Map<K, V>()` / `new Set<T>()` so `i32` is preserved instead of erasing to `number`. */
    containerFromInit(init: ts.Expression, at: ts.Node, requireTypeArgs?: boolean): PType | null | undefined;
    /** `type` of what may have no value, `none` there: null after saying that the match always has one. */
    private orNone;
    /** ...of a field or a parameter that may be left out, `aim?: Vec3`. */
    private mayBeLeftOut;
    private alwaysThere;
    /** A type as written. null after saying why the match can't hold it. */
    typeOfNode(node: ts.TypeNode, at: ts.Node): PType | null;
    /** The type written at `node`, or `type` as an expression there has it. Null, with no word, where the match has none. */
    typeQuietly(node: ts.Node, type?: ts.Type): PType | null;
    /** A type TypeScript worked out (a field's initializer's). */
    typeOfType(type: ts.Type, at: ts.Node): PType | null;
    /** The settings of an obstacle, a link or a list of links that TypeScript asks for by `type`; null for any other. */
    settingsAsked(type: ts.Type | undefined): PType | null;
    /** A list of `element`: of a value, or of lists. */
    listOf(element: PType | null, node: ts.Node, at: ts.Node): PType | null;
    private isKey;
    /** A Map<K, V>: K is an i32, enum, string, PlayerID or entity. V is a value or list. */
    mapOf(key: PType | null, value: PType | null, node: ts.Node): PType | null;
    /** A Set<K>: K is an i32, enum, string, PlayerID or entity. */
    setOf(key: PType | null, node: ts.Node): PType | null;
    private refuseType;
    /** Where the problems of what an unmarked method takes and returns begin, once it's read that far. */
    private signatureFrom;
    private method;
    /** A method's name in Purr. (Two files may have one name, and a class may have a file's) */
    private functionOf;
    private readMethod;
    private parseBehaviorTrees;
    /**
     * A tree's node and those under it; null after saying what's wrong. What's wrong with the tree's shape (a composite
     * with no child) is purrc's to say.
     */
    private treeNode;
    /** A method with the name of a tree's Run, which is the class's in the match and would be written twice. */
    private formName;
    /** A field of @purrnet/cheetah's `own` type, by its type or its value's. */
    private isOwnTyped;
}
/** What changes a list, a Map, a Set, a mesh or an audience in place, by the methods' names. */
export declare const CONTAINER_CHANGES: Set<string>;
/** What `[...this.bag]` or `this.bag.slice()` copies. */
export declare function copyOf(e: ts.Expression): ts.Expression | null;
//# sourceMappingURL=classes.d.ts.map