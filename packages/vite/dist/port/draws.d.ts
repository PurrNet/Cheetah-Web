import ts from "@typescript/typescript6";
/** What a line changes of an object of the page's. */
export interface Drawn {
    /** What is read of the object where the line starts: `this.mesh` of `this.mesh.material.color.set(1)`. */
    readonly root: ts.Expression;
    /** What is named of it first: `material`. Null for the object itself: `this.pop()`. */
    readonly first: string | null;
    /** What else has another value after it, by the object's own names. */
    readonly sets: readonly string[];
    /** A sound or a shake, which nobody reads back. */
    readonly once: boolean;
    /** It moves, turns or sizes the object. */
    readonly moves: boolean;
    /** What the line hands over. */
    readonly given: readonly ts.Expression[];
}
/** `e` without what only its type says: `(this.mesh.material as MeshBasicMaterial)`. */
export declare const bare: (e: ts.Expression) => ts.Expression;
export declare class Draws {
    private readonly checker;
    private readonly above;
    constructor(checker: ts.TypeChecker);
    /** What `e`, a line by itself, draws. Null where it's none of these. */
    of(e: ts.Expression): Drawn | null;
    /** What the line that sets `to`, or calls it, draws: by the first name on the way there that is listed. */
    private changed;
    /** What is listed of `link.name` for the class of `link`'s object. */
    private listed;
    /** The class of `type`, and all that it extends. */
    private names;
    /** Whether `at` is a field of one of the project's own classes: where an object of the page's is kept. */
    private isHeld;
    /** Whether `type` is one of the page's: of the browser or an engine, a class of the project's that extends one, or a list of those. */
    isPages(type: ts.Type): boolean;
}
//# sourceMappingURL=draws.d.ts.map