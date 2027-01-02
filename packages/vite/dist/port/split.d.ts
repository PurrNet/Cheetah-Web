import ts from "@typescript/typescript6";
import type { Calls } from "./calls.js";
import { type Line, type Made } from "./classes.js";
import type { Edits } from "./edits.js";
import type { Note } from "./ticks.js";
export interface SplitChange {
    readonly file: ts.SourceFile;
    readonly at: number;
    readonly what: string;
    readonly why: string;
}
/** What is left, and where the line that it's about ends. */
export interface SplitNote extends Note {
    readonly to: number;
    /** The function that it's in, where the line is right as long as it only draws: a picture's size is fine in a View. */
    readonly drawn?: ts.Node;
}
export interface Split {
    readonly changes: readonly SplitChange[];
    /** What is left to do by hand, in the porter's words: where one is, the front end says nothing more. */
    readonly left: readonly SplitNote[];
    /** Lines of which another's note says all: a constructor's call of a method in which something is left. */
    readonly covered: readonly SplitNote[];
    /** Fields of which all is said, by their names and their class. */
    readonly hidden: readonly {
        readonly name: string;
        readonly one: Made;
    }[];
    /** Why one stays whole, by its first class. */
    readonly whole: ReadonlyMap<Made, Whole>;
    readonly done: readonly Line[];
    /** The name of the field that has the sprite, by the first class of its line. */
    readonly sprites: ReadonlyMap<Made, string>;
    /** What is written in files that weren't chosen, and why. */
    readonly why: ReadonlyMap<ts.SourceFile, string>;
}
/** Why a line of classes stays whole, and the class that it's for. */
export interface Whole {
    readonly one: Made;
    readonly why: string;
}
interface With {
    readonly checker: ts.TypeChecker;
    readonly calls: Calls;
    readonly editsOf: (file: ts.SourceFile) => Edits;
    /** The other classes of the match, whose lines name what is split. */
    readonly others: readonly Made[];
    readonly isWhole: (file: ts.SourceFile) => boolean;
}
export declare function split(lines: readonly Line[], given: With): Split;
export {};
//# sourceMappingURL=split.d.ts.map