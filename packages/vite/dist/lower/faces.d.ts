/** `leave?: () => void;` of an interface is read as `leave?(): void;`, as its classes have a method there. */
import ts from "@typescript/typescript6";
/** The text of `file` with that, and every other place where it was: what it's shorter by is spaces. Null where it has none. */
export declare function withMethods(file: ts.SourceFile): string | null;
//# sourceMappingURL=faces.d.ts.map