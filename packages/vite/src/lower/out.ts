// The Purr the lowering writes, a line at a time, each line knowing the TypeScript it came from: purr's errors in the
// generated file are said at the TypeScript's line.

import ts from "@typescript/typescript6";

/** Where a line of the Purr came from. */
export interface Origin {
    readonly file: string;
    /** 1 on. */
    readonly line: number;
    /** 1 on. */
    readonly column: number;
}

export class Out {
    readonly lines: string[] = [];
    readonly origins: (Origin | null)[] = [];

    line(indent: number, text: string, node: ts.Node | null): void {
        this.lines.push("    ".repeat(indent) + text);
        this.origins.push(node ? originOf(node) : this.lastOrigin());
    }

    /** A generated line with no TypeScript origin (e.g. vite.config.ts settings). */
    raw(indent: number, text: string): void {
        this.lines.push("    ".repeat(indent) + text);
        this.origins.push(null);
    }

    /** `///` lines of a doc comment. */
    doc(indent: number, text: string, node: ts.Node): void {
        if (!text) return;
        for (const line of text.split(/\r?\n/)) this.line(indent, `///${line ? " " + line : ""}`, node);
    }

    blank(): void {
        this.lines.push("");
        this.origins.push(null);
    }

    /** Another Out's lines, after this one's. */
    append(other: Out): void {
        this.lines.push(...other.lines);
        this.origins.push(...other.origins);
    }

    text(): string {
        return this.lines.join("\n") + "\n";
    }

    private lastOrigin(): Origin | null {
        for (let i = this.origins.length - 1; i >= 0; i--) if (this.origins[i]) return this.origins[i]!;
        return null;
    }
}

export function originOf(node: ts.Node): Origin {
    const file = node.getSourceFile();
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file));
    return { file: file.fileName, line: line + 1, column: character + 1 };
}
