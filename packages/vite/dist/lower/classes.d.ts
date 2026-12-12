import type { Shared } from "../shared.js";
import ts from "@typescript/typescript6";
import { type SimAnimatorController } from "./animator.js";
import { type PType, type Problem, type SimClass, type SimEntity } from "./model.js";
import { type PhysicsDim } from "./physics.js";
/** The name @purrnet/simulation exports `symbol` as, or undefined for a symbol of anything else. */
export declare function ownName(checker: ts.TypeChecker, symbol: ts.Symbol | undefined): string | undefined;
export declare const EVENTS: readonly ["Started", "EarlySpawned", "Spawned", "Destroyed", "PlayerJoined", "PlayerLeft"];
export declare class Classes {
    private readonly checker;
    readonly shared: Shared;
    readonly all: SimClass[];
    /** Only enums referenced by the match, including imports from files with no simulated class. */
    readonly enums: Set<ts.EnumDeclaration>;
    readonly byNode: Map<ts.ClassDeclaration, SimClass>;
    readonly entities: SimEntity[];
    readonly byEntityNode: Map<ts.VariableDeclaration, SimEntity>;
    readonly animatorControllers: SimAnimatorController[];
    readonly byAnimatorControllerNode: Map<ts.VariableDeclaration, SimAnimatorController>;
    readonly problems: Problem[];
    /** Which physics package the game uses (3 = Box3D, 2 = Box2D), or null when none. */
    physics: PhysicsDim | null;
    /** First AST node that referenced Physics3D / Physics2D, used as origin for `using Box3D;` / `using Box2D;`. */
    physicsOrigin: ts.Node | null;
    /** Whether any simulated method writes `Match.timeScale` (zero-cost when false). */
    timeScaled: boolean;
    /** First AST node that wrote `Match.timeScale`, used as origin for `PurrMatchTime` declarations. */
    timeScaleOrigin: ts.Node | null;
    /** Built-in packages detected in simulated TypeScript. */
    usesGeometry: boolean;
    usesNavigation: boolean;
    usesChunks: boolean;
    parenting: boolean;
    usesBehaviorTrees: boolean;
    usesAnimator: boolean;
    /** Simulated classes that declare a BehaviorTree and carry BehaviorTrees.Agent. */
    readonly behaviorAgentClasses: Set<SimClass>;
    private readonly pendingBehaviorTrees;
    /** The methods marked @after or @before, said once every class is read. */
    private readonly orders;
    /** Each override of a @simulate or @on method, and what it replaces: an unmarked one runs where that does. */
    private readonly replaces;
    /** The class each class under another extends, by its declaration, until every class is found. */
    private readonly above;
    constructor(checker: ts.TypeChecker, files: readonly ts.SourceFile[], shared: Shared);
    /** Records that the game uses Physics3D or Physics2D; refuses mixing both in one game. */
    usePhysics(dim: PhysicsDim, at: ts.Node): void;
    private enumOf;
    /** Resolve through the member symbol so imports and namespace aliases keep the declaration's name. */
    enumMember(node: ts.Expression): {
        code: string;
        type: PType;
    } | undefined;
    /** The defined entity of a variable symbol's declaration. */
    entityOf(symbol: ts.Symbol | undefined): SimEntity | undefined;
    /** The defined AnimatorController of a variable symbol's declaration. */
    animatorControllerOf(symbol: ts.Symbol | undefined): SimAnimatorController | undefined;
    private findAnimatorController;
    /** Which physics body dimension (if any) a Simulated class is composed with in a `defineEntity` bundle. */
    bodyDimFor(cls: SimClass): PhysicsDim | null;
    private scanPhysics;
    /** Keep the direct local pose fast path when no simulated method can parent an entity. */
    private scanMatchFeatures;
    private findEntity;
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
    /** A Map<K, V>: K is an i32, enum, string, PlayerID or entity. V is a value or list. */
    mapOf(key: PType | null, value: PType | null, node: ts.Node): PType | null;
    /** A Set<K>: K is an i32, enum, string, PlayerID or entity. */
    setOf(key: PType | null, node: ts.Node): PType | null;
    private refuseType;
    private method;
    private isBehaviorTreeField;
    private parseBehaviorTrees;
    private parseBtNode;
}
//# sourceMappingURL=classes.d.ts.map