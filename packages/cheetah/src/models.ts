// Shows a match with a renderer's own models, whichever renderer it is (notes/three/renderers.md). Each entity of a
// component the page gives a model for gets one, made once when it's first seen, placed where the match has it every
// frame (its Transform, blended between ticks), under its parent's model where it has a parent, and taken away when it's
// gone. A renderer's binding (@purrnet/three) extends this with what only it knows: how its models are put in each
// other, moved and resized.

import { boundEntities, simulatedInfo, entityInfo, type DefinedEntity, type DefinedEntityInfo, type EntityDefinition, type EntityInstance, type Simulated } from "./authoring.js";
import { described, PurrError } from "./errors.js";
import type { FramePacket, PacketEntity } from "./packet.js";
import { Simulation, type LoadOptions, type PurrPage, type Schema } from "./simulation.js";
import type { Component, Entity, Game } from "./types.js";

interface Shown<Model> {
    readonly entity: PacketEntity;
    readonly object: Model;
    /** Each simulated component's object for the entity, and its @view methods, run each frame with the model. */
    readonly views: readonly { readonly of: Simulated; readonly names: readonly string[] }[];
    /** The page's model (models()), or a group that stands for a parent the page gave none. */
    readonly model: boolean;
    seen: number;
    /** Cached named bones/joints inside `object`, mapped by controller bone index. */
    boneLookup?: ReadonlyMap<string, Model>;
    bones?: (Model | null)[];
    boneCount?: number;
    /** While the model has none of the bones, as one still being loaded: the frames until it's searched again. */
    boneWait?: number;
    /** What else of it the match moves (`makeParts`), as of `partsOf`, its version. */
    parts?: unknown;
    partsOf?: number;
}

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

/** Runs the game and shows its entities with models of the renderer's `Model` type. */
export abstract class ModelSimulation<Model extends object> extends Simulation {
    private readonly factories: {
        type: number;
        name: string;
        create: (entity: Entity) => Model;
        /** The simulated class it was given, whose objects it's handed. */
        simulated: (abstract new () => Simulated) | null;
        /** The defined entity bundle it was given, whose live entity objects it's handed. */
        defined: DefinedEntityInfo | null;
    }[] = [];
    private readonly shown = new Map<PacketEntity, Shown<Model>>();
    /** Every object that stands for an entity (`standsForEntity`). */
    private readonly standing = new WeakSet<Model>();
    private readonly parts: ModelParts<Model> | null;
    private transformType = -1;
    private body3dType = -1;
    private body3dPosOffset = -1;
    private body3dRotOffset = -1;
    private body2dType = -1;
    private body2dPosOffset = -1;
    private body2dAngleOffset = -1;
    private animatedType = -1;
    private animatedLocalType = -1;
    private animPoseOffset = -1;
    private animPoseElem = 0;
    private animBonesOffset = -1;
    private animBonesElem = 0;
    private readonly textDecoder = new TextDecoder();
    private readonly with: PacketEntity[] = [];
    // Most component rows keep their order. A hint from the preceding pass avoids
    // probing the model map again, but the packet identity must still match.
    private readonly previous: Shown<Model>[] = [];
    private frames = 0;

    /** @internal Made by a binding's load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: LoadOptions) {
        super(game, page, schema, options);
        this.parts = this.makeParts({
            want: type => this.wantType(type), isOurs: given => this.matchesGame(given), isModel: object => this.standsForEntity(object),
        });
        this.cachePoseOffsets(schema);
        this.listen(packet => this.show(packet));
    }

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
    protected discard(model: Model): void { this.detach(model); }
    /** Places `model` in its parent: a position in the match's units (y up), and a rotation as a quaternion. */
    protected abstract move(model: Model, x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number): void;
    /** Sizes `model`. Not called for a physics body, which has no scale, so the page's own stays. */
    protected abstract resize(model: Model, x: number, y: number, z: number): void;
    /** The parts of `model` the match's animator poses, by name: none of another entity's model under it (`standsForEntity`). */
    protected bonesOf(_model: Model): ReadonlyMap<string, Model> { return new Map(); }
    /** What moves a car's wheels in its model (a WheelCollider's `mesh`), or null for a renderer that moves none. Called once, as it's made. */
    protected makeParts(_host: ModelPartsHost<Model>): ModelParts<Model> | null { return null; }

