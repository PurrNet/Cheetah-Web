import ts from "@typescript/typescript6";
import type { Calls } from "./calls.js";
import { Loops } from "./loops.js";
import type { Whole } from "./split.js";
export declare const TICKS: readonly string[];
export interface Made {
    readonly name: string;
    readonly node: ts.ClassDeclaration;
    readonly file: ts.SourceFile;
    /** The project's own class that it extends. */
    above: Made | null;
}
/** A class of the project that extends none of its own, and every one under it: simulated together, or not at all. */
export interface Line {
    readonly top: Made;
    readonly all: readonly Made[];
    /** Their own methods by the names of a tick, those with no body too. */
    readonly ticks: readonly ts.MethodDeclaration[];
}
/** Why a class stays as it is. */
export interface Stays {
    readonly made: Made;
    readonly why: string;
    /** There is something to do about it, and not only to know. */
    readonly todo: boolean;
    /** It's a plain class that the match has. */
    readonly isMatchs?: boolean;
}
export interface Chosen {
    readonly ported: readonly Line[];
    /** Those of the scripts chosen that are simulated already. */
    readonly already: readonly Line[];
    readonly stays: readonly Stays[];
    /** Those that extend an engine's object and are a thing of the game's: what may be split (split.ts). */
    readonly things: readonly Line[];
    /** Who calls a tick from inside the match's classes. */
    readonly loops: Loops;
}
export declare const a: (name: string) => string;
/** Each class of `sources`, with those of its line. */
export declare function linesOf(checker: ts.TypeChecker, sources: readonly ts.SourceFile[]): readonly Line[];
/** What split.ts did, by each class's name in its file (`keyOf`): those it made the match's, and why another stays whole. */
export interface Parted {
    readonly done: ReadonlySet<string>;
    readonly whole: ReadonlyMap<string, Whole>;
    /** The name of the field that has the sprite. */
    readonly sprites: ReadonlyMap<string, string>;
}
export declare const keyOf: (one: Made) => string;
/** `chosen`: the scripts named and those found in a folder, where one that shows things stays plain. `at`: a file's path in the project. */
export declare function choose(checker: ts.TypeChecker, lines: readonly Line[], calls: Calls, chosen: ReadonlyMap<string, "named" | "found">, at: (file: string) => string, parted?: Parted): Chosen;
//# sourceMappingURL=classes.d.ts.map