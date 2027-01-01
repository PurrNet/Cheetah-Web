import ts from "@typescript/typescript6";
import { type Problem } from "./model.js";
/** The members of `file`'s classes that `Simulated` has already. */
export declare class Taken {
    readonly problems: readonly Problem[];
    /** Where each is, and the name of each class with one. */
    private readonly members;
    private readonly classes;
    /** Where TypeScript says that one isn't what the class above has. */
    private readonly at;
    /** `errors`: TypeScript's own of the file. */
    constructor(checker: ts.TypeChecker, file: ts.SourceFile, errors: readonly ts.Diagnostic[]);
    /** Whether `error` is TypeScript's own word for one of these. */
    says(error: ts.Diagnostic): boolean;
    private of;
}
/** Whether `node` is a method with a mark, which the match calls. */
export declare const isMarked: (node: ts.Node | undefined) => node is ts.MethodDeclaration;
/** What a member of `cls` is refused with whose name `Simulated` has. */
export declare const takenSaid: (name: string, cls: string | undefined) => string;
/** Each member a class declares itself, its constructor's parameters that are fields too. */
export declare function ownMembers(cls: ts.ClassLikeDeclaration): {
    readonly name: ts.Identifier;
    readonly isStatic: boolean;
}[];
//# sourceMappingURL=taken.d.ts.map