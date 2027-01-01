import ts from "@typescript/typescript6";
import { type Classes } from "./classes.js";
import { type SupportLines } from "./code.js";
import { type PType, type SimStruct } from "./model.js";
import { type Constant } from "./outside.js";
import { Tables } from "./tables.js";
export interface Whole {
    readonly type: PType;
    /** `purrConst_STEPS`, `purrConst_WAVES()`, `Size { w = 2.0 }`. */
    readonly code: string;
    /** The function that gives one element, of a list that is no constant of Purr's, and the one that gives an element of that. */
    readonly each?: string;
    readonly cell?: string;
    /** The functions that say what a key of a Map has, and whether it's there. */
    readonly keyed?: {
        readonly get: string;
        readonly has: string;
    };
    /** ...how many it has. */
    readonly count?: number;
    /** What it needs beside the systems, by name. */
    readonly lines: ReadonlyMap<string, SupportLines>;
}
export declare class Wholes {
    private readonly checker;
    private readonly classes;
    private readonly said;
    private readonly constants;
    private made;
    private names;
    /** What reads an object by a key that changes. */
    readonly tables: Tables;
    constructor(checker: ts.TypeChecker, classes: Classes);
    /** Whether the name `n`, or what is read of it there, is a constant that the match has too. */
    has(n: ts.Identifier): boolean;
    /** Whether the match can have `e` whole. Asked of the page's code too, for which nothing is declared. */
    private reads;
    /** The type that what `at` is given to has, of an object: `this.fit(LIMITS)`. */
    private wanted;
    /** What `e` is, as a constant from outside or a part of one that is written as a list, an object or a vector. Null where it's none, or one that Purr can't have. */
    of(e: ts.Expression, want?: PType): Whole | null;
    private typed;
    /** The type that TypeScript worked out, with a list's for `[4, 6, 9] as const`. */
    private typeOf;
    /** Whether `type` is of `[]`, which has nothing to say of what a list holds. */
    private isEmpty;
    /** The type written for what `e` names, which says i32 where TypeScript only has number. */
    declared(e: ts.Expression): PType | null;
    private annotated;
    /** The type written for a constant: `const STEPS: i32[] = ...`, `... satisfies i32[]`. */
    typeNode({ node, start }: Constant): ts.TypeNode | undefined;
    /** ...for what is in one: `{ waves: [ ... ] as Wave[] }`. */
    saidOf(start: ts.Expression): ts.TypeNode | undefined;
    /** A constant's type as written, which may say that nothing changes it: `readonly i32[]`. */
    written(node: ts.TypeNode): PType | null;
    constant(at: ts.Expression, type: PType): string | null;
    private whole;
    private write;
    /** What the constant Map `at` has for each key, the last for one written twice. Null for an empty one and a copy. */
    private pairs;
    /** Each field of `struct` that the constant `e` has: `...RULES`. Null where it's no constant, or one of its fields is none. */
    parts(e: ts.Expression, struct: SimStruct): ReadonlyMap<string, string> | null;
    /** `purrConst_CONFIG_sizes` for CONFIG.sizes: each constant's own. */
    nameOf(e: ts.Expression, at: ts.Node, end?: string): string;
    /** Whether the number that `e` names is one of i32, which it's written as or worked out of. */
    isWhole(e: ts.Expression): boolean;
    /** Whether `e` is a whole number, or a list of those: an i32 takes them, whatever type they're written with. */
    hasWhole(e: ts.Expression): boolean;
    /** ...or is one wherever it's read: `STATS[this.kind].hp`, `wave.count` of `for (const wave of WAVES)`. */
    readsWhole(e: ts.Expression): boolean;
    /** All that the way `at` into `of` may lead to, null where that isn't known. */
    private reached;
    /** Whether `list` is `["hp", 3]`, which no list of the match can be. */
    private isMixed;
    /** Why the match can't have the constant that `e` is or is a part of, and what to write instead. Null where that's no constant's fault. */
    cannot(e: ts.Expression): string | null;
    /** Whether `e` is made of values alone, whatever has it: numbers, texts, vectors, and lists and objects of those. */
    isData(e: ts.Expression): boolean;
}
/** What a type of `LIMITS` could be called: Limits. */
export declare function typeNamed(name: string): string;
//# sourceMappingURL=wholes.d.ts.map