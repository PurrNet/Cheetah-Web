import ts from "@typescript/typescript6";
import type { Calls } from "./calls.js";
import type { Edits } from "./edits.js";
import type { Note } from "./ticks.js";
/** Lines that follow one another and go in one View. */
export interface View {
    readonly lines: readonly ts.Statement[];
    /** Nothing asks before it: it runs in every tick. */
    readonly always: boolean;
}
export declare class Views {
    private readonly checker;
    private readonly calls;
    private readonly ticks;
    private readonly ours;
    private readonly without;
    private readonly whole;
    private readonly parted;
    private readonly draws;
    /** What the match runs: the ticks, and what they call. */
    private readonly runs;
    private readonly does;
    /** Functions that only draw and have a View of their own, as a line that calls them can't be in one. */
    private readonly own;
    private readonly calm;
    /** Where what the match runs names each thing, but for what is in a View or a constructor. */
    private readonly names;
    /** The page's objects that are a part of another: `this.body.add(this.wheel)`. */
    private parts;
    /** By each name of a method: the classes that have one, and those that one of these extends. */
    private readonly methods;
    /**
     * `ticks`: what the match calls of the classes that it has, `ours`, whose methods may have a View.
     * `without`: lines that the front end took no View of. `whole`: each `if` that goes in a View with what it asks.
     * `parted`: the classes that split.ts has parted from their picture, so that none of the page's objects says where one is, each with the field that has its picture.
     */
    constructor(checker: ts.TypeChecker, calls: Calls, ticks: ReadonlySet<ts.Node>, ours: ReadonlySet<ts.Node>, without: ReadonlySet<ts.Node>, whole: ReadonlySet<ts.Node>, parted?: ReadonlyMap<ts.Node, string>);
    private note;
    /** Every View to write, and what is said of a line that draws what the match reads. */
    plan(): {
        readonly views: readonly View[];
        readonly left: readonly Note[];
    };
    /** ...or null where another function has to have a View of its own. */
    private tried;
    /** Whether `f` sets a field of its object's that isn't the page's, or changes a list there. */
    private isChanging;
    /** The statements of `list`, and of what is in those that don't only draw themselves. */
    private look;
    private into;
    /** What `s` draws. Null where it does anything else, or may. */
    private statement;
    private only;
    /** Whether the line `e` only draws. */
    private line;
    /** What the function `f` draws, where it does nothing else. */
    private function;
    /** Whether `f` reads a number of the match's that a frame has between two ticks: drawn once by that, it stays wrong, so its View is in there, where the number is the tick's. */
    private isBetween;
    private readonly between;
    /** Whether no class under or above `f`'s has another method for it: which of them runs isn't known. */
    private isAlone;
    /** The classes that `one` extends, from the next on. */
    private above;
    /** Whether the match runs the line with `n`, and not in a View. */
    private isInMatch;
    /** Whether `n` is a function that only draws, which has no View of its own. */
    private isDrawing;
    /** The object of the page's that `e` is: a field of a class or a variable outside them. Undefined for one made there, and null where it isn't known. */
    private root;
    /** ...of each thing that `forEach` hands `f`. */
    private each;
    /** What `e` is read of, `this.mesh` of `this.mesh.material`, and the first name on the way: `material`. */
    private start;
    /** Whether the thing is a field of a class that has where it is for itself: `this.lifeBar.x = this.position.x`. */
    private isOnlyLook;
    /** Whether the thing is the picture of such a class, which the match reads nothing of. */
    private isPicture;
    /** Whether the thing is a part of another of the page's: `this.body.add(this.wheel)`. */
    private isPart;
    /** Whether working `n` out changes nothing, in the match or on the page. */
    private reads;
    /** Whether a call only works something out of what it's given. */
    private works;
    /** Whether the project's own function `f` only works something out. */
    private isCalm;
    /** The first line of the match's own, in none of `found`, that reads what `does` sets, or sets what it reads. */
    private reader;
    /** Where the match's own lines name `use`'s object, but for those of `found`. */
    private others;
    /** The Views of `list`: each run of lines that only draw. An `if` that asks the match alone is part of one only beside a line that isn't. */
    private together;
    /** Whether `s` is an `if` that asks nothing of the page: the match asks it, and the View is in it. */
    private isSoft;
    /** Whether all that names the variable `v` is in `lines`. */
    private isWithin;
    /** Whether `s` uses an object of the page's that a line before, in none of `lines`, has in a variable: `const bar = document.getElementById("bar")`. */
    private isParted;
    private isUsed;
    /** Where its function names the variable `v`, but for where it's made. */
    private placesOf;
}
/** Writes `view` where its lines are. What is said of it: its first line, and how many follow. */
export declare function wrap({ lines }: View, edits: Edits): string;
//# sourceMappingURL=views.d.ts.map