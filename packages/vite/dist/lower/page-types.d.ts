import ts from "@typescript/typescript6";
/** The match's own body where `type` is a package's: `Phaser.Physics.Arcade.Body`, `CANNON.Body`. */
export declare function bodyOf(type: ts.Type): string | null;
export declare class PageTypes {
    private readonly checker;
    private readonly own;
    private readonly match;
    /** `own`: whether a declaration is in the game's own files; `match`: whether a type is one that the match keeps. */
    constructor(checker: ts.TypeChecker, own: (declared: ts.Node) => boolean, match: (type: ts.Type) => boolean);
    /** Whether a field of `type` is this machine's: it can hold nothing but the page's objects. */
    has(type: ts.Type): boolean;
    /** What a field of `type` holds, or each of a list of them. */
    holds(type: ts.Type): Holds;
    private whose;
    /** Whether something of `type`'s is a method. */
    private does;
    /** Whether all that `type` holds is numbers, texts and such, as a vector's and a plain object's are. */
    private isData;
}
/** What this machine's field holds. */
export interface Holds {
    /** What a scene has or the scene itself, a player's key or pointer, or anything else. */
    readonly kind: "scene" | "device" | "other";
    /** The game's own class that it's one of, `Player` where that extends a sprite: the match knows it once it is simulated. */
    readonly own: string | null;
}
/** Where the page makes what a field of an object of the class `cls` holds: a model where the scene is, and anything else as the object is shown. */
export declare function madeIn({ kind }: Holds, cls: string): string;
/** What to do where the match is to have or to use what `holds` says: `otherwise`, but for an object of the game's own. */
export declare function instead({ own }: Holds, otherwise: string): string;
/** What is wrong with the use of this machine's field `name` in `by`, simulated code. */
export declare function notInMatch(by: string, name: string, holds: Holds): string;
//# sourceMappingURL=page-types.d.ts.map