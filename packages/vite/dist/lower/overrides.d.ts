/** Which members of the classes and interfaces stand in for each other: a call may run any of them, so they take and give the same. */
import ts from "@typescript/typescript6";
export type Overridden = ts.MethodDeclaration | ts.MethodSignature | ts.GetAccessorDeclaration | ts.PropertyDeclaration | ts.PropertySignature;
export declare class Overrides {
    private readonly checker;
    private readonly files;
    /** Every member of the files by its name, looked for once. */
    private named;
    /** Of each name that was asked for: what each member of it is one of. */
    private readonly families;
    private readonly ups;
    constructor(checker: ts.TypeChecker, files: ReadonlySet<ts.SourceFile>);
    /** `m`, and all that it stands in for or that stand in for it. */
    of(m: Overridden): ReadonlySet<Overridden>;
    /** The one of them that stands in for no other. */
    top(m: Overridden): Overridden;
    /** Those of `all`, members of one name, that stand in for each other, in one set each. */
    private familiesOf;
    private members;
    /** What the class or interface `of` is one of too: all that it extends and implements. */
    private above;
    private find;
}
//# sourceMappingURL=overrides.d.ts.map