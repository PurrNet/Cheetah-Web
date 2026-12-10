import ts from "@typescript/typescript6";
import { type Classes } from "./classes.js";
import { type Problem, type PType, type Shown, type SimClass, type SimMethod } from "./model.js";
import type { Out } from "./out.js";
import type { Dispatch, Tree, Variant } from "./tree.js";
/** None, read, written. */
export type Access = 0 | 1 | 2;
/** What a method's code reaches: its parameters in Purr. */
export declare class Needs {
    self: Access;
    transform: Access;
    time: boolean;
    world: Access;
    /** The entity itself (this): a function is handed it. */
    entity: boolean;
    /** The components of the entity's other classes it reaches, those above the method's own or under it. */
    readonly components: Map<SimClass, Access>;
    readonly statics: Map<SimClass, Access>;
    /** The classes its loops go through (findAll), and whether a loop reads their fields from the row. */
    readonly queries: Map<SimClass, boolean>;
    component(cls: SimClass, access: Access): void;
    static(cls: SimClass, access: Access): void;
    key(): string;
}
/** What every method's code is lowered with: the program's classes, and what the writer keeps across methods. */
export interface Context {
    readonly checker: ts.TypeChecker;
    readonly classes: Classes;
    readonly tree: Tree;
    /** Each function's needs as known so far, by its variant's key: a call hands it those. */
    readonly helperNeeds: ReadonlyMap<string, Needs>;
    /** Each `View(...)` call of a class's, numbered in the order they're written. */
    readonly shownIndex: ReadonlyMap<ts.CallExpression, number>;
    /** The functions of SUPPORT the game's code calls, which the writer adds once. */
    readonly support: Set<string>;
    /** A function the code calls: the writer writes it once. */
    use(variant: Variant): void;
    /** A call through a reference that tests the entity's class: the writer writes its function once. */
    useAny(dispatch: Dispatch): void;
}
/**
 * How a method is compiled: for which class (`view`, whose overrides its calls on `this` run), and as what: an entry's
 * system or handler, a function, or an entry as a function (`super.tick()`).
 */
