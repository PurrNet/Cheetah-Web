import { type DefinedEntity, type EntityDefinition, type EntityInstance, type SharedComponent, type Simulated } from "./authoring.js";
import { type ModelInstances } from "./instances.js";
import type { FramePacket, PacketEntity } from "./packet.js";
import { Simulation, type LoadOptions, type PurrPage, type Schema } from "./simulation.js";
import type { Component, Entity, Game } from "./types.js";
/** What of a model the match moves beside the model itself, as a car's wheels: a binding's own (`makeParts`). */
export interface ModelParts<Model> {
    /** Counts what `of` works its answer out of. It's asked again of every model when this changes. */
    readonly version: number;
    /** Hears the types of the running build: as it starts, and as another takes its place. */
    layout(schema: Schema): void;
    /** Called each frame before `of` and `place`: has the packet hold the types they read. */
    ready(): void;
    /** What of `entity`'s model it moves, or null for nothing. */
    of(packet: FramePacket, entity: PacketEntity): unknown;
    /** Moves it, once `model` is placed. */
    place(packet: FramePacket, entity: PacketEntity, model: Model, parts: unknown): void;
}
/** What a binding's `ModelParts` asks of the simulation. */
export interface ModelPartsHost<Model> {
    /** Has the frame's packet hold a type, by its number. */
    want(type: number): void;
    /** Whether `game` is the one that runs. */
    isOurs(game: Game): boolean;
    /** Whether an object is an entity's model: one under another is no part of it. */
    isModel(object: Model): boolean;
}
/** What `models` and `instances` are given: a component of the game's, a simulated class, a .purr component or a `defineEntity`. */
export type Shows = Component | (abstract new (...args: never[]) => Simulated | SharedComponent) | DefinedEntity;
/** Runs the game and shows its entities with models of the renderer's `Model` type. */
export declare abstract class ModelSimulation<Model extends object> extends Simulation {
    private readonly factories;
    /** What is shown, in the order it first was. An entity has its own in `PacketEntity.shown`. */
    private readonly shown;
    /** Those of `shown` with @view methods. */
    private readonly viewed;
    /** The kinds of `factories` drawn by instances. */
    private readonly instancing;
    /** The pass (`passes`) each entity row was last given an instance in: a model from a later call is not made for it. */
    private instancedIn;
    /** Some of `shown` are gone, and stay until the frame's handlers have run. */
    private leaving;
    /** The packet's `arrangement`, and the root, that `shown` was made from. */
    private arrangement;
    private under;
    /** Every object that stands for an entity (`standsForEntity`). */
    private readonly standing;
    private readonly parts;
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
    private animControllerOffset;
    private animControllerSize;
    /** Counts the builds shown: another may number its controllers otherwise, or have other bones in one. */
    private animLayout;
    private readonly textDecoder;
    private readonly with;
    private passes;
    /** Where places are read from, for `Instances`. */
    private places;
    /** @internal Made by a binding's load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: LoadOptions);
    /** Where the models of entities with no parent go. */
    protected abstract get root(): Model;
    /** What the page's functions must return, as a refusal says it: "a Three.js Object3D, like a Mesh". */
    protected abstract readonly modelKind: string;
    /** Whether `value` is a model of this renderer's. */
    protected abstract isModel(value: unknown): value is Model;
    /** An empty model, for a parent the page gave none. */
    protected abstract makeGroup(): Model;
    /** What `model` is in, or null. */
    protected abstract modelParent(model: Model): Model | null;
    /** Puts `model` in `parent`, out of whatever it was in. */
    protected abstract attach(parent: Model, model: Model): void;
    /** Takes `model` out of what it's in, if anything. */
    protected abstract detach(model: Model): void;
    /** Lets go of `model`, whose entity is gone or whose match is over. For a renderer that keeps what it isn't told to free. */
    protected discard(model: Model): void;
    /** Whether the page destroyed a model, in a renderer whose models can't be put back then: another is made. */
    protected destroyed(_model: Model): boolean;
    /**
     * Places `model` in its parent: a position in the match's units (y up), and a rotation as a quaternion. Called for
     * each model every frame, whether or not anything moved, since the page may have moved it: writing only what the
     * model hasn't already is the renderer's.
     */
    protected abstract move(model: Model, x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number): void;
    /** Sizes `model`, as often. Not called for a physics body, which has no scale, so the page's own stays. */
    protected abstract resize(model: Model, x: number, y: number, z: number): void;
    /** The parts of `model` the match's animator poses, by name: none of another entity's model under it (`standsForEntity`). */
    protected bonesOf(_model: Model): ReadonlyMap<string, Model>;
    /** What moves a car's wheels in its model (a WheelCollider's `mesh`), or null for a renderer that moves none. Called once, as it's made. */
    protected makeParts(_host: ModelPartsHost<Model>): ModelParts<Model> | null;
    /** Whether `model` is an entity's own: one under another, as a rider on its horse, is no part of it. */
    protected standsForEntity(model: Model): boolean;
    /** flatCamera's matrices, by columns: where the camera is, its projection's inverse, and the one times the other. */
    private readonly flat;
    /**
     * For a 2D renderer, whose camera is no object in the game: what `devices.camera` asks in an input's sample, from where
     * three places of the canvas are in the match: its middle, the middle of its right edge and the middle of its top
     * edge. That's an orthographic camera looking down -z from 10 in front of the game, with 20 in its view. In a match
     * that counts in pixels, whose y goes down, it's on the other side and looks along +z, the one way to see it upright,
     * and what every input carries has it 10 meters in front, as Godot's 2D does.
     */
    protected flatCamera(x: number, y: number, rightX: number, rightY: number, topX: number, topY: number): void;
    protected onLayoutReload(schema: Schema): void;
    /** Has the packet hold what the models are placed by. */
    private wantShown;
    private cachePoseOffsets;
    /**
     * Shows each entity of `component` with the model `create` returns. `create` runs once per entity. If an entity matches
     * two calls, the first one wins.
     */
    models<D extends EntityDefinition>(def: DefinedEntity<D>, create: (entity: EntityInstance<D>) => Model): void;
    models<T extends Simulated>(type: abstract new (...args: never[]) => T, create: (object: T) => Model): void;
    models<V>(component: Component<V>, create: (entity: Entity) => Model): void;
    /**
     * For a binding's `instances`: shows each entity of `given` as an instance of the one object `make` returns. Of the calls
     * of this and of `models` that an entity matches, the first one shows it.
     */
    protected instanced(given: Shows, make: (name: string) => ModelInstances<Model>): void;
    /** What `models` or `instances` (`asking`) was given to show, or a refusal that says what to give. */
    private kindOf;
    /** Refuses a class with a `@view` method that takes the model: an instance has none of its own to give it. */
    private checkViews;
    /** A wheel that names what it moves in its car's model, shown by a renderer whose binding moves none. */
    private sayUnmoved;
    /** The model showing `entity`, or undefined, as for one that is an instance. */
    modelOf(entity: Entity): Model | undefined;
    close(): void;
    /**
     * Places the frame's models. Which there are and what each is in is worked out when the packet's entities, or which of
     * them have a component the page gave a model for, aren't what they were; every frame puts each model back where the
     * match has it, whatever the page did with it, and makes another for one it destroyed. What's gone keeps its model till the handlers have run, as one of those
     * may hear why it went.
     */
    protected placeFrame(packet: FramePacket): void;
    /** The rest of the frame, once its handlers have run: takes out what's gone, and runs the @view methods. */
    private show;
    private rearranged;
    /** The models: made for entities seen for the first time, and for those that another call shows now. */
    private collectModels;
    /** A kind drawn by instances: which of its entities they are, and their @view methods. */
    private collectInstances;
    /** The `@view` methods of a class that `shown`'s instances are of, once each of them is known to take no model. */
    private viewsOf;
    private readonly instanceViews;
    private showWith;
    /** Each model's parents, which carry it as they move: the page's own model, or a group for one with none. */
    private attachParents;
    /** What's gone: destroyed, or no longer shown. */
    private dropUnseen;
    /** Takes out one model alone, before what else is gone. */
    private takeOut;
    private drop;
    /** Each at its Transform this frame, blended between ticks, or its Box3D.Body's or Box2D.Body's place. */
    private placeModels;
    /** Each kind's one object in the root, and its instances where the match has them. */
    private placeInstances;
    /** Where `entity` is in its parent, as placeModels places its model: ten numbers of `into`. */
    private readPlace;
    /** One with no Transform, at its physics body's place. */
    private placeBody;
    /**
     * @internal Places `model` by the packet's floats: its position from `p`, its rotation from `r` and its scale from `s`, or
     * the page's own scale where that's -1 (a body has none). A binding whose renderer reads them from an array itself
     * overrides it, and then no number is handed from function to function, for which V8 may make an object of each.
     */
    protected placeAt(model: Model, f: Float32Array, p: number, r: number, s: number): void;
    /** Which controller an animator's bones are of, by its number in the running build. */
    private controllerAt;
    /** Applies deterministic `Animator.Animated` bone poses (`view Shown`) onto the model's matching parts. */
    private applyBones;
}
//# sourceMappingURL=models.d.ts.map