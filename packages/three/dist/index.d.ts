import { Object3D } from "three";
import { Simulation as Core, type Component, type Entity, type Game, type LoadOptions, type Simulated } from "@purrnet/simulation";
import { type PurrPage, type Schema } from "@purrnet/simulation/binding";
/** Simulation.load's options here: the core's, and where the game's models go. */
export interface ThreeLoadOptions extends LoadOptions {
    /** The object the game's models go in, the scene's root or any object in it. */
    readonly scene: Object3D;
}
/** Makes the model of one entity: called once, when the entity is first seen. */
export type ModelFactory = (entity: Entity) => Object3D;
/** The game, with Three.js showing it: what @purrnet/simulation's Simulation does, and models. */
export declare class Simulation extends Core {
    /** Where the game's models go. */
    readonly scene: Object3D;
    private readonly factories;
    private readonly shown;
    private readonly transformType;
    private readonly with;
    private frames;
    /** @internal Made by load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions);
    /** @internal */
    static readonly optionNames: readonly string[];
    /** @internal */
    static checkOwnOptions(options: ThreeLoadOptions): void;
    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions): Simulation;
    /**
     * Shows each entity of `component` with a model `create` makes, once, when the entity is first seen. An entity that
     * has two components the page gives models for gets the model of the one given first.
     */
    models<T extends Simulated>(type: abstract new () => T, create: (object: T) => Object3D): void;
    models<V>(component: Component<V>, create: ModelFactory): void;
    /** The model showing `entity`, or undefined while it has none. */
    modelOf(entity: Entity): Object3D | undefined;
    close(): void;
    private show;
    /** Its Transform this frame, blended between ticks, local to its parent's as Three's objects are. */
    private place;
}
export { PurrError } from "@purrnet/simulation";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/simulation";
//# sourceMappingURL=index.d.ts.map