import ts from "@typescript/typescript6";
import { type Calls } from "./calls.js";
/** `step`: since the last tick. `now`: since some start, whichever. */
export interface Time {
    readonly of: "step" | "now";
    readonly in: "s" | "ms" | "frames";
}
export declare class Units {
    private readonly checker;
    private readonly calls;
    /** What is being followed. */
    private readonly going;
    private readonly known;
    constructor(checker: ts.TypeChecker, calls: Calls);
    /** What the calls of `methods`, a tick and those that override it, hand their parameter `index`. Null where nothing calls them, or a call hands them something else. */
    ticks(methods: readonly ts.SignatureDeclaration[], index: number): Time | null;
    /** What `e` is, where that is known. */
    is(e: ts.Expression): Time | null;
    private parameter;
    /** What a method of a class that extends an engine's own is called with by the engine. */
    private engines;
    /** What is called with a function that the argument `use` names: `requestAnimationFrame(this.loop)`, `this.events.on("update", this.step, this)`. */
    private handed;
    /** What `e` is. */
    private of;
    /** Whether `e` is made of numbers as written alone, and of a loop's count: `2.3 - i * 0.05`. */
    private isConstant;
    private read;
    private binary;
    private call;
    /** `this.clock.getDelta`, where the engine or the browser says what it gives. */
    private given;
    /** What `time = now` and `time += dt` make of it. */
    private put;
    /** What a variable, a field or a parameter of the project's own always has. */
    private stored;
}
/** `super.update(dt)`. */
export declare function isSupers(call: ts.CallExpression): boolean;
/** A number as written, or a constant's. */
export declare function number(e: ts.Expression, checker: ts.TypeChecker): number | null;
/** The engine's class that `node`, or one it extends, extends: `Phaser.Scene`, `Object3D`. Null where there is none. */
export declare function engineBase(checker: ts.TypeChecker, node: ts.ClassLikeDeclaration): string | null;
/** ...as it's declared. */
export declare function engineClass(checker: ts.TypeChecker, node: ts.ClassLikeDeclaration): ts.ClassLikeDeclaration | ts.InterfaceDeclaration | null;
//# sourceMappingURL=units.d.ts.map