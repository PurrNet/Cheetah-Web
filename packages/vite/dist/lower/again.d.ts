import ts from "@typescript/typescript6";
import type { PType, SimClass, SimField, SimPlain } from "./model.js";
/** `checker`, with one symbol for a field that several classes of a line declare: the one of the class highest up. */
export declare function oneField(checker: ts.TypeChecker): ts.TypeChecker;
/** The field `name` of the nearest class above `cls` that has one, whatever it is there. */
export declare function fieldAbove(cls: SimClass, name: string): {
    readonly owner: SimClass;
    readonly field: SimField | undefined;
    readonly isLocal: boolean;
} | null;
/** What the field `name` is in the classes above `plain`, which one struct holds with it. */
export declare function typeAbove(plain: SimPlain, name: string): PType | undefined;
/** Whether the start that `node` gives a field of `cls`'s objects is worked out as each is made. */
export declare function isWorked(cls: SimClass | undefined, node: ts.PropertyDeclaration): boolean;
/** Whether a field that is `held` may be declared again as `own`: the same, or a class under the one it is. TypeScript then knows which at each use. */
export declare function isNarrower(own: PType, held: PType): boolean;
//# sourceMappingURL=again.d.ts.map