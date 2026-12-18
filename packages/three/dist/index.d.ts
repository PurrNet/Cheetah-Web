import { Object3D } from "three";
import { Simulation as Core, type Component, type DefinedEntity, type Entity, type EntityDefinition, type EntityInstance, type Game, type LoadOptions, type Simulated } from "@purrnet/cheetah";
import { type PurrPage, type Schema } from "@purrnet/cheetah/binding";
/** Options for `Simulation.load`, with the scene for the game's models. */
export interface ThreeLoadOptions extends LoadOptions {
    /** Where the game's models go: the scene or any object in it. */
    readonly scene: Object3D;
}
/** Makes the model for one entity. Runs once, when the entity first shows. */
export type ModelFactory = (entity: Entity) => Object3D;
/** Runs the game and shows its entities with Three.js models. */
export declare class Simulation extends Core {
    /** Where the game's models go. */
    readonly scene: Object3D;
    private readonly factories;
    private readonly shown;
    private transformType;
    private body3dType;
    private body3dPosOffset;
    private body3dRotOffset;
    private body2dType;
    private body2dPosOffset;
    private body2dAngleOffset;
    private animatedType;
    private animatedLocalType;
    private animPoseOffset;
    private animPoseElem;
    private animBonesOffset;
    private animBonesElem;
    private readonly textDecoder;
    private readonly with;
    private readonly previous;
    private frames;
    /** @internal Made by load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions);
    protected onLayoutReload(schema: Schema): void;
    private cachePoseOffsets;
    /** @internal */
    static readonly optionNames: readonly string[];
    /** @internal */
    static checkOwnOptions(options: ThreeLoadOptions): void;
    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions): Simulation;
    /**
     * Shows each entity of `component` with the model `create` returns. `create` runs once per entity. If an entity matches
     * two calls, the first one wins.
     */
    models<D extends EntityDefinition>(def: DefinedEntity<D>, create: (entity: EntityInstance<D>) => Object3D): void;
    models<T extends Simulated>(type: abstract new () => T, create: (object: T) => Object3D): void;
    models<V>(component: Component<V>, create: ModelFactory): void;
    /** The model showing `entity`, or undefined. */
    modelOf(entity: Entity): Object3D | undefined;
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
    private show;
    private collectModels;
    private attachParents;
    private placeModels;
    /** Its Transform, Box3D.Body or Box2D.Body this frame, blended between ticks, zero allocations. */
    private place;
    /** Applies deterministic `Animator.Animated` bone poses (`view Shown`) onto matching Three.js bones/nodes. */
    private applyBones;
}
export { PurrError, Session } from "@purrnet/cheetah";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/cheetah";
//# sourceMappingURL=index.d.ts.map