import { Container } from "pixi.js";
import { type Entity, type Game, type LoadOptions } from "@purrnet/cheetah";
import { ModelSimulation, type PurrPage, type Schema } from "@purrnet/cheetah/binding";
/** Options for `Simulation.load`, with the scene for the game's models. */
export interface PixiLoadOptions extends LoadOptions {
    /** Where the game's models go. Move, turn and scale it (evenly) to look elsewhere: it's the game's camera. */
    readonly scene: Container;
    /** How many of the scene's pixels one unit of the match is. Default: 100. Leave it out with `purr({ pixels: true })`, where the match counts in pixels itself. */
    readonly pixelsPerUnit?: number;
}
/** Makes the model for one entity. Runs once, when the entity first shows. */
export type ModelFactory = (entity: Entity) => Container;
/**
 * Runs the game and shows its entities with PixiJS. The match has y up and counts in units, and PixiJS has y down and
 * counts in pixels: places are turned over and multiplied here, so a sprite stays upright and is drawn in pixels. With
 * `purr({ pixels: true })` the match counts as PixiJS does, and they go as they are.
 */
export declare class Simulation extends ModelSimulation<Container> {
    /** Where the game's models go. */
    readonly scene: Container;
    /** How many of the scene's pixels one unit of the match is. */
    readonly pixelsPerUnit: number;
    /** Which way the match's y goes on the page: 1 is down, in one that counts in pixels (`purr({ pixels: true })`). */
    private readonly down;
    private readonly element;
    /** @internal Made by load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: PixiLoadOptions);
    /** @internal */
    static readonly optionNames: readonly string[];
    /** @internal */
    static checkOwnOptions(options: PixiLoadOptions, game?: Game): void;
    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, options: PixiLoadOptions): Simulation;
    protected readonly modelKind = "a PixiJS Container, like a Sprite or a Graphics";
    protected get root(): Container;
    protected isModel(value: unknown): value is Container;
    protected makeGroup(): Container;
    protected modelParent(model: Container): Container | null;
    protected attach(parent: Container, model: Container): void;
    protected detach(model: Container): void;
    protected destroyed(model: Container): boolean;
    protected move(model: Container, x: number, y: number, _z: number, qx: number, qy: number, qz: number, qw: number): void;
    protected resize(model: Container, x: number, y: number): void;
    /** A Container's name for the match's animator is its label. */
    protected bonesOf(model: Container): ReadonlyMap<string, Container>;
    frame(): void;
    private readonly start;
    private readonly along;
    private readonly up;
    /** PixiJS has no camera: where the scene is on the canvas says what the player sees. */
    private sceneAsCamera;
}
export { PurrError, Session } from "@purrnet/cheetah";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/cheetah";
//# sourceMappingURL=index.d.ts.map