/**
 * Functions outside the classes that simulated code calls: `clamp(3)`, `Utils.clamp(3)` of a module, `Tools.half(3)` of a
 * constant object, and a static method of a class that the match keeps none of. Each is a function of the match's own, and
 * stays the page's too. One that uses the page can't be, and one that no simulated code calls isn't looked at.
 */
import ts from "@typescript/typescript6";
import { type Func } from "./lifted.js";
/** One of them: as the lowering reads it (rewritten.ts), a `function` or a method. */
export type Outer = Func | ts.MethodDeclaration;
export declare class ModuleFunctions {
    private readonly checker;
    private readonly sources;
    private readonly known;
    private used;
    /** `sources`: every file of the project's own. */
    constructor(checker: ts.TypeChecker, sources: readonly ts.SourceFile[]);
    /** The function outside the classes that `e` names: `clamp`, `Utils.clamp`. Null for anything else, a method of an object's too. */
    of(e: ts.Node): Outer | null;
    /** ...that the call `e` runs. */
    called(e: ts.Node): Outer | null;
    private find;
    private functionAt;
    /** Whether `cls` extends one of the framework's, whose static methods are the match's as they are. */
    private isFrameworks;
    /** What `this` is in the function `f` outside the classes: `Tools` of `Tools.half(3)`, or null where that isn't always the same. */
    selfOf(f: Outer): string | null;
    /** Every field that a line gives something, looked for once. */
    private given;
    /** Whether any line gives the place `symbol` another function. */
    private isSet;
    /** Those that the classes in `files` call, and those that these call. */
    reached(files: Iterable<ts.SourceFile>): ReadonlySet<Outer>;
    /** What any function outside the functions is named, or imported as. */
    private names;
    /** Whether all that calls `f` sees it as it's written, and not by a type that its place says: `const Tools: Record<string, Work> = { ... }`. */
    isSeen(f: Outer): boolean;
    /** Where any code names `f`, but for what imports it: `Utils.clamp` where that is how. */
    uses(f: Outer): readonly ts.Expression[];
}
/** The function that `e` is. */
export declare function functionIn(e: ts.Expression): ts.ArrowFunction | ts.FunctionExpression | null;
/** Whether `line` is a file's or a namespace's own. */
export declare function isOutside(line: ts.Node): boolean;
//# sourceMappingURL=modules.d.ts.map