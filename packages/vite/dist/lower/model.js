// The simulated classes of a TypeScript program, as the lowering reads them: each class
// that extends Simulated or Input, its fields, statics and methods, and what each method is.
import ts from "@typescript/typescript6";
import { BUILTIN, ENGINE, GENERIC, LEADING, WORDS } from "./words.g.js";
/** A type the match holds. */
/**
 * Goes before each name of the physics package's that the lowering writes, so that a game's own `Hit` or `Box` isn't
 * taken for it: Out.settle writes the name alone, or with its package where the game has one of that name.
 */
export const PACKAGE = "purrPackage__";
export const OWN_ENUMS = {
    navPathStatus: { said: "PathStatus", purr: "Navigation.PathStatus", names: { Complete: "Complete", Partial: "Partial", Invalid: "Invalid" } },
    navAvoidance: {
        said: "ObstacleAvoidanceType", purr: "Navigation.Avoidance",
        names: {
            NoObstacleAvoidance: "None", LowQualityObstacleAvoidance: "Low", MedQualityObstacleAvoidance: "Medium", GoodQualityObstacleAvoidance: "Good",
            HighQualityObstacleAvoidance: "High",
        },
    },
    navObstacleShape: { said: "NavMeshObstacleShape", purr: "Navigation.ObstacleShape", names: { Box: "Box", Capsule: "Round" } },
    behaviorStatus: { said: "BehaviorStatus", purr: "BehaviorTrees.Status", names: { Running: "Running", Success: "Success", Failure: "Failure" } },
};
/** The enum of @purrnet/cheetah's that `type` is, or undefined. */
export function ownEnum(type) {
    return Object.hasOwn(OWN_ENUMS, type.k) ? OWN_ENUMS[type.k] : undefined;
}
/** Whether `type` is an enum: the game's own, or one of @purrnet/cheetah's. */
export function isEnum(type) {
    return type.k === "enum" || Object.hasOwn(OWN_ENUMS, type.k);
}
/** The enum that is called `name`, as ownName has it. */
export function ownEnumNamed(name) {
    if (name === "NavPathStatus")
        name = "PathStatus"; // (What navigation.ts calls it)
    const said = name?.replace(/^Navigation\./, "");
    const k = Object.keys(OWN_ENUMS).find(k => OWN_ENUMS[k].said === said);
    return k && { k };
}
/** An enum's names, as a message lists them. */
export function ownEnumNames({ names }) {
    return Object.keys(names).join(", ").replace(/, ([^,]*)$/, " or $1");
}
export const FLOAT = { k: "float" };
export const INT = { k: "int" };
export const BOOL = { k: "bool" };
export const VEC2 = { k: "vec2" };
export const VEC3 = { k: "vec3" };
export const INT3 = { k: "int3" };
export const QUAT = { k: "quat" };
export const PLAYER = { k: "player" };
export const VOID = { k: "void" };
export const TEXT = { k: "text" };
export const BODY_TYPE = { k: "bodyType" };
export const CAR_DRIVE = { k: "carDrive" };
export const GEO_MESH = { k: "geoMesh" };
export const GEO_BOUNDS = { k: "geoBounds" };
export const NAV_MESH = { k: "navMesh" };
export const NAV_PATH_STATUS = { k: "navPathStatus" };
export const NAV_AVOIDANCE = { k: "navAvoidance" };
export const NAV_OBSTACLE_SHAPE = { k: "navObstacleShape" };
export const NAV_PATH = { k: "navPath" };
export const NAV_HIT = { k: "navHit" };
export const NAV_NEAREST = { k: "navNearest" };
export const NAV_GROUND = { k: "navGround" };
export const OBSTACLE_SETTINGS = { k: "obstacleSettings" };
export const LINK_SETTINGS = { k: "linkSettings" };
export const LINK_DATA = { k: "linkData" };
export const CHUNK = { k: "chunk" };
export const AUDIENCE = { k: "audience" };
export const VISIBILITY_GROUP = { k: "visibilityGroup" };
export const BEHAVIOR_STATUS = { k: "behaviorStatus" };
export const ANIMATOR = { k: "animator" };
export const ANIM_STATE_INFO = { k: "animStateInfo" };
export const ANIM_TRANSITION_INFO = { k: "animTransitionInfo" };
export const PLAYER_CAMERA = { k: "playerCamera" };
export const WHEEL = { k: "wheel" };
export const NAV = { agent: { k: "agent" }, obstacle: { k: "obstacle" }, link: { k: "link" } };
/** Whether a value of `type` is an agent, an obstacle or a link. */
export function isNav(type) {
    return isNavKind(type.k);
}
export function isNavKind(kind) {
    return kind !== undefined && Object.hasOwn(NAV, kind);
}
/** A Map or Set key type as Purr writes it (entities are plain `Entity`, not `Entity<T>`). */
export function purrKeyType(type) {
    return type.k === "entity" || type.k === "defined" ? "Entity" : purrType(type);
}
/** The type as Purr writes it. */
export function purrType(type) {
    switch (type.k) {
        case "float": return "float";
        case "int": return "int";
        case "bool": return "bool";
        case "vec2": return "float2";
        case "vec3": return "float3";
        case "int3": return "int3";
        case "quat": return "quaternion";
        case "player": return "PlayerID";
        case "enum": return purrTypeName(type.of.name.text);
        case "void": return "void";
        case "shared": return type.name;
        case "struct": return type.of.name;
        case "geoMesh": return "Geometry.Mesh";
        case "geoBounds": return "Geometry.Bounds";
        case "navMesh": return "Navigation.NavMesh";
        case "navPathStatus":
        case "navAvoidance":
        case "navObstacleShape":
        case "behaviorStatus": return OWN_ENUMS[type.k].purr;
        case "navPath": return "PurrNavPath";
        case "navHit": return "PurrNavHit";
        case "navNearest": return "PurrNavNearest";
        case "navGround": return "PurrNavGround";
        case "obstacleSettings": return "Navigation.Obstacle";
        case "linkSettings": return "Navigation.LinkInfo";
        case "linkData": return "PurrLinkData";
        case "chunk": return "Chunks.Chunk";
        case "audience": return "Audience";
        case "visibilityGroup": return "VisibilityGroup";
        case "animator": return "Animator.Animated";
        case "animStateInfo": return "Animator.StateInfo";
        case "animTransitionInfo": return "Animator.TransitionInfo";
        case "text": return "string";
        case "list": return `List<${purrType(type.of)}>`;
        case "map": return `Map<${purrKeyType(type.key)}, ${purrType(type.value)}>`;
        case "set": return `Set<${purrKeyType(type.of)}>`;
        case "entity": return type.of ? `Entity<${type.of.name}>` : "Entity";
        case "devices": return "Devices";
        case "camera":
        case "screen": return "PurrPageCamera";
        case "ray": return "PurrRay";
        case "playerCamera": return "PurrPlayerCamera";
        case "input": return type.of.name;
        case "event": return type.physics ? PACKAGE + type.name : type.name;
        case "bodyType": return `${PACKAGE}BodyType`;
        case "carDrive": return "Box3D.CarDrive";
        case "rayHit": return type.wheel ? "Box3D.WheelGround" : `${PACKAGE}RayHit`;
        case "physicsComp": return PACKAGE + type.purr;
        case "wheel": return "Entity<Box3D.Wheel>";
        case "agent": return "Entity<Navigation.Agent>";
        case "obstacle": return "Entity<Navigation.Obstacle>";
        case "link": return "Entity<Navigation.Link>";
        case "defined": return `Entity<${type.of.name}>`;
        case "maybe": return `${purrType(type.of)}?`;
    }
}
/** The type as TypeScript's author would say it, in a message. */
export function spoken(type) {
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
        case "struct": return articled(type.of.said);
        case "geoMesh": return "a Geometry.Mesh";
        case "geoBounds": return "a Geometry.Bounds";
        case "navMesh": return "a Navigation.NavMesh";
        case "navPathStatus":
        case "navAvoidance":
        case "navObstacleShape":
        case "behaviorStatus": return articled(OWN_ENUMS[type.k].said);
        case "navPath": return "a Navigation.Path";
        case "navHit": return "a Navigation.Hit";
        case "navNearest": return "a Navigation.NearestPoint";
        case "navGround": return "a Navigation.GroundPoint";
        case "obstacleSettings": return "an obstacle's settings";
        case "linkSettings": return "a link's settings";
        case "linkData": return "an OffMeshLinkData";
        case "chunk": return "a Chunk";
        case "audience": return "an Audience";
        case "visibilityGroup": return "a VisibilityGroup";
        case "animator": return "a PurrAnimator";
        case "animStateInfo": return "an AnimatorStateInfo";
        case "animTransitionInfo": return "an AnimatorTransitionInfo";
        case "text": return "a string";
        case "list": return `a list of ${type.of.k === "linkSettings" ? "links' settings" : `${spoken(type.of).replace(/^an? /, "")}s`}`;
        case "map": return "a Map";
        case "set": return "a Set";
        case "entity": return type.of ? `a ${type.of.name}` : "an entity";
        case "devices": return "the devices";
        case "camera": return "the camera";
        case "screen": return "the screen";
        case "ray": return "a Ray";
        case "playerCamera": return "a PlayerCamera";
        case "input": return `a ${type.of.name}`;
        case "event": return type.of ? `a ${type.name}` : type.physics ? `a Physics${type.physics}D.${type.name}` : `an Events.${type.name}`;
        case "bodyType": return "a BodyType";
        case "carDrive": return "a Physics3D.CarDrive";
        case "rayHit": return `a Physics${type.dim}D.${type.wheel ? "WheelHit" : "RayHit"}`;
        case "physicsComp": return `a Physics${type.dim}D.${type.name}`;
        case "wheel": return "a Physics3D.WheelCollider";
        case "agent": return "a PurrNavMeshAgent";
        case "obstacle": return "a PurrNavMeshObstacle";
        case "link": return "a PurrNavMeshLink";
        case "defined": return `a ${type.of.name}`;
        case "maybe": return `${spoken(type.of)} or ${type.none === "undefined" ? "undefined" : "null"}`;
    }
}
/** A name with its article: a Cell, an Input. */
export function articled(name) {
    return `${/^[AEIOUaeiou]/.test(name) ? "an" : "a"} ${name}`;
}
export function sameType(a, b) {
    if (a.k !== b.k)
        return false;
    if (a.k === "shared" && b.k === "shared")
        return a.name === b.name;
    if (a.k === "struct" && b.k === "struct")
        return a.of === b.of;
    if (a.k === "enum" && b.k === "enum")
        return a.of === b.of;
    if (a.k === "entity" && b.k === "entity")
        return a.of === b.of;
    if (a.k === "input" && b.k === "input")
        return a.of === b.of;
    if (a.k === "event" && b.k === "event")
        return a.name === b.name && a.physics === b.physics;
    if (a.k === "list" && b.k === "list")
        return sameType(a.of, b.of);
    if (a.k === "map" && b.k === "map")
        return sameType(a.key, b.key) && sameType(a.value, b.value);
    if (a.k === "set" && b.k === "set")
        return sameType(a.of, b.of);
    if (a.k === "rayHit" && b.k === "rayHit")
        return a.dim === b.dim && a.wheel === b.wheel;
    if (a.k === "physicsComp" && b.k === "physicsComp")
        return a.dim === b.dim && a.name === b.name;
    if (a.k === "defined" && b.k === "defined")
        return a.of === b.of;
    if (a.k === "maybe" && b.k === "maybe")
        return sameType(a.of, b.of);
    return true;
}
/** Whether two fields of these are the same in all that a class sees of them: a value that may be null is no other's that may be undefined. */
export function sameKept(a, b) {
    return sameType(a, b) && (a.k !== "maybe" || b.k !== "maybe" || a.none === b.none);
}
/** Whether a wheel, an agent, an obstacle or a link is anywhere in `type`, and which: what the match can't keep, since a method asks for its own and has another's from its entity. */
export function holdsPart(type) {
    switch (type.k) {
        case "wheel":
        case "agent":
        case "obstacle":
        case "link": return type.k;
        case "list":
        case "set": return holdsPart(type.of);
        case "map": return holdsPart(type.key) ?? holdsPart(type.value);
        default: return null;
    }
}
/**
 * Whether a value of `type` holds text or a container, itself or in a struct's field: what purr changes whole in a
 * list's element, and what an input can't hold. `shared`: a shared library's structs' fields (Shared.fields).
 */
