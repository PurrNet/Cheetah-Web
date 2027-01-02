import ts from "@typescript/typescript6";
import type { Classes } from "./classes.js";
import type { Helpers } from "./helpers.js";
/** Gives each helper that changes a component it's handed that component itself, where every call hands it the entity's own. */
export declare function giveParts(checker: ts.TypeChecker, classes: Classes, helpers: Helpers): void;
//# sourceMappingURL=handed-parts.d.ts.map