export interface Compile {
    readonly view: SimClass;
    readonly form: "entry" | "function" | "base";
}
/** The components a function of `owner`'s is handed, in its parameters' order: its own first, then those above. */
export declare function componentsOf(needs: Needs, owner: SimClass): [SimClass, Access][];
/** A component's parameter in a method of `owner`'s: its own is purrSelf, another class's purrUnit. */
export declare function componentName(cls: SimClass, owner: SimClass): string;
/** What a call through a reference that tests the entity's class reaches: what each case's body does. */
export declare function anyNeeds(dispatch: Dispatch, helperNeeds: ReadonlyMap<string, Needs>): {
    needs: Needs;
    writes: boolean;
};
/** Lowers one method's body into `out`, at `indent`, and says what it reached. */
export declare class Code {
    private readonly ctx;
    private readonly method;
    private readonly out;
    private readonly problems;
    readonly needs: Needs;
    /** Its `View(() => ...)`s, as lowered. */
    readonly shown: Shown[];
    private readonly scopes;
    private temps;
    /** The call a statement is made of, which may change another entity's components (other.damage(2);). */
    private statementCall;
    /** The Edits that call asked for, which the statement wraps it in. */
    private edits;
    private readonly inHelper;
    private readonly isInput;
    private readonly checker;
    private readonly classes;
    private readonly tree;
    private readonly helperNeeds;
    private readonly shownIndex;
    private readonly support;
    /** The method's class: its component is purrSelf. */
    private readonly owner;
    /** The class the code is compiled for: its calls on `this` run that class's overrides. */
    private readonly runsFor;
    private readonly form;
    constructor(ctx: Context, method: SimMethod, out: Out, problems: Problem[], as?: Compile);
    /** A parameter's name in Purr (a Purr keyword gets a _). */
    purrName(name: string): string;
    /** The body's statements, each a line or more of `out`. False once something in it was refused. */
    body(indent: number): boolean;
    private statement;
    /** A switch of an i32, its cases constants, none falling into the next. */
    private switchStatement;
    private branch;
    private scoped;
    private variable;
    /** Whether a variable is ever changed after it's declared: assigned, or a list of it changed in place. */
    private assigned;
    private forLoop;
    private changes;
    private step;
    /** for (const runner of Runner.findAll()): a query of the class's entities, in the match's order. */
    private forOf;
    private findAllOf;
    /**
     * `View(() => ...)`: an event the match sends at this line, carrying what the lambda reads of the match, which the
     * page's copy of the lambda hears (notes/three/typescript.md).
     */
    private view;
    private expressionStatement;
    private assignment;
    /** What an assignment changes: a local, a field of this entity or of the statics, or another entity's. */
    private target;
    /** A field of an entity of `cls`, and the class that declares it: its component holds it. */
    private instanceField;
    private condition;
    private expression;
    /** Whether TypeScript says `node` is an array: a list, where the match has one. */
    private isList;
    private textLiteral;
    /** A value text shows (in a template, joined by +, String(x)): text, a number or a boolean. */
    private asText;
    /** `[1, 2]`, `[]` where the list's type is known, and `[...items]`: a copy of a list. */
    private listLiteral;
    /** `items[i]`: a list's element, the element type's zero past its end. */
    private element;
    /** A place in a list or text: an i32 (a number may be a fraction, which names no place). */
    private index;
    /** `text.method(...)`: what Purr's text has of TypeScript's string's. */
    private textMethod;
    /** A list's methods that read it: `items.includes(x)`, `indexOf(x)`, `slice()`. Changing it is a statement. */
    private listMethod;
    /** A statement that changes a list where it is: push, pop, splice, sort, `length = 0`. */
    private listChange;
    /**
     * A list put whole in a place (a variable, a field, a return): TypeScript would share it, where the match puts a
     * copy, so it's a new list or a copy written as one ([...items]).
     */
    private notShared;
    private number;
    private identifier;
    private isConstant;
    private property;
    private readableField;
    /** The class whose statics `node` reaches: `Runner`, or `this` in a static method. */
    private staticsAt;
    private classAt;
    private call;
    /** The event class `node` names, or undefined. */
    private eventAt;
    /** `Hit.send({ ... })` to the whole match (target null), `target.send(Hit, { ... })` to an entity. */
    private sendEvent;
    private args;
    private math;
    private numeric;
    private quatStatic;
    private typed;
    private vectorMethod;
    private construct;
    private spawn;
    /**
     * A call of a function: a method on this entity (the body the class the code is compiled for runs), through
     * `super`, or a static one. Handed what it reaches, as this code names it.
     */
    private helperCall;
    /** `super.tick()`: the body above, compiled for the class this code runs for (`Unit_tick_Harvester_base`). */
    private superCall;
    /** What a function of `owner`'s is handed from this code: its needs become this code's, as this code names them. */
    private handed;
    /** A method the match's code may call: one with no mark. */
    private unmarked;
    /**
     * A method called on another entity of `cls` (target.damage(2)): handed that entity's components, read through the
     * World, or, where it changes them, the names of the Edits its statement is wrapped in. Where classes under `cls`
     * run another body for it, a function that tests the entity's class does (`Unit_takeDamage_any`).
     */
    private otherCall;
    /** A call through a reference whose classes under it run other bodies: the function that tests which. */
    private anyCall;
    /**
     * `x instanceof Harvester`: whether the World's entity has Harvester's component (a class under the reference's),
     * or isn't null (a class at or above it).
     */
    private instanceOf;
    private binary;
    private prefix;
    /** The type two numbers are worked in: i32 when both are, f32 when either isn't. */
    private arith;
    private common;
    /** A value where a number of `type` is: an i32 in an f32's place as it is (Purr widens it). */
    private operand;
    /** A value given to a place of `type` (a variable, a field, a parameter): said where it can't be. */
    private coerce;
    private self;
    /** This entity, where a function of `owner`'s takes it: an Entity<Unit> said so from this code's own. */
    private entityAs;
    /** That the code reaches this entity's component of `cls`, as it does: purrSelf for its own class. */
    private need;
    private componentName;
    /** A reference of `from` where one of `to` is: `Entity<Harvester>(target)`, which checks nothing. */
    private cast;
    /** The class TypeScript knows a reference of `of` is where it's read: a class under it after instanceof. */
    private narrowed;
    /** Whether `node` names a simulated class with a static `name`. */
    private staticAt;
    private find;
    private declare;
    private refuse;
}
/** The statics a method reaches, in one order: its parameters' and its calls' arguments'. */
export declare function sortedStatics(needs: Needs): SimClass[];
/** A number as Purr's float literal: the same 32-bit value, with a point so it's never an int. */
export declare function floatText(value: number): string;
/** The text a string literal or a template with no `${}` holds, or null for anything else. */
export declare function textOf(node: ts.Expression): string | null;
/** Text as Purr's literal: its escapes are \", \\, \n, \r and \t; other control characters it can't write. */
export declare function purrText(text: string): string | null;
/** A type's zero as Purr writes it, for an element of a list written out. */
export declare function zeroOf(type: PType): string;
/** Functions the lowering's code calls where TypeScript's meaning takes more than one of Purr's: written once. */
export declare const SUPPORT: Readonly<Record<string, readonly string[]>>;
//# sourceMappingURL=code.d.ts.map