export function holdsText(type, shared) {
    switch (type.k) {
        case "text":
        case "list":
        case "map":
        case "set":
        case "geoMesh":
        case "navMesh":
        case "navPath":
        case "linkSettings": return true;
        case "struct": return type.of.fields.some(f => holdsText(f.type, shared));
        case "maybe": return holdsText(type.of, shared);
        case "shared": {
            for (const [field, of] of shared)
                if (field.startsWith(type.name + ".") && holdsText(of, shared))
                    return true;
            return false;
        }
        default: return false;
    }
}
/** What a `@viewCall` method's event carries, as a View's does. */
export const CARRIED = ["float", "int", "bool", "vec2", "vec3", "quat", "player", "enum", "entity", "text", "list", "map", "set",
    "struct", ...Object.keys(OWN_ENUMS)];
/**
 * A `@viewCall` method's event in Purr, PurrShown_Knight_c0, and its number: its place among its class's own. (A
 * View's lambda is PurrShown_Knight_0: no name of one is another's.)
 */
export function viewCallEvent(method) {
    const root = viewCallRoot(method);
    const line = root.owner.methods.filter(m => m.kind === "viewCall" && viewCallRoot(m) === m).indexOf(root);
    return { event: `PurrShown_${root.owner.name}_c${line}`, line };
}
/** The `@viewCall` method a call of `method` sends for: the one that has the mark, where `method` overrides it. */
export function viewCallRoot(method) {
    let root = method;
    for (let at = method.owner.base; at; at = at.base) {
        const above = at.methods.find(m => m.name === method.name && m.kind === "viewCall");
        if (above)
            root = above;
    }
    return root;
}
/**
 * Whether what a handler hears is said to the match and not to one entity, so that each entity it's of hears it, which
 * purrc's `[Each]` does. A static method that takes no component is of none, and runs once.
 */