    /** Whether `model` is an entity's own: one under another, as a rider on its horse, is no part of it. */
    protected standsForEntity(model: Model): boolean { return this.standing.has(model); }

    /** flatCamera's matrices, by columns: where the camera is, its projection's inverse, and the one times the other. */
    private readonly flat = { view: new Float64Array(16), lens: new Float64Array(16), toWorld: new Float64Array(16) };

    /**
     * For a 2D renderer, whose camera is no object in the game: what `devices.camera` asks in an input's sample, from where
     * three places of the canvas are in the match: its middle, the middle of its right edge and the middle of its top
     * edge. That's an orthographic camera looking down -z from 10 in front of the game, with 20 in its view.
     */
    protected flatCamera(x: number, y: number, rightX: number, rightY: number, topX: number, topY: number): void {
        const right = Math.hypot(rightX - x, rightY - y), top = Math.hypot(topX - x, topY - y);
        if (this.namedCamera || !(right > 0 && top > 0)) return;
        const { view, lens, toWorld } = this.flat, cos = (rightX - x) / right, sin = (rightY - y) / right;
        view.set([cos, sin, 0, 0, -sin, cos, 0, 0, 0, 0, 1, 0, x, y, 10, 1]);
        lens.set([right, 0, 0, 0, 0, top, 0, 0, 0, 0, -10, 0, 0, 0, -10, 1]);
        toWorld.set([rightX - x, rightY - y, 0, 0, topX - x, topY - y, 0, 0, 0, 0, -10, 0, x, y, 0, 1]);
        this.pageCamera(toWorld, { x, y, z: 10 }, { x: 0, y: 0, z: -1 },
            { matrixWorld: { elements: view }, projectionMatrixInverse: { elements: lens } });
    }

    protected override onLayoutReload(schema: Schema): void {
        this.cachePoseOffsets(schema);
        // The build that runs now numbers its types its own way
        for (const factory of this.factories) factory.type = schema.types.findIndex(type => type.name === factory.name);
        if (this.factories.length) this.wantShown();
    }

    /** Has the packet hold what the models are placed by. */
    private wantShown(): void {
        for (const factory of this.factories) this.wantType(factory.type);
        for (const type of [this.body3dType, this.body2dType, this.animatedType, this.animatedLocalType]) this.wantType(type);
        this.parts?.ready();
    }

    private cachePoseOffsets(schema: Schema): void {
        this.parts?.layout(schema);
        this.transformType = schema.types.findIndex(type => type.name === "Transform");
        this.body3dType = schema.types.findIndex(type => type.name === "Box3D.Body");
        const b3 = this.body3dType >= 0 ? schema.types[this.body3dType] : undefined;
        this.body3dPosOffset = b3?.fields.find(f => f.name === "position")?.offset ?? -1;
        this.body3dRotOffset = b3?.fields.find(f => f.name === "rotation")?.offset ?? -1;
        this.body2dType = schema.types.findIndex(type => type.name === "Box2D.Body");
        const b2 = this.body2dType >= 0 ? schema.types[this.body2dType] : undefined;
        this.body2dPosOffset = b2?.fields.find(f => f.name === "position")?.offset ?? -1;
        this.body2dAngleOffset = b2?.fields.find(f => f.name === "angle")?.offset ?? -1;
        this.animatedType = schema.types.findIndex(type => type.name === "Animator.Animated");
        const animType = this.animatedType >= 0 ? schema.types[this.animatedType] : undefined;
        this.animatedLocalType = typeof animType?.local === "number" ? animType.local : -1;
        const animLocal = this.animatedLocalType >= 0 ? schema.types[this.animatedLocalType] : undefined;
        const poseField = animLocal?.fields.find(f => f.name === "pose");
        const bonesField = animLocal?.fields.find(f => f.name === "boneNames");
        this.animPoseOffset = poseField?.offset ?? -1;
        this.animPoseElem = poseField?.element ?? 0;
        this.animBonesOffset = bonesField?.offset ?? -1;
        this.animBonesElem = bonesField?.element ?? 0;
    }

