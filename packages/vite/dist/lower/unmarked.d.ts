import ts from "@typescript/typescript6";
import { type Problem, type SimClass, type SimMethod } from "./model.js";
import type { Tree } from "./tree.js";
/** An error for each unmarked method that changes the match and that nothing in `sources` calls. `writes`: whether one
 *  changes what the match keeps, by what the lowering found it to reach. */
export declare function unmarkedMethods(checker: ts.TypeChecker, all: readonly SimClass[], tree: Tree, sources: readonly ts.SourceFile[], writes: (m: SimMethod) => boolean): Problem[];
//# sourceMappingURL=unmarked.d.ts.map