/**
 * Lines the lowering reads as others that do the same: `const { x, y } = this.at;` as `const x = this.at.x, y = this.at.y;`,
 * `[a, b] = [b, a];` as the lines that swap them, and `list.forEach(v => { ... })` as a loop. They're written before
 * anything else looks at the code, in memory alone, so what is asked of a loop or a variable is asked in one place. The page
 * keeps the file as it is, every line stays where it was, and what is said of the code is said of the developer's own (Written).
 * A class's getters, setters and `#` names are read as methods and fields so too (accessors.ts), in what the page does as well.
 * A function that a method makes is read as a method after the class's own (lifted.ts), and one outside the classes that
 * simulated code calls as `function clamp(...) { ... }`, whatever it's written as (modules.ts). An object whose type has no
 * name is one of a type that is declared at the file's end (objects.ts).
 */
import ts from "@typescript/typescript6";
import { type Said } from "./accessors.js";
/** The file's own text from `from`, or what is written in its place there. */
interface Piece {
    readonly text: string;
    readonly from: number;
    readonly own: boolean;
}
/** An expression in the developer's file, and what it's read as. */
interface Line {
    readonly of: ts.Expression;
    readonly as: readonly Piece[];
}
/** Whether the loop `node` goes over what its list had as it began, and no further. */
export declare function goesNoFurther(node: ts.ForOfStatement): boolean;
/** A `#` name in the developer's file, what it's read as, and where the class whose it is ends. */
export interface Renamed {
    readonly start: number;
    readonly end: number;
    readonly text: string;
    readonly of: number;
}
/** A file as the lowering reads it, and where each place in it is in the developer's. */
export declare class Written {
    readonly file: ts.SourceFile;
    private readonly pieces;
    private readonly lines;
    private readonly names;
    private readonly members;
    readonly renamed: readonly Renamed[];
    readonly text: string;
    private readonly starts;
    /** What `lines` are read as, the longest first, once a problem is said. */
    private said;
    /** `lines`: what is read as another that does the same, `members`: the names a setter or a `#` one is read as, each with the developer's. */
    constructor(file: ts.SourceFile, pieces: readonly Piece[], lines: readonly Line[], names: ReadonlyMap<string, string>, members: ReadonlyMap<string, string>, renamed: readonly Renamed[]);
    /** Where `at` in this text is in the developer's. */
    place(at: number): number;
    /** `said` of what is at `at` in the developer's file, with what is written there for each line and name that is only here: `list.at(-1)`, and `x` for `given1.x`. */
    named(said: string, at: number): string;
}
/** `file` is what `as` is read as. */
export declare function isReadAs(file: ts.SourceFile, as: Written): void;
/** The line of `node` in the developer's file, 1 on: a function made in a method is read elsewhere. */
export declare function lineOf(node: ts.Node): number;
/** What the lowering reads in place of the developer's files, and what it can't read so. */
export interface Rewritten {
    readonly files: Map<string, Written>;
    readonly said: readonly Said[];
}
/** What `from` and the files of `sources` they import are read as, by their names: only those that are read otherwise. */
export declare function rewritten(program: ts.Program, from: readonly ts.SourceFile[], sources: readonly ts.SourceFile[]): Rewritten;
/** `??=`, `||=` or `&&=`, which may set nothing. */
export declare function isShort(node: ts.Node): boolean;
export {};
//# sourceMappingURL=rewritten.d.ts.map