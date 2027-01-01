import type { Holds } from "./page-types.js";
import type { FunctionNames, SimBehaviorTree, SimClass, SimField, SimMethod, SimStruct } from "./model.js";
/**
 * A method's body compiled for a set of classes, named by the highest of them (`view`): the method's own name for its
 * class, `Unit_takeDamage_Elite` for a class under it whose calls on `this` resolve differently, and an entry
 * (@simulate, @on) as a function for `super.m()` with `_base` after it (`Unit_tick_Harvester_base`).
 */
export interface Variant {
    readonly method: SimMethod;
    readonly view: SimClass;
    readonly form: "function" | "base";
    readonly key: string;
    readonly purr: string;
}
/** An entry's system for one region: the classes under `root` its calls resolve the same for. */
export interface Region {
    readonly root: SimClass;
    readonly purr: string;
    /** The nearest classes under it that run another region's system, or their own override. */
    readonly without: readonly SimClass[];
    /** A class of it can be spawned: a region of abstract classes alone isn't written. */
    readonly written: boolean;
}
/** A call through a reference of `on` whose classes under it run different bodies: `Unit_takeDamage_any`. */
export interface Dispatch {
    readonly on: SimClass;
    readonly name: string;
    readonly key: string;
    readonly purr: string;
    /** Each class tested, deepest first, and the body that runs for it; the last isn't tested. */
    readonly cases: readonly {
        readonly cls: SimClass;
        readonly variant: Variant;
    }[];
}
/**
 * A call of a plain class's method that classes of its family have each their own of: `WolfState_tick_any`, which runs the
 * body of the class the value is of. A value that is null, or of a class with none, runs none.
 */
export interface Picked {
    readonly struct: SimStruct;
    /** What the call is of: its parameters and what it gives. */
    readonly method: SimMethod;
    /** Any of them changes the value. */
    readonly changes: boolean;
    readonly cases: readonly {
        readonly kinds: readonly number[];
        readonly variant: Variant;
    }[];
    /** The kinds that have a field of the name where the others have a getter: it is read. */
    readonly fields: readonly number[];
}
export declare class Tree {
    private readonly functions;
    private readonly children;
    private readonly callsOf;
    private readonly signatures;
    constructor(all: readonly SimClass[], functions: FunctionNames);
    /** The classes that extend `cls` itself. */
    under(cls: SimClass): readonly SimClass[];
    depth(cls: SimClass): number;
    /** `cls` and every class under it, each before those under it. */
    subtree(cls: SimClass): SimClass[];
    /** `a` is `b` or a class under it. */
    isUnder(a: SimClass, b: SimClass): boolean;
    /** The method `name` of an object of `at`: its own, or the nearest above it. */
    method(name: string, at: SimClass, isStatic?: boolean): SimMethod | undefined;
    /** The field `name` of an entity of `at`, and the class that declares it: its component holds it. */
    field(name: string, at: SimClass): {
        readonly field: SimField;
        readonly owner: SimClass;
    } | undefined;
    /** A static field, the declaring class's: `Harvester.count` where Unit declares it is Unit's. */
    staticField(name: string, at: SimClass): {
        readonly field: SimField;
        readonly owner: SimClass;
    } | undefined;
    /** A @local field of the class or one above it. */
    isLocal(name: string, at: SimClass): boolean;
    /** What the field `name` of an object of `at` holds, where it's this machine's by its type. */
    pageTyped(name: string, at: SimClass): Holds | undefined;
    /** The methods a body calls on `this` (by name: which body runs is the class's) and through `super`, a constructor's `super(...)` too. */
    calls(m: SimMethod): {
        readonly names: readonly string[];
        readonly supers: readonly SimMethod[];
    };
    /** What `m`'s code runs, run for an entity of `view`: each name called on `this`, to the body it runs. */
    reach(m: SimMethod, view: SimClass): Map<string, SimMethod>;
    /** What tells two classes' runs of `m` apart: the same signature, the same code. */
    signature(m: SimMethod, view: SimClass): string;
    /** A method called on `this` that's abstract for `view`: nothing above it gave it a body. */
    abstractIn(m: SimMethod, view: SimClass): SimMethod | undefined;
    /** The highest class between `m`'s and `view` whose run of `m` is `view`'s: the copy both share. */
    canonical(m: SimMethod, view: SimClass): SimClass;
    variant(m: SimMethod, view: SimClass, form: "function" | "base"): Variant;
    /** The body a behavior tree's step runs for an entity of `view`. */
    step(leaf: SimMethod, view: SimClass): Variant;
    /** A behavior tree's Run for an entity of `view`: that of the highest class whose steps are all the same bodies. */
    treeRun(bt: SimBehaviorTree, view: SimClass): {
        readonly cls: SimClass;
        readonly purr: string;
    };
    /** The nearest classes under an entry's own that override it: each runs its own system. */
    overriders(e: SimMethod): SimClass[];
    /** An entry's systems: one for each set of classes its calls on `this` resolve the same for. */
    regions(e: SimMethod): Region[];
    /**
     * A call of `name` through a reference of `on`: the one body every class that can be spawned under it runs
     * (direct), or the classes to test, deepest first.
     */
    dispatch(on: SimClass, name: string, form?: Variant["form"]): {
        readonly direct: Variant;
    } | {
        readonly any: Dispatch;
    };
}
//# sourceMappingURL=tree.d.ts.map