    /**
     * Shows each entity of `component` with the model `create` returns. `create` runs once per entity. If an entity matches
     * two calls, the first one wins.
     */
    models<D extends EntityDefinition>(def: DefinedEntity<D>, create: (entity: EntityInstance<D>) => Model): void;
    models<T extends Simulated>(type: abstract new () => T, create: (object: T) => Model): void;
    models<V>(component: Component<V>, create: (entity: Entity) => Model): void;
    models(given: Component | (abstract new () => Simulated) | DefinedEntity, create: (entity: never) => Model): void {
        const def = entityInfo(given, "models");
        const info = def ? null : simulatedInfo(given, "models");
        const component = def ? def.component : info ? info.component : given as Component;
        const type = this.typeNumber(component, "models");
        if (component.kind !== "component") {
            throw new PurrError("PWB0011", `models needs a component, and ${component.name} is a ${component.kind}. ` +
                (component.kind === "singleton" ? "A singleton has no entities to show." : "Send a command with sim.send."));
        }
        if (typeof create !== "function") {
            throw new PurrError("PWB0011", `models(${component.name}, ...) needs a function that makes a model, ` +
                `like \`() => model.clone()\`, not ${described(create)}`);
        }
        if (this.factories.some(f => f.type === type)) {
            throw new PurrError("PWB0011", `models was called twice for ${component.name}. Use one function and pick the model by its entity.`);
        }
        this.factories.push({
            type, name: component.name, create: create as (entity: Entity) => Model,
            simulated: info ? given as abstract new () => Simulated : null,
            defined: def,
        });
        this.wantShown();
        if (!this.parts && def) this.sayUnmoved(def);
    }

    /** A wheel that names what it moves in its car's model, shown by a renderer whose binding moves none. */
    private sayUnmoved(info: DefinedEntityInfo): void {
        const def = boundEntities.find(bound => bound.info === info)?.def;
        for (const { key, componentName } of info.slots) {
            const mesh = componentName === "Box3D.Wheel" ? (def?.components[key] as { readonly mesh?: string } | undefined)?.mesh : undefined;
            if (mesh === undefined) continue;
            console.error(new PurrError("PWB0011", `${info.name}.${key} moves "${mesh}", and this renderer's binding moves no wheels. ` +
                `Leave \`mesh\` out and place the wheel in a @view by its worldPose(), or give the binding a makeParts, as @purrnet/three has.`).message);
        }
    }

    /** The model showing `entity`, or undefined. */
    modelOf(entity: Entity): Model | undefined {
        const shown = this.shown.get(this.entity(entity, "modelOf"));
        return shown?.model ? shown.object : undefined;
    }

    override close(): void {
        for (const shown of this.shown.values()) this.discard(shown.object);
        this.shown.clear();
        this.previous.length = 0;
        super.close();
    }

    private show(packet: FramePacket): void {
        const frame = ++this.frames;
        this.collectModels(packet, frame);
        this.attachParents(frame);
        if (!this.placeModels(packet, frame)) return;
        // The @view methods, once every model is where the match has it
        for (const shown of this.shown.values()) {
            for (const view of shown.views) {
                const of = view.of as unknown as Record<string, (model: Model) => void>;
                for (const name of view.names) of[name]!.call(of, shown.object);
            }
        }
    }

