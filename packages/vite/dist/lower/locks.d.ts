import ts from "@typescript/typescript6";
import type { At } from "./changes.js";
import type { Outside } from "./outside.js";
export interface Lock {
    /** Where the constant's value is written. Without a `start` it's what `of` names after `end`: a static, and one taken out of another. */
    readonly start?: number;
    readonly end: number;
    readonly of: string;
    readonly parts: readonly At[];
}
/** Each constant's, by the file it's in. */
export declare function locksOf({ reads }: Outside): {
    readonly file: ts.SourceFile;
    readonly name: string;
    readonly lock: Lock;
}[];
//# sourceMappingURL=locks.d.ts.map