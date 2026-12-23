import ts from "@typescript/typescript6";
import { type Problem, type SimClass } from "./model.js";
import type { Tree } from "./tree.js";
/** A warning for each unmarked method that changes the match and that nothing in `sources` calls. */
export declare function unmarkedMethods(checker: ts.TypeChecker, all: readonly SimClass[], tree: Tree, sources: readonly ts.SourceFile[]): Problem[];
//# sourceMappingURL=unmarked.d.ts.map