    private collectModels(packet: FramePacket, frame: number): void {
        let next = 0;
        if (this.factories.length) this.parts?.ready();
        // The models: made for entities seen for the first time
        for (const factory of this.factories) {
            const entities = packet.entitiesWith(factory.type, this.with);
            for (let i = 0; i < entities.length; i++) {
                const entity = entities[i]!;
                const prior = this.previous[next];
                let shown = prior?.entity === entity ? prior : this.shown.get(entity);
                if (!shown) {
                    const defObj = factory.defined ? this.definedObjectOf(factory.defined, entity) : null;
                    const of = factory.simulated ? this.objectOf(factory.simulated, entity) : null;
                    const object: unknown = factory.create(defObj ?? of ?? entity);
                    if (!this.isModel(object)) {
                        throw new PurrError("PWB0011", `models(${factory.name}, ...) must return ${this.modelKind}, not ${described(object)}`);
                    }
                    // The object's own class's views (its own and those above it): a Harvester's under models(Unit),
                    // or every Simulated component's views under models(Crate)
                    const views: { readonly of: Simulated; readonly names: readonly string[] }[] = [];
                    if (of) {
                        const names = simulatedInfo(of.constructor, "models")?.views ?? [];
                        if (names.length) views.push({ of, names });
                    } else if (factory.defined) {
                        for (const v of factory.defined.views) {
                            if (v.names.length) views.push({ of: this.objectOf(v.simulated, entity), names: v.names });
                        }
                    }
                    this.standing.add(object);
                    shown = { entity, object, model: true, seen: frame, views };
                    this.shown.set(entity, shown);
                }
                shown.seen = frame;
                this.previous[next++] = shown;
            }
        }
        this.previous.length = next;
    }

    private attachParents(frame: number): void {
        const root = this.root;
        // Each model's parents, which carry it as they move: the page's own model, or a group for one with none
        for (const shown of this.shown.values()) {
            if (shown.seen !== frame || !shown.model) continue;
            let child = shown;
            for (let parent = child.entity.parent; parent; parent = parent.parent) {
                let up = this.shown.get(parent);
                if (!up) {
                    up = { entity: parent, object: this.makeGroup(), model: false, seen: frame, views: [] };
                    this.standing.add(up.object);
                    this.shown.set(parent, up);
                }
                up.seen = frame;
                if (this.modelParent(child.object) !== up.object) {
                    // A hierarchy reversal can put the new parent below us in the previous frame.
                    for (let at = this.modelParent(up.object); at; at = this.modelParent(at)) {
                        if (at === child.object) { this.detach(up.object); break; }
                    }
                    this.attach(up.object, child.object);
                }
                child = up;
            }
            if (this.modelParent(child.object) !== root) this.attach(root, child.object);
        }
    }

    private placeModels(packet: FramePacket, frame: number): boolean {
        // What's gone (destroyed, or no longer shown), and where the rest are
        let hasViews = false;
        const parts = this.parts;
        for (const shown of this.shown.values()) {
            if (shown.seen !== frame) {
                this.discard(shown.object);
                this.shown.delete(shown.entity);
                continue;
            }
            this.place(packet, shown);
            if (parts) {
                if (shown.partsOf !== parts.version) {
                    shown.parts = shown.model ? parts.of(packet, shown.entity) : null;
                    shown.partsOf = parts.version;
                }
                if (shown.parts) parts.place(packet, shown.entity, shown.object, shown.parts);
            }
            if (shown.views.length) hasViews = true;
        }
        return hasViews;
    }

