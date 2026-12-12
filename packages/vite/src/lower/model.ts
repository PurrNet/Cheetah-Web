// The simulated classes of a TypeScript program, as the lowering reads them (notes/three/typescript.md): each class
// that extends Simulated or Input, its fields, statics and methods, and what each method is.

import ts from "@typescript/typescript6";

/** A type the match holds. */
export type PType =
    | { readonly k: "shared"; readonly name: string }
    | { readonly k: "float" }
    | { readonly k: "int" }
    | { readonly k: "bool" }
    | { readonly k: "vec2" }
    | { readonly k: "vec3" }
    | { readonly k: "int3" }
    | { readonly k: "quat" }
    | { readonly k: "player" }
    | { readonly k: "enum"; readonly of: ts.EnumDeclaration }
    | { readonly k: "void" }
    | { readonly k: "geoMesh" }
    | { readonly k: "geoBounds" }
    | { readonly k: "navMesh" }
    | { readonly k: "navPathStatus" }
    | { readonly k: "navPath" }
    | { readonly k: "navHit" }
    | { readonly k: "navNearest" }
    | { readonly k: "chunk" }
    | { readonly k: "audience" }
    | { readonly k: "visibilityGroup" }
    | { readonly k: "behaviorStatus" }
    | { readonly k: "animator" }
    | { readonly k: "animStateInfo" }
    | { readonly k: "animTransitionInfo" }
    /** Text: TypeScript's string, Purr's. */
    | { readonly k: "text" }
    /** A list, TypeScript's `T[]`: a value the match copies where TypeScript would share it. */
    | { readonly k: "list"; readonly of: PType }
    /** A map, TypeScript's `Map<K, V>`: insertion-ordered, copied where TypeScript would share it. */
    | { readonly k: "map"; readonly key: PType; readonly value: PType }
    /** A set, TypeScript's `Set<T>`: insertion-ordered, copied where TypeScript would share it. */
    | { readonly k: "set"; readonly of: PType }
    | { readonly k: "entity"; readonly of: SimClass | null }
    | { readonly k: "devices" }
    | { readonly k: "input"; readonly of: SimClass }
    /** An event: one of Events' (`of` null), a physics event (`physics`: 2 | 3), or a class that extends MatchEvent. */
    | { readonly k: "event"; readonly name: string; readonly of: SimClass | null; readonly physics?: 2 | 3 }
    /** Physics BodyType enum ("static" | "kinematic" | "dynamic"). */
    | { readonly k: "bodyType" }
    /** Physics RayHit struct (3D or 2D). */
    | { readonly k: "rayHit"; readonly dim: 2 | 3 }
    /** A built-in physics component parameter (e.g. `body: Physics3D.Body`, `box: Physics2D.BoxCollider`). */
    | { readonly k: "physicsComp"; readonly dim: 2 | 3; readonly name: string; readonly purr: string }
    /** A handle to an entity of a `defineEntity` bundle. */
    | { readonly k: "defined"; readonly of: SimEntity };

export const FLOAT: PType = { k: "float" };
export const INT: PType = { k: "int" };
export const BOOL: PType = { k: "bool" };
export const VEC2: PType = { k: "vec2" };
export const VEC3: PType = { k: "vec3" };
export const INT3: PType = { k: "int3" };
export const QUAT: PType = { k: "quat" };
export const PLAYER: PType = { k: "player" };
export const VOID: PType = { k: "void" };
export const TEXT: PType = { k: "text" };
export const BODY_TYPE: PType = { k: "bodyType" };
export const GEO_MESH: PType = { k: "geoMesh" };
export const GEO_BOUNDS: PType = { k: "geoBounds" };
export const NAV_MESH: PType = { k: "navMesh" };
export const NAV_PATH_STATUS: PType = { k: "navPathStatus" };
export const NAV_PATH: PType = { k: "navPath" };
export const NAV_HIT: PType = { k: "navHit" };
export const NAV_NEAREST: PType = { k: "navNearest" };
export const CHUNK: PType = { k: "chunk" };
export const AUDIENCE: PType = { k: "audience" };
export const VISIBILITY_GROUP: PType = { k: "visibilityGroup" };
export const BEHAVIOR_STATUS: PType = { k: "behaviorStatus" };
export const ANIMATOR: PType = { k: "animator" };
export const ANIM_STATE_INFO: PType = { k: "animStateInfo" };
export const ANIM_TRANSITION_INFO: PType = { k: "animTransitionInfo" };

