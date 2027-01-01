/**
 * What a method or a getter that says no type gives, as TypeScript has it: `area() { return this.w * this.h; }` is read as
 * `area(): number { ... }` (rewritten.ts). Those that stand in for each other give one type, as a call may run any of them.
 */
import ts from "@typescript/typescript6";
import { type Func, type LocalFunctions } from "./lifted.js";
import { type Overrides } from "./overrides.js";
type Bodied = ts.MethodDeclaration | ts.GetAccessorDeclaration;
/** What a line may call or read: one of a class or an interface, or a function outside them or made in a method. */
type Any = Bodied | ts.MethodSignature | Func;
/** Whether `type` is one that a method in the developer's file doesn't say. */
export declare function isGiven(type: ts.TypeNode): boolean;
export declare class Gives {
    private readonly checker;
    private readonly files;
    private readonly overrides;
    private readonly isRead;
    private readonly backs;
    private readonly texts;
    private readonly ones;
    private readonly nones;
    private readonly saids;
    /** Each function that is no member, which nothing stands in for. */
    private readonly alone;
    private asked;
    private readonly asks;
    /** `isRead`: whether a member of one of the files is the match's. */
    constructor(checker: ts.TypeChecker, files: ReadonlySet<ts.SourceFile>, overrides: Overrides, isRead: (f: ts.Node) => boolean);
    /** All that a call of `f` may give, where none that it may run says a type: one list for all of those. */
    back(f: ts.Node): readonly ts.Expression[] | null;
    /** The type that `f` is read with, or null where it says one, gives nothing or has none that can be written. */
    of(f: Bodied, functions: LocalFunctions): string | null;
    private find;
    /** What all that a call of `f` may run give, where none of them says it: worked out once for those. */
    private oneOf;
    /** The type that one which `f` stands in for says, or that stands in for it. */
    said(f: ts.Node): ts.TypeNode | undefined;
    private typeOf;
    /** Whether `f` says a type that never is undefined, `first(i: i32): string { return this.words[i]!; }`, and some line asks if what it gives is. */
    isOpen(f: ts.Node, functions: LocalFunctions): boolean;
    /** Whether some line asks if what `f` gives is there, where no type says that it may be missing. */
    isAsked(f: Any, functions: LocalFunctions): boolean;
    private familyOf;
    /** Whether `node` is the `!` of what such a one gives, or one with no type. */
    isLoose(node: ts.Node, functions: LocalFunctions): boolean;
    /** Whether the type that `f` says has undefined in it, or is no value's. */
    private saysNone;
    /** Whether what `f` gives is known by its lines: no type says that it may be missing. */
    private isPlain;
    /** Whether one of `family` may give what a list hasn't, `return this.words[i];`, where TypeScript's type for it doesn't say so. */
    private mayBeNone;
    private isNone;
    /** Whether the place `e`, a call or a getter's name, is one that asks if what it gives is there, or hands that on to one that does. Null where it always is. */
    isAskedAt(e: ts.Expression, functions: LocalFunctions): boolean | null;
    /** Whether the variable `made` has what may be missing, as some line asks: of another type then than TypeScript has for it. */
    isUnsure(made: ts.Node, functions: LocalFunctions): boolean;
    /** Whether `node` names such a variable where nothing asks: `t.length` after `this.show(t);`. */
    isSureOf(node: ts.Identifier, functions: LocalFunctions): boolean;
    /** What `e` calls or the getter it reads, where no type says that what it gives may be missing. */
    private made;
    /** All that may be missing and is asked about, `this.first() ?? "none"`, and where: looked for once. */
    private askedIn;
}
export {};
//# sourceMappingURL=gives.d.ts.map