import ts from "@typescript/typescript6";
import type { PType } from "./model.js";
/** Whether `node`, whose value the match has as a `type`, is never undefined nor null, in the match and in TypeScript. */
export declare function alwaysThere(checker: ts.TypeChecker, options: ts.CompilerOptions, node: ts.Expression, type: PType): boolean;
/** The declaration that `node` names where nothing says what it starts at: `hp!: i32;`, `let best!: i32;`. */
export declare function unsetAt(checker: ts.TypeChecker, options: ts.CompilerOptions, node: ts.Expression): ts.PropertyDeclaration | ts.VariableDeclaration | null;
/** Whether the constructor of the class that `field` is in sets it on a line of its own. */
export declare function setByConstructor(checker: ts.TypeChecker, field: ts.PropertyDeclaration): boolean;
/** What the match starts a `type` at, as a message says it. */
export declare function startOf(type: PType): string;
//# sourceMappingURL=always.d.ts.map