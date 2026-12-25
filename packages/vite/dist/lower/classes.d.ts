import type { Shared } from "../shared.js";
import ts from "@typescript/typescript6";
import { type AnimatorUse, type SimAnimatorController } from "./animator.js";
import { type PType, type Problem, type SimClass, type SimEntity, type SimStruct, type SimField } from "./model.js";
import { type PhysicsDim } from "./physics.js";
/** The name @purrnet/cheetah exports `symbol` as, or undefined for a symbol of anything else. */
export declare function ownName(checker: ts.TypeChecker, symbol: ts.Symbol | undefined): string | undefined;
/** A file's text names what the lowering reads: a base of the framework's or a defined entity. */
export declare const SIMULATED_TEXT: RegExp;
/**
 * A file the lowering reads: one SIMULATED_TEXT finds, or one whose top-level class extends a simulated class of
 * another file (`class Coin extends Pickup`), which names none of those words.
 */
export declare function holdsSimulated(checker: ts.TypeChecker, file: ts.SourceFile): boolean;
export declare const EVENTS: readonly ["Started", "EarlySpawned", "Spawned", "Destroyed", "PlayerJoined", "PlayerLeft"];
export declare class Classes {
    private readonly checker;
    private readonly files;
    readonly shared: Shared;
    private readonly sources;
    readonly all: SimClass[];
    /** Only enums referenced by the match, including imports from files with no simulated class. */
    readonly enums: Set<ts.EnumDeclaration>;
    /** The structs the match's code names, by their declarations, in the order they were first named. */
    readonly structs: Map<ts.TypeAliasDeclaration | ts.InterfaceDeclaration, SimStruct>;
    /** How many structs are being read (one names another), and those asked whether they hold themselves. */
    private structsOpen;
    private readonly structsAsked;
    readonly byNode: Map<ts.ClassDeclaration, SimClass>;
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
    private readonly pendingBehaviorTrees;
    private readonly pendingStateMachines;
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
    /** `files`: those with simulated code. `sources`: every file of the project's own, which may name a collider. */
    constructor(checker: ts.TypeChecker, files: readonly ts.SourceFile[], shared: Shared, sources?: readonly ts.SourceFile[]);
    /** Records that the game uses Physics3D or Physics2D; refuses mixing both in one game. */
    usePhysics(dim: PhysicsDim, at: ts.Node): void;
    private enumOf;
    /** The declaration of a type of the game's own that may be a struct: an alias or an interface, not @purrnet/cheetah's. */
    private structNode;
    /** One of Physics3D's values that is a struct of the match's (a wheel's curve, spring or pose), by its declaration. */
    private ownStruct;
    /**
     * The struct a type's name declares (notes/three/structs.md): `type Cell = { x: i32; y: i32 }`, or an interface of
     * that shape. undefined for a name that is no such type; null after saying, at `at`, why a type of the game's
     * that isn't an object's can't be one.
     */
    private structOf;
    /**
     * Refuses each struct that holds itself with no list, Map or Set between (`type Link = { next: Link }`), which
     * would have no end: asked once every struct a type's reading named is whole.
     */
    private structLoops;
    /** Whether TypeScript has `node` as an entity (a class's, a handle, a wheel): what is written through it changes no variable that names it. */
    isReference(node: ts.Expression): boolean;
    /** The struct TypeScript's type `type` is, where the game's code already named it as one. */
    structOfType(type: ts.Type): SimStruct | undefined;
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
    /** Which physics body dimension (if any) a Simulated class is composed with in a `defineEntity` bundle. */
    bodyDimFor(cls: SimClass): PhysicsDim | null;
    private scanPhysics;
    /** What the simulated files name of a Body that isn't its Body component's: a component the body must have to say it. */
    private scanBodies;
    /** Keep the direct local pose fast path when no simulated method can parent an entity. */
    private scanMatchFeatures;
    private findEntity;
    /**
     * A physics component's options, as `new Physics3D.BoxCollider({ size, friction: 1 })` writes them, or with a constant
     * of them put in (`{ ...WHEEL, center }`): each by its name, a later one in an earlier one's place.
     */
    private optionsOf;
    /** The object literal `node` is, or that the const it names was given: undefined for anything else. */
    constantObject(node: ts.Expression): ts.ObjectLiteralExpression | undefined;
    /** Marks the colliders of an entity that are parts of it, and refuses wheels where they could hold nothing up. */
    private parted;
    /** The text `node` is, or that the const it names was given. */
    constantText(node: ts.Expression): string | undefined;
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
    private compiled;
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
    /** An event's class holds its fields, which it carries, and nothing else. */
    private readEvent;
    private decorators;
    private field;
    /** Why a static marked @matchResult can be no result, with what to write instead; null where it can. */
    private whyNoResult;
    /** The first field in a result that holds an entity, and what it holds. */
    private objectIn;
    /** Once every method is lowered: a result nothing sets would be its default in every match. */
    resultUnset(): Problem | null;
    /** The type of a field: its annotation, or its initializer's. */
    private fieldType;
    /** Reads explicit type arguments on `new Map<K, V>()` / `new Set<T>()` so `i32` is preserved instead of erasing to `number`. */
    containerFromInit(init: ts.Expression, at: ts.Node, requireTypeArgs?: boolean): PType | null | undefined;
    /** A type as written. null after saying why the match can't hold it. */
    typeOfNode(node: ts.TypeNode, at: ts.Node): PType | null;
    /** A type TypeScript worked out (a field's initializer's). */
    private typeOfType;
    /** A list of `element`: of a value, not of another list. */
    private listOf;
    private isKey;
    /** A Map<K, V>: K is an i32, enum, string, PlayerID or entity. V is a value or list. */
    mapOf(key: PType | null, value: PType | null, node: ts.Node): PType | null;
    /** A Set<K>: K is an i32, enum, string, PlayerID or entity. */
    setOf(key: PType | null, node: ts.Node): PType | null;
    private refuseType;
    private method;
    private parseBehaviorTrees;
    /**
     * A tree's node and those under it; null after saying what's wrong. What's wrong with the tree's shape (a composite
     * with no child) is purrc's to say.
     */
    private treeNode;
    /**
     * What a tree or a machine of `cls` runs is its class's own methods: an override under it wouldn't run, so it's
     * refused. So is a method with the name of its Run, which is the class's in the match and would be written twice.
     */
    private formMethods;
    /** A field of @purrnet/cheetah's `own` type, by its type or its value's. */
    private isOwnTyped;
    /**
     * `StateMachine.of<T, S>(g => g.mode).state(Mode.Patrol, { simulate: g => g.patrol() })...`: the enum field that holds
     * the state, and each state's methods (notes/state-machines.md)
     */
    private parseStateMachines;
    /** `g => g.mode` where mode is a class above `cls`'s: that class and the field's name. */
    private stateFieldAbove;
    /** `g => g.mode`, a field of `cls` whose type is an enum: that field. */
    private stateField;
    /** `Mode.Chase`, a member of `decl`: its name in Purr. */
    private stateMember;
    /** `g => g.chase()`, a method of `cls` with no parameters: that method, or null after saying what's wrong. */
    private stateMethod;
}
//# sourceMappingURL=classes.d.ts.map