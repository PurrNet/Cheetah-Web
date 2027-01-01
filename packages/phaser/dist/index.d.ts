import type * as Phaser from "phaser";
import { type Entity, type Game, type LoadOptions } from "@purrnet/cheetah";
import { ModelSimulation, type PurrPage, type Schema } from "@purrnet/cheetah/binding";
/** What can show an entity: a game object with a place, like a Sprite, a Container, a Rectangle or a Text. */
export type Model = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;
/** Options for `Simulation.load`, with the scene the game's models are in. */
export interface PhaserLoadOptions extends LoadOptions {
    /** The scene that shows the match: `this`, in its `create()`. The match closes when the scene shuts down. */
    readonly scene: Phaser.Scene;
    /** How many of the scene's pixels one unit of the match is. Default: 100. Leave it out with `purr({ pixels: true })`, where the match counts in pixels itself. */
    readonly pixelsPerUnit?: number;
}
/** Makes the model for one entity. Runs once, when the entity first shows. */
export type ModelFactory = (entity: Entity) => Model;
/**
 * Runs the game and shows its entities with Phaser's game objects. The match has y up and counts in units, and Phaser has
 * y down and counts in pixels: places are turned over and multiplied here, so a sprite stays upright and is drawn in
 * pixels. With `purr({ pixels: true })` the match counts as Phaser does, and they go as they are. Phaser frees nothing by itself, so a model is destroyed with its entity.
 */
export declare class Simulation extends ModelSimulation<Model> {
    /** The scene that shows the match. */
    readonly scene: Phaser.Scene;
    /** How many of the scene's pixels one unit of the match is. */
    readonly pixelsPerUnit: number;
    /** Which way the match's y goes on the page: 1 is down, in one that counts in pixels (`purr({ pixels: true })`). */
    private readonly down;
    /** Stands for the scene, where a model with no parent is. It's never drawn. */
    private readonly top;
    /** A Container beside each model that is a parent and can't hold children itself (a Sprite), which does it for it. */
    private readonly carriers;
    private readonly carried;
    private sceneOver;
    /** @internal Made by load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: PhaserLoadOptions);
    /** @internal */
    static readonly optionNames: readonly string[];
    /** @internal */
    static checkOwnOptions(options: PhaserLoadOptions, game?: Game): void;
    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, options: PhaserLoadOptions): Simulation;
    protected readonly modelKind = "a Phaser game object with a place, like this.add.sprite(...) or this.add.container()";
    protected get root(): Model;
    protected isModel(value: unknown): value is Model;
    protected makeGroup(): Model;
    protected modelParent(model: Model): Model | null;
    protected attach(parent: Model, model: Model): void;
    private put;
    private carrierOf;
    protected detach(model: Model): void;
    protected discard(model: Model): void;
    protected destroyed(model: Model): boolean;
    protected move(model: Model, x: number, y: number, _z: number, qx: number, qy: number, qz: number, qw: number): void;
    protected resize(model: Model, x: number, y: number): void;
    /** What a model's children take from it, given to the Container that holds them for it. */
    private carry;
    /** The parts of a Container, for the match's animator, are named with setName. */
    protected bonesOf(model: Model): ReadonlyMap<string, Model>;
    /** Runs a frame. Call it from the scene's `update()`. Once the scene has shut down it does nothing. */
    frame(): void;
    private readonly middle;
    private readonly right;
    private readonly above;
    /** The scene's main camera, as it was last drawn: what the player saw when they pointed. */
    private mainCamera;
    private endWithScene;
    close(): void;
}
export { PurrError, Session } from "@purrnet/cheetah";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/cheetah";
//# sourceMappingURL=index.d.ts.map