import ts from "@typescript/typescript6";
/** TypeScript's errors of each file, of one program after another. */
export declare class Errors {
    private last;
    /** Those of `file` in `program`. A host of `createIncrementalCompilerHost` read its files, and one that didn't change is the last program's own. */
    in(program: ts.Program): (file: ts.SourceFile) => readonly ts.Diagnostic[];
}
//# sourceMappingURL=errors.d.ts.map