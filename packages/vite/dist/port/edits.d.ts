import ts from "@typescript/typescript6";
export declare class Edits {
    readonly file: ts.SourceFile;
    readonly text: string;
    private readonly quote;
    private readonly puts;
    private readonly uses;
    /** How the file ends a line. */
    readonly newline: string;
    /** What ends a statement where the next line can't be read as more of it. */
    readonly semicolon: boolean;
    /** What the file's own text is in. */
    private own;
    /** Every name that the file has or uses, but for what is asked of something: `.update`. */
    private readonly taken;
    /** `quote`: the project's, for a file that has no text of its own. */
    constructor(file: ts.SourceFile, text: string, quote?: string);
    get any(): boolean;
    put(from: number, to: number, by: string): void;
    /** A name of the package's in this file: its own, or another where the file has one of that name. */
    use(name: string): string;
    /** One of its types, which the file imports as one. */
    type(name: string): void;
    /** The line, from 1, that what is at `pos` in the text as it was is on in the one that `done` gives. */
    line(pos: number): number;
    private named;
    /** What the file calls `name` of the package's already. */
    private imported;
    private lists;
    /** The space that the line of `at` starts with. */
    indentOf(at: number): string;
    /** `lines` first in the body `block`, each on a line of its own where the body has several. */
    first(block: ts.Block, lines: readonly string[]): void;
    /** What stands between `from` and `to` with what `write` puts there, which is none of this text's own changes then: for a line that goes elsewhere. */
    written(from: number, to: number, write: () => void): string;
    /** Takes the lines of `first` to `last` out, with what is said above them where that is theirs alone. */
    cut(first: ts.Node, last?: ts.Node): void;
    /** Takes those of a list that `goes` says out, with the commas between. */
    without(list: ts.NodeArray<ts.Node>, goes: readonly boolean[]): void;
    /** The text with every change, and what it imports for them. */
    done(): string;
    private import;
    /** Where the file's own head ends: a licence or the like, which an empty line parts from what comes after. */
    private head;
}
//# sourceMappingURL=edits.d.ts.map