    /** Its Transform, Box3D.Body or Box2D.Body this frame, blended between ticks, zero allocations. */
    private place(packet: FramePacket, shown: Shown<Model>): void {
        if (!packet.view) return;
        const v = packet.view;
        const o = shown.object;
        const at = this.transformType >= 0 ? packet.valueOf(this.transformType, shown.entity) : -1;
        if (at >= 0) {
            // Packet Transform stores local TRS, even on the frame the parent changes.
            this.placeAt(v, at, o);
            this.applyBones(packet, shown);
            return;
        }
        const b3 = this.body3dType >= 0 && this.body3dPosOffset >= 0 && this.body3dRotOffset >= 0
            ? packet.valueOf(this.body3dType, shown.entity) : -1;
        if (b3 >= 0) {
            const p = b3 + this.body3dPosOffset;
            const r = b3 + this.body3dRotOffset;
            this.move(o, v.getFloat32(p, true), v.getFloat32(p + 4, true), v.getFloat32(p + 8, true),
                v.getFloat32(r, true), v.getFloat32(r + 4, true), v.getFloat32(r + 8, true), v.getFloat32(r + 12, true));
            this.applyBones(packet, shown);
            return;
        }
        const b2 = this.body2dType >= 0 && this.body2dPosOffset >= 0 && this.body2dAngleOffset >= 0
            ? packet.valueOf(this.body2dType, shown.entity) : -1;
        if (b2 >= 0) {
            const p = b2 + this.body2dPosOffset;
            const half = v.getFloat32(b2 + this.body2dAngleOffset, true) * 0.5;
            this.move(o, v.getFloat32(p, true), v.getFloat32(p + 4, true), 0, 0, 0, Math.sin(half), Math.cos(half));
        }
        this.applyBones(packet, shown);
    }

    /** Places `model` by the 40 bytes of a Transform at `at`: position, rotation, scale. */
    private placeAt(v: DataView, at: number, model: Model): void {
        this.move(model, v.getFloat32(at, true), v.getFloat32(at + 4, true), v.getFloat32(at + 8, true),
            v.getFloat32(at + 12, true), v.getFloat32(at + 16, true), v.getFloat32(at + 20, true), v.getFloat32(at + 24, true));
        this.resize(model, v.getFloat32(at + 28, true), v.getFloat32(at + 32, true), v.getFloat32(at + 36, true));
    }

    /** Applies deterministic `Animator.Animated` bone poses (`view Shown`) onto the model's matching parts. */
    private applyBones(packet: FramePacket, shown: Shown<Model>): void {
        if (this.animatedLocalType < 0 || this.animPoseOffset < 0 || this.animPoseElem !== 40 || !packet.view) return;
        const v = packet.view;
        const localAt = packet.valueOf(this.animatedLocalType, shown.entity, true);
        if (localAt < 0) return;
        const poseEntry = packet.entry(v.getUint32(localAt + this.animPoseOffset, true));
        if (!poseEntry || poseEntry.length < 40) return;
        const bcount = Math.floor(poseEntry.length / 40);
        if (shown.boneWait && --shown.boneWait === 0) {
            delete shown.bones;
            delete shown.boneLookup;
        }
        if (!shown.bones || shown.boneCount !== bcount) {
            const lookup = shown.boneLookup ??= this.bonesOf(shown.object);
            const resolved: (Model | null)[] = new Array(bcount).fill(null);
            if (this.animBonesOffset >= 0 && this.animBonesElem > 0) {
                const namesEntry = packet.entry(v.getUint32(localAt + this.animBonesOffset, true));
                if (namesEntry) {
                    const ncount = Math.min(bcount, Math.floor(namesEntry.length / this.animBonesElem));
                    for (let i = 0; i < ncount; i++) {
                        const strEntry = packet.entry(v.getUint32(namesEntry.at + i * this.animBonesElem, true));
                        if (!strEntry) continue;
                        const name = this.textDecoder.decode(
                            new Uint8Array(v.buffer, v.byteOffset + strEntry.at, strEntry.length).slice(),
                        );
                        resolved[i] = lookup.get(name) ?? null;
                    }
                }
            }
            shown.bones = resolved;
            shown.boneWait = resolved.some(bone => bone) ? 0 : 10;
            shown.boneCount = bcount;
        }
        const bones = shown.bones;
        for (let i = 0; i < bcount; i++) {
            const bone = bones[i];
            if (bone) this.placeAt(v, poseEntry.at + i * 40, bone);
        }
    }
}
