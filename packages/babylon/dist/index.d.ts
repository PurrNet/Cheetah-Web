import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { type Component, type DefinedEntity, type Entity, type EntityDefinition, type Game, type LoadOptions, type Simulated } from "@purrnet/cheetah";
import { ModelSimulation, type PurrPage, type Schema } from "@purrnet/cheetah/binding";
/** Options for `Simulation.load`, with the scene the game's models are in. */
export interface BabylonLoadOptions extends LoadOptions {
    /** The scene that shows the match, with `useRightHandedSystem` set. The match closes when it's disposed. */
    readonly scene: Scene;
}
/** Makes the model for one entity. Runs once, when the entity first shows. */
export type ModelFactory = (entity: Entity) => TransformNode;
/** Runs the game and shows its entities with Babylon.js meshes. A model is disposed with its entity. */
export declare class Simulation extends ModelSimulation<TransformNode> {
    /** The scene that shows the match. */
    readonly scene: Scene;
    /** Stands for the scene, where a model with no parent is. */
    private readonly top;
    private sceneOver;
    /** @internal Made by load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: BabylonLoadOptions);
    /** @internal */
    static readonly optionNames: readonly string[];
    /** @internal */
    static checkOwnOptions(options: BabylonLoadOptions, game?: Game): void;
    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, options: BabylonLoadOptions): Simulation;
    protected readonly modelKind = "a Babylon.js TransformNode, like a Mesh or a loaded model's root";
    protected get root(): TransformNode;
    protected isModel(value: unknown): value is TransformNode;
    protected makeGroup(): TransformNode;
    protected modelParent(model: TransformNode): TransformNode | null;
    protected attach(parent: TransformNode, model: TransformNode): void;
    protected detach(model: TransformNode): void;
    /** Its materials and textures stay: other models may have them too. */
    protected discard(model: TransformNode): void;
    protected destroyed(model: TransformNode): boolean;
    protected move(model: TransformNode, x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number): void;
    protected resize(model: TransformNode, x: number, y: number, z: number): void;
    /** The joints of a loaded glTF are nodes in it, with their names. */
    protected bonesOf(model: TransformNode): ReadonlyMap<string, TransformNode>;
    /**
     * Shows every entity of `component` with one mesh, all in one draw call: for hundreds or thousands that look the same,
     * where `models` has a mesh of each. They're Babylon.js's thin instances, which the match places: instance `i` is
     * `sim.entities(component)[i]`, for a color (`thinInstanceSetAttributeAt`) and for a pick (`pick.thinInstanceIndex`).
     * There's no model of each, so a `@view` that takes one is refused, and `modelOf` gives none. If an entity matches two
     * calls of this or of `models`, the first one shows it. The mesh is disposed as the match closes.
     */
    instances<D extends EntityDefinition>(def: DefinedEntity<D>, mesh: Mesh): Mesh;
    instances<T extends Simulated>(type: abstract new (...args: never[]) => T, mesh: Mesh): Mesh;
    instances<V>(component: Component<V>, mesh: Mesh): Mesh;
    /** Runs a frame. Call it before `scene.render()`. Once the scene has been disposed it does nothing. */
    frame(): void;
    private readonly lens;
    private readonly toLens;
    private readonly toWorld;
    private readonly eye;
    private readonly look;
    /**
     * The scene's active camera: what the player saw when they pointed. Babylon.js keeps a matrix's numbers in the order
     * Three.js does, and its right-handed cameras look down their own -z too.
     */
    private sceneCamera;
}
export { PurrError, Session } from "@purrnet/cheetah";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/cheetah";
//# sourceMappingURL=index.d.ts.map