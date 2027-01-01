import ts from "@typescript/typescript6";
export declare function isAssignment(kind: ts.SyntaxKind): boolean;
export declare function skipOuter(node: ts.Expression): ts.Expression;
/** Whether a value is made of anything a call before it could have changed: a field, an element. */
export declare function readsState(node: ts.Node): boolean;
/** Whether something in it is asked with `?.`. */
export declare function holdsChain(node: ts.Node): boolean;
export declare function isEffect(node: ts.Node): boolean;
export declare class Effects {
    private readonly marked;
    /** Each one's mark: an expression that is asked twice has the same text both times. */
    private readonly marks;
    /** Those some line has. */
    private readonly came;
    /** Those an expression was made of. */
    private readonly tried;
    /** What was left out for a reason, with all that's in it. */
    private readonly excused;
    /** Lines that the effects inside the one being made wrote. */
    private nested;
    /**
     * Makes an effect's Purr by `make`, marked by `marked`. One with no place for a mark came where it wrote lines of its
     * own (`lines`: how many there are).
     */
    made<T>(node: ts.Expression, lines: () => number, make: () => T, marked: (made: T, mark: (...texts: string[]) => string[]) => T): T;
    /** `texts`, which are `node`'s Purr, with its mark: inside its parentheses or its `++`, where it is at no end of the text. */
    private mark;
    /** `text` without the marks in it, whose effects came out. */
    out(text: string): string;
    /** `node`, which the code that read it wrote by itself, with no text of its own to carry a mark. */
    wrote(node: ts.Node): void;
    excuse(node: ts.Node): void;
    /** The effect that a statement is: what it wrote is that one's, where no expression was made of it. */
    wroteWith(statement: ts.Node): void;
    /**
     * The calls of the statement `of` that were written by code that reads them itself, with no text of their own to
     * carry a mark: each is in the statement's `own` lines by its name, as often as it's called.
     */
    wroteByName(of: ts.Node, own: readonly string[]): void;
    /** Each effect in `body` that came to nothing, those in its functions too. `asks`: whether one does nothing. */
    lost(body: ts.Node, asks: (node: ts.Node) => boolean): ts.Node[];
}
//# sourceMappingURL=lost.d.ts.map