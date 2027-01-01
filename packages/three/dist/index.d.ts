import { Object3D, type BufferGeometry, type InstancedMesh, type Material } from "three";
import { type Component, type DefinedEntity, type Entity, type EntityDefinition, type Game, type LoadOptions, type Simulated } from "@purrnet/cheetah";
import { ModelSimulation, type ModelParts, type ModelPartsHost, type PurrPage, type Schema } from "@purrnet/cheetah/binding";
/** Options for `Simulation.load`, with the scene for the game's models. */
export interface ThreeLoadOptions extends LoadOptions {
    /** Where the game's models go: the scene or any object in it. */
    readonly scene: Object3D;
}
/** Makes the model for one entity. Runs once, when the entity first shows. */
export type ModelFactory = (entity: Entity) => Object3D;
/** Runs the game and shows its entities with Three.js models. */
export declare class Simulation extends ModelSimulation<Object3D> {
    /** Where the game's models go. */
    readonly scene: Object3D;
    /** @internal Made by load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions);
    /** @internal */
    static readonly optionNames: readonly string[];
    /** @internal */
    static checkOwnOptions(options: ThreeLoadOptions, game?: Game): void;
    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions): Simulation;
    protected readonly modelKind = "a Three.js Object3D, like a Mesh, a Group or model.clone()";
    protected get root(): Object3D;
    protected isModel(value: unknown): value is Object3D;
    protected makeGroup(): Object3D;
    protected modelParent(model: Object3D): Object3D | null;
    protected attach(parent: Object3D, model: Object3D): void;
    protected detach(model: Object3D): void;
    protected move(model: Object3D, x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number): void;
    protected resize(model: Object3D, x: number, y: number, z: number): void;
    protected placeAt(model: Object3D, f: Float32Array, p: number, r: number, s: number): void;
    protected bonesOf(model: Object3D): ReadonlyMap<string, Object3D>;
    /**
     * Shows every entity of `component` with one geometry and material, all in one draw call: for hundreds or thousands that
     * look the same, where `models` makes a Mesh of each. The match places them, and instance `i` is
     * `sim.entities(component)[i]`: color it by that number (`setColorAt`), and a ray's hit names it (`hit.instanceId`).
     * There's no model of each, so a `@view` that takes one is refused, and `modelOf` gives none. If an entity matches two
     * calls of this or of `models`, the first one shows it.
     */
    instances<D extends EntityDefinition>(def: DefinedEntity<D>, geometry: BufferGeometry, material: Material | Material[]): InstancedMesh;
    instances<T extends Simulated>(type: abstract new (...args: never[]) => T, geometry: BufferGeometry, material: Material | Material[]): InstancedMesh;
    instances<V>(component: Component<V>, geometry: BufferGeometry, material: Material | Material[]): InstancedMesh;
    protected makeParts(host: ModelPartsHost<Object3D>): ModelParts<Object3D>;
    /** The scene the camera is taken from as it's drawn (Three.js calls a Scene's onBeforeRender with it), and what it had. */
    private drawn;
    private readonly toWorld;
    private readonly eye;
    private readonly look;
    /**
     * Runs a frame: reads the page's devices, runs the ticks that are due and updates the models. The camera the scene
     * was last drawn with (`renderer.render(scene, camera)`) is what `devices.camera` asks in an input's sample, unless
     * the page named one (`Simulation.load(game, { scene, camera })`, `sim.camera(camera)`).
     */
    frame(): void;
    /** Hears the camera each time the Scene the models are in is drawn: the root of `scene`, once it has one. */
    private followDrawing;
    private stopFollowing;
    private drawnWith;
    close(): void;
}
export { PurrError, Session } from "@purrnet/cheetah";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/cheetah";
//# sourceMappingURL=index.d.ts.map