/** A Map or Set key type as Purr writes it (entities are plain `Entity`, not `Entity<T>`). */
export function purrKeyType(type: PType): string {
    return type.k === "entity" || type.k === "defined" ? "Entity" : purrType(type);
}

/** The type as Purr writes it. */
export function purrType(type: PType): string {
    switch (type.k) {
    case "float": return "float";
    case "int": return "int";
    case "bool": return "bool";
    case "vec2": return "float2";
    case "vec3": return "float3";
    case "int3": return "int3";
    case "quat": return "quaternion";
    case "player": return "PlayerID";
    case "enum": return purrWord(type.of.name.text);
    case "void": return "void";
    case "shared": return type.name;
    case "geoMesh": return "Geometry.Mesh";
    case "geoBounds": return "Geometry.Bounds";
    case "navMesh": return "Navigation.NavMesh";
    case "navPathStatus": return "Navigation.PathStatus";
    case "navPath": return "PurrNavPath";
    case "navHit": return "PurrNavHit";
    case "navNearest": return "PurrNavNearest";
    case "chunk": return "Chunks.Chunk";
    case "audience": return "Audience";
    case "visibilityGroup": return "VisibilityGroup";
    case "behaviorStatus": return "BehaviorTrees.Status";
    case "animator": return "Animator.Animated";
    case "animStateInfo": return "Animator.StateInfo";
    case "animTransitionInfo": return "Animator.TransitionInfo";
    case "text": return "string";
    case "list": return `List<${purrType(type.of)}>`;
    case "map": return `Map<${purrKeyType(type.key)}, ${purrType(type.value)}>`;
    case "set": return `Set<${purrKeyType(type.of)}>`;
    case "entity": return type.of ? `Entity<${type.of.name}>` : "Entity";
    case "devices": return "Devices";
    case "input": return type.of.name;
    case "event": return type.name;
    case "bodyType": return "BodyType";
    case "rayHit": return "RayHit";
    case "physicsComp": return type.purr;
    case "defined": return `Entity<${type.of.name}>`;
    }
}

/** The type as TypeScript's author would say it, in a message. */
export function spoken(type: PType): string {
    switch (type.k) {
    case "float": return "a number";
    case "int": return "an i32";
    case "bool": return "a boolean";
    case "vec2": return "a Vec2";
    case "vec3": return "a Vec3";
    case "int3": return "an Int3";
    case "quat": return "a Quat";
    case "player": return "a PlayerID";
    case "enum": return `a ${type.of.name.text} value`;
    case "void": return "nothing";
    case "shared": return type.name;
    case "geoMesh": return "a Geometry.Mesh";
    case "geoBounds": return "a Geometry.Bounds";
    case "navMesh": return "a Navigation.NavMesh";
    case "navPathStatus": return "a PathStatus";
    case "navPath": return "a Navigation.Path";
    case "navHit": return "a Navigation.Hit";
    case "navNearest": return "a Navigation.NearestPoint";
    case "chunk": return "a Chunk";
    case "audience": return "an Audience";
    case "visibilityGroup": return "a VisibilityGroup";
    case "behaviorStatus": return "a BehaviorStatus";
    case "animator": return "a PurrAnimator";
    case "animStateInfo": return "an AnimatorStateInfo";
    case "animTransitionInfo": return "an AnimatorTransitionInfo";
    case "text": return "a string";
    case "list": return `a list of ${spoken(type.of).replace(/^an? /, "")}s`;
    case "map": return "a Map";
    case "set": return "a Set";
    case "entity": return type.of ? `a ${type.of.name}` : "an entity";
    case "devices": return "the devices";
    case "input": return `a ${type.of.name}`;
    case "event": return type.of ? `a ${type.name}` : type.physics ? `a Physics${type.physics}D.${type.name}` : `an Events.${type.name}`;
    case "bodyType": return "a BodyType";
    case "rayHit": return `a Physics${type.dim}D.RayHit`;
    case "physicsComp": return `a Physics${type.dim}D.${type.name}`;
    case "defined": return `a ${type.of.name}`;
    }
}

