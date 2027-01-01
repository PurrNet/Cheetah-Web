import ts from "@typescript/typescript6";
import type { Classes } from "./classes.js";
import { type SupportLines } from "./code.js";
import { type PType } from "./model.js";
import { type Wholes } from "./wholes.js";
/** The function that reads one: `purrConst_STATS_by(string k0)`. */
export interface Table {
    readonly type: PType;
    readonly name: string;
    /** Each key as it's written, from the outside in, and what it is: `DAMAGE[by][to]` has two. */
    readonly keys: readonly {
        readonly node: ts.Expression;
        readonly type: PType;
    }[];
    readonly lines: SupportLines;
}
export declare class Tables {
    private readonly checker;
    private readonly classes;
    private readonly wholes;
    /** The functions that there are, by what they read. */
    made: Map<ts.Node, Map<string, Pick<Table, "name" | "lines">>>;
    constructor(checker: ts.TypeChecker, classes: Classes, wholes: Wholes);
    /** What reads `e`, or why the match can't. Null where `e` is no such read. `orNone`: for a key that the constant hasn't it gives null, and no zero. */
    of(e: ts.Expression, orNone?: boolean, want?: PType): Table | string | null;
    private make;
    private read;
    private stepOf;
    /** What the key of `e` is, where `e` reads a constant object by it. */
    keyAt(e: ts.ElementAccessExpression): PType | null;
    /** Whether nothing happens where `e` is worked out. */
    private isStill;
    /** What a key is in the match: a text, a whole number or an enum's member. */
    private keyOf;
    /** `if (k0 == "rat") return Stat { hp = 3 };` for each. Null where one of them is nothing that a `type` can be. */
    private arms;
    /** The key `name` of an object, as one of `type`. */
    private codeOf;
    private typed;
    /** What is written for `STATS.rat`, of `const STATS: Record<Kind, Stat>`. */
    declared(e: ts.Expression): PType | null;
    /** ...as it's written, which says i32 where TypeScript only has number: Stat of `Record<Kind, Stat>`. */
    private written;
    /** The type that is written for `e`: `STATS`'s own, or that of the field `stats` of `CONFIG`'s. */
    private nodeOf;
    /** ...for the part `e` of what `of` is written for. */
    private partNode;
    private fieldNode;
    /** What an object of the type `node` has for any key. */
    private valueNode;
    /** What to write for `const STATS = { rat: { hp: 3 }, orc: { hp: 9 } }`, whose objects have no type with a name. */
    private unnamed;
}
//# sourceMappingURL=tables.d.ts.map