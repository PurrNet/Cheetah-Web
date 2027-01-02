import ts from "@typescript/typescript6";
import type { Classes } from "./classes.js";
import type { SimClass, SimEntity, SimField, SimMethod } from "./model.js";
/** The name a constructor has among its class's methods. */
export declare const CONSTRUCTOR = "constructor";
/** The constructor that an object of `cls` is made by: its own, or the nearest above it. */
export declare function makerOf(cls: SimClass | null): SimMethod | undefined;
/**
 * The constructors that a spawn of `entity` runs, one for each class it has, in the order defineEntity has them. `last`:
 * the class whose `new` or `spawn` makes it, which comes after the others, so that what it sets is how the entity starts.
 */
export declare function makersOf(entity: SimEntity, last?: SimClass): {
    readonly cls: SimClass;
    readonly maker: SimMethod;
}[];
/** The constructor in the game's code whose parameters `maker`'s are: its own, or the one above that it hands its values to. */
export declare function writtenOf(maker: SimMethod): ts.ConstructorDeclaration | undefined;
/** ...and the class's method that it is. */
export declare function writerOf(maker: SimMethod): SimMethod | undefined;
/** The code of `maker` itself, in the order it runs, but for its parameters' defaults: the fields' starts and the body. */
export declare function partsOf(maker: SimMethod): ts.Node[];
/** The simulated class of a field that `declared` declares: a property, or a constructor's parameter that is one. */
export declare function classOfField(declared: ts.Node | undefined): ts.ClassDeclaration | undefined;
/** Whether a class's fields are set to their starts one by one as JavaScript has it since 2022, `x: i32;` too, and before the parameters that are fields. */
export declare function definesFields({ useDefineForClassFields, target }: ts.CompilerOptions): boolean;
/**
 * Says which starts each class's constructor works out, and gives one to a class that has none written and needs it: a field
 * of it starts at what isn't known before the match (`shots = this.barrels * 2`), or a class above it has one.
 */
export declare function addConstructors(classes: Classes): void;
/** The constructors that `n` runs: `new Enemy(3)` and `Enemy.spawn({ ... })`, with those of its entity's other classes, `Crate.spawn()`, and `super(speed)` in one. */
export declare function begunBy(n: ts.Node, checker: ts.TypeChecker, classes: Classes): readonly SimMethod[];
/** Whether `n` sets where something is, or how it's turned or how big it is. */
export declare function setsPose(n: ts.Node): boolean;
/** The fields of `cls` alone that its constructor sets, and that are nothing until it does: a constant in its component otherwise. */
export declare function emptyUntilMade(cls: SimClass): SimField[];
//# sourceMappingURL=making.d.ts.map