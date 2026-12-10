// The simulated classes of a TypeScript program, as the lowering reads them (notes/three/typescript.md): each class
// that extends Simulated or Input, its fields, statics and methods, and what each method is.

import ts from "@typescript/typescript6";

/** A type the match holds. */
export type PType =
    | { readonly k: "float" }
    | { readonly k: "int" }
    | { readonly k: "bool" }
    | { readonly k: "vec2" }
    | { readonly k: "vec3" }
    | { readonly k: "quat" }
    | { readonly k: "player" }
    | { readonly k: "void" }
    /** Text: TypeScript's string, Purr's. */
    | { readonly k: "text" }
    /** A list, TypeScript's `T[]`: a value the match copies where TypeScript would share it. */
    | { readonly k: "list"; readonly of: PType }
    | { readonly k: "entity"; readonly of: SimClass | null }
    | { readonly k: "devices" }
    | { readonly k: "input"; readonly of: SimClass }
    /** An event: one of Events' (`of` null) or a class that extends MatchEvent. */
    | { readonly k: "event"; readonly name: string; readonly of: SimClass | null };

export const FLOAT: PType = { k: "float" };
export const INT: PType = { k: "int" };
export const BOOL: PType = { k: "bool" };
export const VEC2: PType = { k: "vec2" };
export const VEC3: PType = { k: "vec3" };
export const QUAT: PType = { k: "quat" };
export const PLAYER: PType = { k: "player" };
export const VOID: PType = { k: "void" };
export const TEXT: PType = { k: "text" };

/** The type as Purr writes it. */
export function purrType(type: PType): string {
    switch (type.k) {
    case "float": return "float";
    case "int": return "int";
    case "bool": return "bool";
    case "vec2": return "float2";
    case "vec3": return "float3";
    case "quat": return "quaternion";
    case "player": return "PlayerID";
    case "void": return "void";
    case "text": return "string";
    case "list": return `List<${purrType(type.of)}>`;
    case "entity": return type.of ? `Entity<${type.of.name}>` : "Entity";
    case "devices": return "Devices";
    case "input": return type.of.name;
    case "event": return type.name;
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
    case "quat": return "a Quat";
    case "player": return "a PlayerID";
    case "void": return "nothing";
    case "text": return "a string";
    case "list": return `a list of ${spoken(type.of).replace(/^an? /, "")}s`;
    case "entity": return type.of ? `a ${type.of.name}` : "an entity";
    case "devices": return "the devices";
    case "input": return `a ${type.of.name}`;
    case "event": return type.of ? `a ${type.name}` : `an Events.${type.name}`;
    }
}

export function sameType(a: PType, b: PType): boolean {
    if (a.k !== b.k) return false;
    if (a.k === "entity" && b.k === "entity") return a.of === b.of;
    if (a.k === "input" && b.k === "input") return a.of === b.of;
    if (a.k === "event" && b.k === "event") return a.name === b.name;
    if (a.k === "list" && b.k === "list") return sameType(a.of, b.of);
    return true;
}

export interface SimField {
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
}

export interface SimMethod {
    readonly name: string;
    readonly node: ts.MethodDeclaration;
    readonly owner: SimClass;
    readonly kind: MethodKind;
    readonly isStatic: boolean;
    /** `@on(...)`'s event, by its name in Purr: Events.X's X, or the event class's name. */
    readonly event: string | null;
    /** `@on(Hit)`'s class, for an event of the game's own. */
    readonly eventOf: SimClass | null;
    /** `@on(...) @local @verified`: heard once the server confirmed the event's tick. */
    readonly verified: boolean;
    readonly params: readonly SimParam[];
    /** A command's `sender?: Sender`. */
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

export interface SimClass {
    readonly name: string;
    readonly kind: "simulated" | "input" | "event";
    readonly node: ts.ClassDeclaration;
    readonly file: ts.SourceFile;
    readonly doc: string;
    readonly fields: SimField[];
    readonly statics: SimField[];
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
    "var", "mut", "foreach", "in", "system", "component", "singleton", "event", "command", "input", "struct", "enum",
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
    return KEYWORDS.has(name) ? `${name}_` : name;
}

/** A local's or a parameter's name in Purr: a Purr keyword or a class's name gets a _. */
export function purrLocal(name: string, classes: readonly SimClass[]): string {
    return KEYWORDS.has(name) || classes.some(c => c.name === name) ? `${name}_` : name;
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
