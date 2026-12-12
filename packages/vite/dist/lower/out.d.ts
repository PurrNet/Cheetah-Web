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
    readonly origins: (Origin | null)[];
    line(indent: number, text: string, node: ts.Node | null): void;
    /** A generated line with no TypeScript origin (e.g. vite.config.ts settings). */
    raw(indent: number, text: string): void;
    /** `///` lines of a doc comment. */
    doc(indent: number, text: string, node: ts.Node): void;
    blank(): void;
    /** Another Out's lines, after this one's. */
    append(other: Out): void;
    text(): string;
    private lastOrigin;
}
export declare function originOf(node: ts.Node): Origin;
//# sourceMappingURL=out.d.ts.map