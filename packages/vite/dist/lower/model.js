// The simulated classes of a TypeScript program, as the lowering reads them (notes/three/typescript.md): each class
// that extends Simulated or Input, its fields, statics and methods, and what each method is.
import ts from "@typescript/typescript6";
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
export const GEO_MESH = { k: "geoMesh" };
export const GEO_BOUNDS = { k: "geoBounds" };
export const NAV_MESH = { k: "navMesh" };
export const NAV_PATH_STATUS = { k: "navPathStatus" };
export const NAV_PATH = { k: "navPath" };
export const NAV_HIT = { k: "navHit" };
export const NAV_NEAREST = { k: "navNearest" };
export const CHUNK = { k: "chunk" };
export const AUDIENCE = { k: "audience" };
export const VISIBILITY_GROUP = { k: "visibilityGroup" };
export const BEHAVIOR_STATUS = { k: "behaviorStatus" };
export const ANIMATOR = { k: "animator" };
export const ANIM_STATE_INFO = { k: "animStateInfo" };
export const ANIM_TRANSITION_INFO = { k: "animTransitionInfo" };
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
export function sameType(a, b) {
    if (a.k !== b.k)
        return false;
    if (a.k === "shared" && b.k === "shared")
        return a.name === b.name;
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
        return a.dim === b.dim;
    if (a.k === "physicsComp" && b.k === "physicsComp")
        return a.dim === b.dim && a.name === b.name;
    if (a.k === "defined" && b.k === "defined")
        return a.of === b.of;
    return true;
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
export function purrWord(name) {
    // Encode the escape prefix itself and the spelling of an escaped keyword too:
    // "fail", "fail_" and a user-supplied encoded spelling must stay distinct.
    if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(name) || name.startsWith("purr_") || name.startsWith("PurrEsc_")
        || (name.endsWith("_") && KEYWORDS.has(name.slice(0, -1)))) {
        return encodedName(name);
    }
    return KEYWORDS.has(name) ? `${name}_` : name;
}
function encodedName(name) {
    return "PurrEsc_" + Array.from(name, c => c.codePointAt(0).toString(16)).join("_");
}
/** A local's or a parameter's name in Purr: a Purr keyword or a class's name gets a _. */
export function purrLocal(name, classes) {
    if (name.endsWith("_") && classes.some(c => c.name === name.slice(0, -1)))
        return encodedName(name);
    return classes.some(c => c.name === name) ? `${purrWord(name)}_` : purrWord(name);
}
//# sourceMappingURL=model.js.map