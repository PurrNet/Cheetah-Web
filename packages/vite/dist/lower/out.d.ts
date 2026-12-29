import ts from "@typescript/typescript6";
/** Where a line of the Purr came from. */
export interface Origin {
    readonly file: string;
    /** 1 on. */
    readonly line: number;
    /** 1 on. */
    readonly column: number;
}
export declare class Out {
    readonly lines: string[];
    private readonly origins;
    private readonly names;
    /** A line, and the TypeScript that wrote it: null for a brace or one that goes with the line before it. */
    line(indent: number, text: string, node: ts.Node | null): void;
    /** What the TypeScript calls the Purr's `purr`, which `node` declares: `Runner.move` for `Runner_move`. */
    name(purr: string, host: string, node: ts.Node): void;
    /** A generated line with no TypeScript origin (e.g. vite.config.ts settings). */
    raw(indent: number, text: string): void;
    /** `///` lines of a doc comment. */
    doc(indent: number, text: string, node: ts.Node): void;
    blank(): void;
    /** Another Out's lines, after this one's. */
    append(other: Out): void;
    /** Writes each name of the physics package's, marked till now: with its package where the game has one of that name (`taken`). `PurrTiles` is the lowering's own. */
    settle(space: string, taken: ReadonlySet<string>): void;
    text(): string;
    /** game.purr.map: where each part of the Purr came from, and what the TypeScript calls it. */
    map(): string;
}
/** Where the TypeScript of a line of the Purr is, by its map: the line's own place, or the nearest before it. */
export declare function originAt(map: string, line: number): Origin | null;
export declare function originOf(node: ts.Node): Origin;
//# sourceMappingURL=out.d.ts.map