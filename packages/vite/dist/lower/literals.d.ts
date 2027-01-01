import ts from "@typescript/typescript6";
import { type PType } from "./model.js";
/** Whether all that `type` can be is of `flags`. */
export declare function isAll(type: ts.Type, flags: ts.TypeFlags): boolean;
/** What the list that `type` writes holds: `i32[]`, `readonly i32[]`, `ReadonlyArray<i32>`. */
export declare function listed(type: ts.TypeNode): ts.TypeNode | undefined;
/** What the match keeps one of `type`'s values as. Undefined where not all of them are of one kind. `enumOf`: the enum that a member's symbol is of. */
export declare function literalType(type: ts.Type, enumOf: (symbol: ts.Symbol | undefined) => PType | undefined): PType | undefined;
//# sourceMappingURL=literals.d.ts.map