export function heardByEach(method) {
    if (method.kind !== "on" || method.isStatic && !method.params.some(p => p.component))
        return false;
    return !!method.eventChunk || method.event === "PlayerJoined" || method.event === "PlayerLeft" || !!method.changedField?.isStatic;
}
/** The entity's agent, its obstacle or its link, as defineEntity has it. */
export function isNavSlot(slot) {
    return isNavKind(slot.kind);
}
export function navSlot(slots, kind) {
    return slots.find((s) => s.kind === kind);
}
/** A method as the code names it: `Unit.tick`, and `clamp` of a file's own. */
export function shownName({ owner, name }) {
    return owner.isModule && ts.isSourceFile(owner.node) ? name : `${owner.name}.${name}`;
}
export function problemAt(code, node, message) {
    const file = node.getSourceFile();
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file));
    return { code, file: file.fileName, line: line + 1, column: character + 1, message };
}
/** The JSDoc of a node, as plain lines. */
export function docOf(node) {
    const docs = node.jsDoc;
    if (!docs?.length)
        return "";
    return docs.map(d => (typeof d.comment === "string" ? d.comment : ts.getTextOfJSDocComment(d.comment) ?? "")).join("\n").trim();
}
// A name a developer gave, as Purr has it (words.g.ts). Purr takes any ASCII
// identifier: one of its words is `@fail`, which it, its schema and its messages call `fail`. What the language has
// built in shares its names with types and locals, which get a _ there.
/** What a type or a local can't be called: Purr's built-in types and groups, and what every match declares. */
export function isBuiltin(name) {
    return BUILTIN.has(name) || GENERIC.has(name) || ENGINE.has(name) || name === "Main";
}
/** A field's or an enum member's name in Purr. */
export function purrWord(name) {
    // The prefix of an encoded name is encoded too, so that no two names come out the same
    if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(name) || name.startsWith("purr_") || name.startsWith("PurrEsc_"))
        return encodedName(name);
    return WORDS.has(name) ? `@${name}` : name;
}
/**
 * The names of the functions Purr is given. Purr has them all in one place, where a class's method is Unit_tick: Unit's
 * tick_all and Unit_tick's all would be one name, and a call of either would run whichever Purr found.
 */
