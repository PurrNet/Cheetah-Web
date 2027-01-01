import ts from "@typescript/typescript6";
import type { Classes } from "./classes.js";
import { type Shown } from "./model.js";
/** The fields that are undefined where they have no value, by their type's name in the game's schema. */
export type Unset = Readonly<Record<string, readonly string[]>>;
export declare function unsetOf(checker: ts.TypeChecker, classes: Classes, shown: readonly Shown[]): Unset;
//# sourceMappingURL=unset.d.ts.map