import ts from "@typescript/typescript6";
import type { Calls } from "./calls.js";
/** What `name` is of: a class that reads the device itself, or what something else writes of it. */
export interface Device {
    readonly name: string;
    readonly is: string;
    /** The project's class that reads it. */
    readonly by: ts.ClassLikeDeclaration | null;
}
export declare class Inputs {
    private readonly checker;
    private readonly calls;
    private readonly classes;
    /** The variables and fields that a listener writes, with what it listens to. */
    private written;
    constructor(checker: ts.TypeChecker, calls: Calls);
    /** What the field or the parameter `node` has of a device. */
    of(node: ts.PropertyDeclaration | ts.ParameterDeclaration): Device | null;
    /** The names of `node` that are variables of the page's which a listener writes, each where it's first read. */
    readIn(node: ts.Node): {
        readonly at: ts.Identifier;
        readonly device: Device;
    }[];
    /** The device that `cls`, or a class above it, listens to. */
    private reads;
    /** `addEventListener("keydown", on)`, `window.onkeydown = on` and `navigator.getGamepads()`: what is listened to, and by what. */
    private listens;
    /** What of Phaser's own `type` is, or has in it: `{ jump: Key }`. */
    private phasers;
    /** Phaser's own that lines put in `symbol`, a field of no type: `private cursors: any`, with `this.scene.input.keyboard.createCursorKeys()` in it. */
    private asked;
    /** The device of what `symbol` is given: itself, or what its calls hand it and its lines put in it. */
    private from;
    private listened;
    /** Puts in `all` what `f` writes of its event, and what the functions that it hands it to do. What it does for it, `this.jump()`, is the game's. */
    private writes;
    private isThis;
    /** The project's function that `e` names. */
    private functionOf;
    private symbolOf;
}
//# sourceMappingURL=inputs.d.ts.map