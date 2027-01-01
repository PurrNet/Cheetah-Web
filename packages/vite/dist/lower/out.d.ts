import ts from "@typescript/typescript6";
import type { Effects } from "./lost.js";
/** Where a line of the Purr came from. */
export interface Origin {
    readonly file: string;
    /** 1 on. */
    readonly line: number;
    /** 1 on. */
    readonly column: number;
}
interface Cut {
    readonly lines: string[];
    readonly origins: (Origin | null)[];
    readonly own: string[];
}
export declare class Out {
    readonly lines: string[];
    /** What holds a body to account while it's lowered here (lost.ts): each line's marks are taken out of it. */
    effects: Effects | null;
    /** The lines the statement being lowered wrote itself, without those of the statements in it (Code.told). */
    own: string[] | null;
    private readonly origins;
    private readonly names;
    private readonly reasons;
    /** A line, and the TypeScript that wrote it: null for a brace or one that goes with the line before it. */
    line(indent: number, text: string, node: ts.Node | null): void;
    /** What the TypeScript calls the Purr's `purr`, which `node` declares: `Runner.move` for `Runner_move`. */
    name(purr: string, host: string, node: ts.Node): void;
    /** A generated line with no TypeScript origin (e.g. vite.config.ts settings). */
    raw(indent: number, text: string): void;
    /** How far it is, for `cut`. */
    get at(): readonly [lines: number, own: number];
    /** The lines written since it was there, taken out of it: `put` has them back. */
    cut([lines, own]: readonly [lines: number, own: number]): Cut;
    put(cut: Cut): void;
    /** `node` wrote no Purr, and should have: it is in the match no more. */
    lost(node: ts.Node): void;
    /** `node` wrote no Purr, and is right to. */
    nothing(node: ts.Node, why: string): void;
    /** What `other` marked lost, whose lines go elsewhere (into one line) or nowhere (refused). */
    takeLost(other: Out): void;
    /** The lines, with none of its marks. */
    written(): string[];
    /** `///` lines of a doc comment. */
    doc(indent: number, text: string, node: ts.Node): void;
    blank(): void;
    /** Another Out's lines, after this one's. */
    append(other: Out): void;
    /** Writes each name of the physics package's, marked till now: with its package where the game has one of that name (`taken`). `PurrTiles` is the lowering's own. */
    settle(space: string, taken: ReadonlySet<string>): void;
    text(): string;
    /** game.purr.map: where each part of the Purr came from, what the TypeScript calls it, and which of its lines are none. */
    map(): string;
}
/** Where the TypeScript of a line of the Purr is, by its map: the line's own place, or the nearest before it. */
export declare function originAt(map: string, line: number): Origin | null;
export declare function originOf(node: ts.Node): Origin;
export {};
//# sourceMappingURL=out.d.ts.map