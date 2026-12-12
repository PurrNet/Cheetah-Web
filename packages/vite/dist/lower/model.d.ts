import ts from "@typescript/typescript6";
/** A type the match holds. */
export type PType = {
    readonly k: "shared";
    readonly name: string;
} | {
    readonly k: "float";
} | {
    readonly k: "int";
} | {
    readonly k: "bool";
} | {
    readonly k: "vec2";
} | {
    readonly k: "vec3";
} | {
    readonly k: "int3";
} | {
    readonly k: "quat";
} | {
    readonly k: "player";
} | {
    readonly k: "enum";
    readonly of: ts.EnumDeclaration;
} | {
    readonly k: "void";
} | {
    readonly k: "geoMesh";
} | {
    readonly k: "geoBounds";
} | {
    readonly k: "navMesh";
} | {
    readonly k: "navPathStatus";
} | {
    readonly k: "navPath";
} | {
    readonly k: "navHit";
} | {
    readonly k: "navNearest";
} | {
    readonly k: "chunk";
} | {
    readonly k: "audience";
} | {
    readonly k: "visibilityGroup";
} | {
    readonly k: "behaviorStatus";
} | {
    readonly k: "animator";
} | {
    readonly k: "animStateInfo";
} | {
    readonly k: "animTransitionInfo";
}
/** Text: TypeScript's string, Purr's. */
 | {
    readonly k: "text";
}
/** A list, TypeScript's `T[]`: a value the match copies where TypeScript would share it. */
 | {
    readonly k: "list";
    readonly of: PType;
}
/** A map, TypeScript's `Map<K, V>`: insertion-ordered, copied where TypeScript would share it. */
 | {
    readonly k: "map";
    readonly key: PType;
    readonly value: PType;
}
/** A set, TypeScript's `Set<T>`: insertion-ordered, copied where TypeScript would share it. */
 | {
    readonly k: "set";
    readonly of: PType;
} | {
    readonly k: "entity";
    readonly of: SimClass | null;
} | {
    readonly k: "devices";
} | {
    readonly k: "input";
    readonly of: SimClass;
}
/** An event: one of Events' (`of` null), a physics event (`physics`: 2 | 3), or a class that extends MatchEvent. */
 | {
    readonly k: "event";
    readonly name: string;
    readonly of: SimClass | null;
    readonly physics?: 2 | 3;
}
/** Physics BodyType enum ("static" | "kinematic" | "dynamic"). */
 | {
    readonly k: "bodyType";
}
/** Physics RayHit struct (3D or 2D). */
 | {
    readonly k: "rayHit";
    readonly dim: 2 | 3;
}
/** A built-in physics component parameter (e.g. `body: Physics3D.Body`, `box: Physics2D.BoxCollider`). */
 | {
    readonly k: "physicsComp";
    readonly dim: 2 | 3;
    readonly name: string;
    readonly purr: string;
}
/** A handle to an entity of a `defineEntity` bundle. */
 | {
    readonly k: "defined";
    readonly of: SimEntity;
};
export declare const FLOAT: PType;
export declare const INT: PType;
export declare const BOOL: PType;
export declare const VEC2: PType;
export declare const VEC3: PType;
export declare const INT3: PType;
export declare const QUAT: PType;
export declare const PLAYER: PType;
export declare const VOID: PType;
export declare const TEXT: PType;
export declare const BODY_TYPE: PType;
export declare const GEO_MESH: PType;
export declare const GEO_BOUNDS: PType;
export declare const NAV_MESH: PType;
export declare const NAV_PATH_STATUS: PType;
export declare const NAV_PATH: PType;
export declare const NAV_HIT: PType;
export declare const NAV_NEAREST: PType;
export declare const CHUNK: PType;
export declare const AUDIENCE: PType;
export declare const VISIBILITY_GROUP: PType;
export declare const BEHAVIOR_STATUS: PType;
export declare const ANIMATOR: PType;
export declare const ANIM_STATE_INFO: PType;
export declare const ANIM_TRANSITION_INFO: PType;
/** A Map or Set key type as Purr writes it (entities are plain `Entity`, not `Entity<T>`). */
export declare function purrKeyType(type: PType): string;
/** The type as Purr writes it. */
export declare function purrType(type: PType): string;
/** The type as TypeScript's author would say it, in a message. */
export declare function spoken(type: PType): string;
export declare function sameType(a: PType, b: PType): boolean;
export interface SimField {
    readonly correction: "Position" | "Rotation" | undefined;
    readonly name: string;
    /** Its name in Purr: a Purr keyword gets a _. */
    readonly purr: string;
    readonly node: ts.PropertyDeclaration;
    readonly type: PType;
    readonly doc: string;
    readonly isStatic: boolean;
}
/** `local`: an `@on(...) @local` method, this machine's as it hears the event. */
export type MethodKind = "simulate" | "on" | "command" | "view" | "local" | "helper" | "sample";
export interface SimParam {
    readonly name: string;
    readonly node: ts.ParameterDeclaration;
    readonly type: PType;
    /** Sibling / ECS component parameter injected on a @simulate, @on or @command method. */
    readonly component?: "simulated" | "physics" | "animator";
}
export interface SimMethod {
    readonly name: string;
    readonly node: ts.MethodDeclaration;
    readonly owner: SimClass;
    readonly kind: MethodKind;
    readonly isStatic: boolean;
    /** `@on(...)`'s event, by its name in Purr: Events.X's X, Physics3D/2D's Touched/Parted/Hit/JointBroke, or custom event name. */
    readonly event: string | null;
    /** `@on(Hit)`'s class, for an event of the game's own. */
    readonly eventOf: SimClass | null;
    /** `@on(Physics3D.Touched)` / `@on(Physics2D.Touched)`: 3 or 2 for built-in physics events. */
    readonly eventPhysics?: 2 | 3;
    /** `@on(Chunks.Loading)` / `@on(Chunks.Unloading)`: chunk lifecycle event on the chunk entity. */
    readonly eventChunk?: boolean;
    /** `@onChanged("field")` (match-side or `@local`): watches a simulated field for changes. */
    readonly changedField?: {
        readonly owner: SimClass;
        readonly field: SimField;
        readonly isStatic: boolean;
        readonly paramCount: 0 | 1 | 2;
    };
    /** `@on(...) @local @verified`: heard once the server confirmed the event's tick. */
    readonly verified: boolean;
    /** `@command @withOwnership`: only the entity's owner may send it (`with ownership` in Purr). */
    readonly withOwnership: boolean;
    /** `async` simulated method or `@on(...)` handler (may `await Match.wait(...)` / `await Match.nextTick()`). */
    readonly isAsync: boolean;
    readonly params: readonly SimParam[];
    /** A command's `sender: Sender` or `sender?: Sender`. */
    readonly sender: SimParam | null;
    readonly returns: PType;
    readonly doc: string;
    /** Its name in Purr: Runner_run. */
    readonly purr: string;
    /** `@after(...)` and `@before(...)`: the systems or handlers it runs after and before, by their names in Purr. */
    readonly after: string[];
    readonly before: string[];
    /** `abstract armor(): i32;`: no body, a class under gives it one (notes/three/inheritance.md). */
    readonly isAbstract: boolean;
}
/** One slot inside a top-level `export const Name = defineEntity({ ... })` bundle. */
export type SimEntitySlot = {
    readonly key: string;
    readonly kind: "simulated";
    readonly cls: SimClass;
    readonly node: ts.Node;
} | {
    readonly key: string;
    readonly kind: "physics";
    readonly dim: 2 | 3;
    /** TypeScript class name under Physics3D/Physics2D (e.g. "Body", "BoxCollider", "TilemapCollider"). */
    readonly tsName: string;
    /** Purr component name (e.g. "Body", "Box", "Sphere", "Tilemap"). */
    readonly purr: string;
    /** Qualified Purr schema name for runtime binding (e.g. "Box3D.Body", "Box2D.Box"). */
    readonly schemaName: string;
    /** Parsed static option expressions from `new Physics3D.Body({ ... })`, by TS option name. */
    readonly options: ReadonlyMap<string, ts.Expression>;
    readonly node: ts.Node;
} | {
    readonly key: string;
    readonly kind: "animator";
    readonly options: ReadonlyMap<string, ts.Expression>;
    readonly node: ts.Node;
};
/** A top-level `export const Name = defineEntity({ ... })` declaration. */
export interface SimEntity {
    readonly name: string;
    readonly node: ts.VariableDeclaration;
    readonly statement: ts.VariableStatement;
    readonly file: ts.SourceFile;
    readonly doc: string;
    readonly slots: readonly SimEntitySlot[];
    /** Which physics dimension this bundle uses (3, 2, or null if no physics components). */
    readonly physics: 2 | 3 | null;
    /** True if the bundle includes a Body component (so it uses Body's pose instead of Transform). */
    readonly hasBody: boolean;
}
export interface SimBehaviorTree {
    readonly owner: SimClass;
    readonly name: string;
    readonly node: ts.PropertyDeclaration;
    readonly holder: string;
    readonly param: string;
    readonly run: string;
    readonly buildOps: readonly string[];
    readonly leaves: readonly SimMethod[];
    used: boolean;
}
export interface SimClass {
    readonly name: string;
    readonly kind: "simulated" | "input" | "event";
    readonly node: ts.ClassDeclaration;
    readonly file: ts.SourceFile;
    readonly doc: string;
    readonly fields: SimField[];
    readonly statics: SimField[];
    readonly behaviorTrees: SimBehaviorTree[];
    readonly locals: string[];
    readonly methods: SimMethod[];
    /** Its statics' singleton in Purr, RunnerStatics. */
    readonly staticsName: string;
    /** The simulated class it extends (`class Harvester extends Unit`), null for one that extends Simulated itself. */
    base: SimClass | null;
    /** `abstract class Unit`: never spawned, only the classes under it are. */
    readonly isAbstract: boolean;
}
/** A problem with the game's TypeScript, at its place: the lowering refuses it and says what to write. */
export interface Problem {
    readonly code: string;
    readonly file: string;
    /** 1 on. */
    readonly line: number;
    /** 1 on. */
    readonly column: number;
    readonly message: string;
}
export declare function problemAt(code: string, node: ts.Node, message: string): Problem;
/** The JSDoc of a node, as plain lines. */
export declare function docOf(node: ts.Node): string;
/** Purr's words a TypeScript name may be: a name that is one gets a _ in Purr. */
export declare const KEYWORDS: Set<string>;
/** A name of the TypeScript in Purr: a Purr keyword gets a _. */
export declare function purrWord(name: string): string;
/** A local's or a parameter's name in Purr: a Purr keyword or a class's name gets a _. */
export declare function purrLocal(name: string, classes: readonly SimClass[]): string;
/** A `View(() => ...)` of simulated code: an event the match sends, which the page's copy of the lambda hears. */
export interface Shown {
    /** Its event in Purr, PurrShown_Runner_0, and the method the page's bundle makes of the lambda. */
    readonly event: string;
    readonly method: string;
    readonly owner: SimClass;
    /** The simulated method it's in. */
    readonly in: SimMethod;
    readonly arrow: ts.ArrowFunction;
    /** `View(() => ..., { verified: true })`: run once the server confirmed the tick. */
    readonly verified: boolean;
    /** What the lambda reads of the match, copied at the line: each a field of the event (a0). */
    readonly fields: readonly {
        readonly name: string;
        readonly type: PType;
    }[];
    /** Where the lambda's text reads them: each place written as the page reads the copy (`__purrV.a0`). */
    readonly reads: readonly {
        readonly start: number;
        readonly end: number;
        readonly text: string;
    }[];
}
//# sourceMappingURL=model.d.ts.map