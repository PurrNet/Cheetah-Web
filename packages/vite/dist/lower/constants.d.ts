import ts from "@typescript/typescript6";
import type { Classes } from "./classes.js";
import { type Problem, type PType, type SimPlain } from "./model.js";
export declare class Constants {
    private readonly classes;
    private readonly problems;
    private readonly matchs;
    /** `matchs`: what it gives is the match's, and not only tried. */
    constructor(classes: Classes, problems: Problem[], matchs?: boolean);
    /** Where code gives the field that starts at `node` a value it works out. */
    private elsewhere;
    /** What the fields of an object of `plain` start as, those of the classes above it first, up to `last` where it's given. */
    startsOf(plain: SimPlain, last?: SimPlain): Map<string, ts.Expression>;
    /**
     * An object of a plain class with its fields as `set` has them: Purr's literal of the ones that aren't zero, and which
     * class it is where that is one of a family. null where all are zero, or after saying which can't be.
     */
    started(plain: SimPlain, set: ReadonlyMap<string, ts.Expression>): string | null;
    /** `brain = new Machine(3)`: what its constructor sets, which for a field's start is a constant for each. null after saying why not. */
    private made;
    /**
     * A field's initializer, as Purr's default: a constant. null for the type's zero. `names`: whether a list or an object may
     * be one that is a constant outside, by its name. A field that starts at one has that one itself, which its class's constructor gives it.
     */
    constant(node: ts.Expression, type: PType, names?: boolean): string | null;
    /** The starts of a plain class's own fields as lines that set them, one without any too (`left?: i32`) where JavaScript sets it. */
    startLines(plain: SimPlain): {
        code: string;
        at: ts.Node;
    }[];
}
//# sourceMappingURL=constants.d.ts.map