export class FunctionNames {
    classes;
    given = new Map();
    constructor(classes) {
        this.classes = classes;
    }
    /** The function's name, the same for the same `of`, which says whose it is: `wanted`, with a _ for each other that has it. */
    of(wanted, of) {
        while ((this.given.get(wanted) ?? of) !== of || this.classes.some(c => c.name === wanted || c.staticsName === wanted))
            wanted += "_";
        this.given.set(wanted, of);
        return wanted;
    }
    /** A class's method's. */
    method(cls, name, isStatic) {
        return this.of(`${cls.name}_${name}`, `${cls.name}.${isStatic ? "static " : ""}${name}`);
    }
}
function encodedName(name) {
    return "PurrEsc_" + Array.from(name, c => c.codePointAt(0).toString(16)).join("_");
}
/** `name` where `taken` is what it can't be: with a _, and one that has the _ already is encoded. */
function besides(name, taken) {
    if (name.endsWith("_") && taken(name.slice(0, -1)))
        return encodedName(name);
    return taken(name) ? `${name}_` : purrWord(name);
}
/** An enum's name in Purr. */
export function purrTypeName(name) {
    return LEADING.has(name) ? `@${name}` : besides(name, isBuiltin);
}
/** A local's or a parameter's name in Purr, which isn't a class's either. */
export function purrLocal(name, classes) {
    return besides(name, n => isBuiltin(n) || classes.some(c => c.name === n));
}
/** A name of the Purr as its schema has it: without the @ of one that's a word. */
export function schemaName(purr) {
    return purr.replace(/^@/, "");
}
//# sourceMappingURL=model.js.map