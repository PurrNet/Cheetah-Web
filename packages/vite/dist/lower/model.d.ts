import ts from "@typescript/typescript6";
/** A type the match holds. */
export type PType = {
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
    readonly k: "quat";
} | {
    readonly k: "player";
} | {
    readonly k: "void";
}
/** Text: TypeScript's string, Purr's. */
 | {
    readonly k: "text";
}
/** A list, TypeScript's `T[]`: a value the match copies where TypeScript would share it. */
 | {
    readonly k: "list";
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
/** An event: one of Events' (`of` null) or a class that extends MatchEvent. */
 | {
    readonly k: "event";
    readonly name: string;
    readonly of: SimClass | null;
};
export declare const FLOAT: PType;
export declare const INT: PType;
export declare const BOOL: PType;
export declare const VEC2: PType;
export declare const VEC3: PType;
export declare const QUAT: PType;
export declare const PLAYER: PType;
export declare const VOID: PType;
export declare const TEXT: PType;
/** The type as Purr writes it. */
export declare function purrType(type: PType): string;
/** The type as TypeScript's author would say it, in a message. */
export declare function spoken(type: PType): string;
export declare function sameType(a: PType, b: PType): boolean;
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