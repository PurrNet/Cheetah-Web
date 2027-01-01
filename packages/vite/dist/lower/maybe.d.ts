import ts from "@typescript/typescript6";
import type { PType } from "./model.js";
/** What a value that may be missing is in TypeScript where it is: "either" where its type has both, which the match can't tell apart. */
export type None = "undefined" | "null" | "either";
/** Whether a value of `type` can say by itself that there is none: a reference that names nothing. */
export declare function namesNone(type: PType): boolean;
/** `type` where a value may be missing: null where nothing the match has can say so. */
export declare function orNone(type: PType, none: None): PType | null;
/** The type of the value that may be missing, and any other type as it is. */
export declare function valueOf(type: PType): PType;
/** What `type` has beside its value: undefined, null, both, or null where it always has one. */
export declare function noneIn(type: ts.Type): None | null;
/** ...a type as it's written: `Vec3 | null`. */
export declare function noneWritten(types: readonly ts.TypeNode[]): None | null;
/** `none`, of a place that may be left out too (`aim?: Vec3 | null`). */
export declare function orUndefined(none: None | null): None;
/** What `node` is, written out: `null` or `undefined`. undefined where it's neither. */
export declare function nothing(node: ts.Expression): "null" | "undefined" | undefined;
/** How code asks for a value that is `none` where it's missing: `=== undefined`, or `== null`, which is both. */
export declare function asks(none: None, equal: boolean): string;
/** The type of what may be left out, `aim?: Vec3`: null where the match can't say so of `type`. */
export declare function leftOut(type: PType): PType | null;
//# sourceMappingURL=maybe.d.ts.map