import { Container3D, View3D } from "@pixi/3d";
import { type Entity, type Game, type LoadOptions } from "@purrnet/cheetah";
import { ModelSimulation, type PurrPage, type Schema } from "@purrnet/cheetah/binding";
/** Options for `Simulation.load`, with the view the game's models are in. */
export interface Pixi3DLoadOptions extends LoadOptions {
    /** The view that shows the match. Its models go in `view.root`, and the match closes when it's destroyed. */
    readonly view: View3D;
}
/** Makes the model for one entity. Runs once, when the entity first shows. */
export type ModelFactory = (entity: Entity) => Container3D;
/** Runs the game and shows its entities with PixiJS 3D. A model is destroyed with its entity. */
export declare class Simulation extends ModelSimulation<Container3D> {
    /** The view that shows the match. */
    readonly view: View3D;
    private readonly element;
    private viewOver;
    /** @internal Made by load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: Pixi3DLoadOptions);
    /** @internal */
    static readonly optionNames: readonly string[];
    /** @internal */
    static checkOwnOptions(options: Pixi3DLoadOptions, game?: Game): void;
    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, options: Pixi3DLoadOptions): Simulation;
    protected readonly modelKind = "a PixiJS 3D Container3D, like a Mesh3D or Model3D.from(source)";
    protected get root(): Container3D;
    protected isModel(value: unknown): value is Container3D;
    protected makeGroup(): Container3D;
    protected modelParent(model: Container3D): Container3D | null;
    protected attach(parent: Container3D, model: Container3D): void;
    protected detach(model: Container3D): void;
    /** A geometry and a material keep each mesh that uses them until it's destroyed. They stay: other models may have them. */
    protected discard(model: Container3D): void;
    protected destroyed(model: Container3D): boolean;
    private readonly turn;
    protected move(model: Container3D, x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number): void;
    protected resize(model: Container3D, x: number, y: number, z: number): void;
    /** The nodes of `model` by their labels, and the joints of the Model3Ds in it, which are no nodes, by theirs. */
    protected bonesOf(model: Container3D): ReadonlyMap<string, Container3D>;
    /** Runs a frame. Call it from the app's ticker, before the app draws. Once the view has been destroyed it does nothing. */
    frame(): void;
    private readonly placed;
    private readonly lens;
    private readonly onCanvas;
    private readonly toLens;
    private readonly toWorld;
    private readonly at;
    private readonly eye;
    private readonly look;
    /** The view's camera, by where on the canvas the view is: what the player saw when they pointed. */
    private viewCamera;
}
export { PurrError, Session } from "@purrnet/cheetah";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/cheetah";
//# sourceMappingURL=index.d.ts.map