export function sameType(a: PType, b: PType): boolean {
    if (a.k !== b.k) return false;
    if (a.k === "shared" && b.k === "shared") return a.name === b.name;
    if (a.k === "enum" && b.k === "enum") return a.of === b.of;
    if (a.k === "entity" && b.k === "entity") return a.of === b.of;
    if (a.k === "input" && b.k === "input") return a.of === b.of;
    if (a.k === "event" && b.k === "event") return a.name === b.name && a.physics === b.physics;
    if (a.k === "list" && b.k === "list") return sameType(a.of, b.of);
    if (a.k === "map" && b.k === "map") return sameType(a.key, b.key) && sameType(a.value, b.value);
    if (a.k === "set" && b.k === "set") return sameType(a.of, b.of);
    if (a.k === "rayHit" && b.k === "rayHit") return a.dim === b.dim;
    if (a.k === "physicsComp" && b.k === "physicsComp") return a.dim === b.dim && a.name === b.name;
    if (a.k === "defined" && b.k === "defined") return a.of === b.of;
    return true;
}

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
export type SimEntitySlot =
    | {
        readonly key: string;
        readonly kind: "simulated";
        readonly cls: SimClass;
        readonly node: ts.Node;
    }
    | {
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
    }
    | {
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

export function problemAt(code: string, node: ts.Node, message: string): Problem {
    const file = node.getSourceFile();
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file));
    return { code, file: file.fileName, line: line + 1, column: character + 1, message };
}

/** The JSDoc of a node, as plain lines. */
export function docOf(node: ts.Node): string {
    const docs = (node as { jsDoc?: ts.JSDoc[] }).jsDoc;
    if (!docs?.length) return "";
    return docs.map(d => (typeof d.comment === "string" ? d.comment : ts.getTextOfJSDocComment(d.comment) ?? "")).join("\n").trim();
}

/** Purr's words a TypeScript name may be: a name that is one gets a _ in Purr. */
export const KEYWORDS = new Set([
    "fail", "try", "var", "mut", "foreach", "in", "system", "component", "singleton", "event", "command", "input", "struct", "enum",
    "query", "with", "without", "default", "this", "scene", "settings", "string", "float", "int", "bool", "double",
    "long", "byte", "out", "ref", "switch", "case", "break", "continue", "return", "if", "else", "while", "for",
    "parallel", "indexed", "by", "offset", "true", "false", "null", "new", "async", "await", "void", "Entity", "World",
    "Time", "Math", "Spawn", "Owner", "Transform", "PlayerID", "Devices", "quaternion", "float2", "float3", "float4",
    "int2", "int3", "int4", "is", "as", "using", "namespace", "extern", "const", "static", "local", "view", "prefab",
    "data", "function", "match", "Random", "Debug", "Main", "Input", "Events", "Rect", "Color", "List", "Map", "Set",
    "Grid", "Text", "char", "uint", "short", "ushort", "sbyte", "ulong", "object", "private", "public", "readonly",
]);

/** A name of the TypeScript in Purr: a Purr keyword gets a _. */
export function purrWord(name: string): string {
    // Encode the escape prefix itself and the spelling of an escaped keyword too:
    // "fail", "fail_" and a user-supplied encoded spelling must stay distinct.
    if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(name) || name.startsWith("purr_") || name.startsWith("PurrEsc_")
        || (name.endsWith("_") && KEYWORDS.has(name.slice(0, -1)))) {
        return encodedName(name);
    }
    return KEYWORDS.has(name) ? `${name}_` : name;
}

function encodedName(name: string): string {
    return "PurrEsc_" + Array.from(name, c => c.codePointAt(0)!.toString(16)).join("_");
}

/** A local's or a parameter's name in Purr: a Purr keyword or a class's name gets a _. */
export function purrLocal(name: string, classes: readonly SimClass[]): string {
    if (name.endsWith("_") && classes.some(c => c.name === name.slice(0, -1))) return encodedName(name);
    return classes.some(c => c.name === name) ? `${purrWord(name)}_` : purrWord(name);
}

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
    readonly fields: readonly { readonly name: string; readonly type: PType }[];
    /** Where the lambda's text reads them: each place written as the page reads the copy (`__purrV.a0`). */
    readonly reads: readonly { readonly start: number; readonly end: number; readonly text: string }[];
}
