import ts from "@typescript/typescript6";
import type { Line } from "./classes.js";
import type { Edits } from "./edits.js";
/** How the classes of one line are split. */
export interface Plan {
    readonly line: Line;
    /** What the sprite is, as the class's file writes it: `Phaser.GameObjects.Image`. */
    readonly type: string;
    /** What the scene makes it with: `image`. */
    readonly maker: string;
    /** The fields and the method that the class gets, by names that it hasn't yet. */
    readonly sprite: string;
    readonly turn: string;
    readonly turnTo: string;
    readonly active: string;
    /** Which of `turn` and `active` a line needs, and whether one reads the turn for itself: Phaser's is within half a turn. */
    readonly needs: Set<"turn" | "active" | "half">;
}
/** A parameter of a split class's constructor, a member of what it's handed, or a field, that goes: the scene, which its sprite has, or a frame that nobody gives. */
export interface Gone {
    readonly plan: Plan;
    readonly isScene: boolean;
}
/** Where a line goes that is moved to the function which makes the sprite: `ship` is the object there, `sprite` its sprite. */
export interface Into {
    readonly self: string;
    readonly sprite: string;
    readonly scene: string;
    /** What the constructor is handed and a field keeps for it, by its text. */
    readonly kept: ReadonlyMap<string, string>;
}
/** The engine's own that are no look: its events, its data, its body and its scene. */
export declare const OTHERS: ReadonlySet<string>;
/** Whether `e` only reads and works out, so nothing it calls can move the thing: the project's own functions could. */
export declare function isPure(checker: ts.TypeChecker, e: ts.Node): boolean;
export declare class Lines {
    private readonly checker;
    private readonly plans;
    private readonly gone;
    private readonly editsOf;
    /** A line that the match needs none of: `super.preUpdate(time, delta);`. */
    private readonly isDropped;
    /** What the developer has to do at a line, in the porter's words. */
    private readonly say;
    /** What a method that draws is handed of its own object, by where it reads that: `health` for `this.health`. */
    readonly handing: Map<ts.Node, string>;
    /** What is called on a sprite where there may be none: `this.sprite?.setTint(red);`. */
    private readonly soft;
    constructor(checker: ts.TypeChecker, plans: ReadonlyMap<ts.Node, Plan>, gone: ReadonlyMap<ts.Symbol, Gone>, editsOf: (file: ts.SourceFile) => Edits, 
    /** A line that the match needs none of: `super.preUpdate(time, delta);`. */
    isDropped: (s: ts.Statement) => boolean, 
    /** What the developer has to do at a line, in the porter's words. */
    say: (at: ts.Node, message: string, isDrawn?: boolean) => void);
    /** The plan of what `e` is, where that is one of the classes that are split. */
    planOf(e: ts.Node): Plan | undefined;
    /** Whether `e` is what an engine's own method of a split class gives back. */
    private isChained;
    /** Whether `of.name` is the engine's, or the project's word for one of its own: `body: Phaser.Physics.Arcade.Body;`. */
    isEngines(of: ts.PropertyAccessExpression): boolean;
    /** What the line asks of a split class's own engine part: where it starts, `this.anims` of `this.anims.play("run")`. Null where it isn't one. */
    start(e: ts.Expression): ts.PropertyAccessExpression | null;
    /** `n` as it's written once its class is split. */
    text(n: ts.Node, into?: Into | null): string;
    visit(n: ts.Node, into?: Into | null): void;
    /** `statements`, two that say where the thing is as one: `this.x += a; this.y += b;`. */
    list(statements: readonly ts.Statement[], into?: Into | null): void;
    /** What each of `made` is, on lines of their own. */
    private joined;
    private both;
    /** Whether `e` reads where one of these is. */
    private reads;
    private use;
    /** `this.x += v`, `this.setY(v)`. */
    private move;
    /** What the object `e` is called. */
    private on;
    /** The sprite of the object `e`, where there may be none. */
    private spriteOf;
    /** What stands for the line `e`, each a statement. Null where it stays one, and only what it names changes. */
    private made;
    /** `on.name op by`, of what the engine has. `by`: null for 1. */
    private set;
    /** Where the thing is, its turn, its size or whether it goes on, once `name` has another value. */
    private place;
    /** `this.setPosition(1, 2).setTint(red)`: where it is by itself, and its look by itself. */
    private called;
    private placed;
    /** `of.name` where it's read, or where a line that stays starts. */
    private access;
    /** How deep in what a turn is set to, where a whole turn more is the same. */
    private turning;
    /** Whether `e`, an angle, is asked for its sine or the like, which are the same a whole turn further. */
    private isRound;
    /** What only this machine has of what `e` asks for, each with what to do instead. */
    private asks;
    /** The tick of the class that `n` is in, by its name. */
    tickAt(n: ts.Node): string;
    /** Phaser's own numbers by chance, which are another on each machine, as the match's: `Phaser.Math.Between(1, 6)`. */
    private maths;
    /** Whether `e` is the scene of a class that is split: `this.scene`, or what its constructor was handed. */
    sceneOf(e: ts.Expression): boolean;
    /** What stands for a parameter that goes, or for what a parameter had of it. */
    private goneText;
    /** `text`, a product, in what asks for it in brackets. */
    private within;
    /** `this` or a name by itself: the sprite where an engine asks for its own object, and the place where it asks for two numbers. */
    private named;
    /** An engine's class, and not one of the project's. */
    private isPages;
    /** `{ x, y }`, whatever has them: what an engine measures between. */
    private isPlace;
    /** What makes one of the split classes hands it no scene: `new Bullet({ scene: this.scene, x: 1 })`. */
    private handed;
    /** Whether `e` makes one of the split classes, or calls the constructor of one. */
    private isOurs;
}
//# sourceMappingURL=split-lines.d.ts.map