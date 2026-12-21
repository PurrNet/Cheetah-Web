// @purrnet/three: a PurrNet Cheetah game shown with Three.js (notes/three/README.md). Each entity of a component
// the page gives a model for gets one, made once when it's first seen, placed where the match has it every frame (its
// Transform, blended between ticks), under its parent's object where it has a parent, and taken away when it's gone.
//
//   const sim = await Simulation.load(game, { scene });
//   sim.models(Runner, () => runnerModel.clone());
//   renderer.setAnimationLoop(() => { sim.frame(); renderer.render(scene, camera); });

import { Camera, Group, Matrix4, Object3D, Scene, SkinnedMesh, Vector3 } from "three";
import {
    Simulation as Core,
    type Component,
    type DefinedEntity,
    type Entity,
    type EntityDefinition,
    type EntityInstance,
    type Game,
    type LoadOptions,
    type Simulated,
} from "@purrnet/cheetah";
import {
    described,
    entityInfo,
    PurrError,
    simulatedInfo,
    type DefinedEntityInfo,
    type FramePacket,
    type PacketEntity,
    type PurrPage,
    type Schema,
} from "@purrnet/cheetah/binding";

/** Options for `Simulation.load`, with the scene for the game's models. */
export interface ThreeLoadOptions extends LoadOptions {
    /** Where the game's models go: the scene or any object in it. */
    readonly scene: Object3D;
}

/** Makes the model for one entity. Runs once, when the entity first shows. */
export type ModelFactory = (entity: Entity) => Object3D;

interface Shown {
    readonly entity: PacketEntity;
    readonly object: Object3D;
    /** Each simulated component's object for the entity, and its @view methods, run each frame with the model. */
    readonly views: readonly { readonly of: Simulated; readonly names: readonly string[] }[];
    /** The page's model (models()), or a group that stands for a parent the page gave none. */
    readonly model: boolean;
    seen: number;
    /** Cached named bones/joints inside `object`, mapped by controller bone index. */
    boneLookup?: Map<string, Object3D>;
    bones?: (Object3D | null)[];
    boneCount?: number;
}

/** Runs the game and shows its entities with Three.js models. */
export class Simulation extends Core {
    /** Where the game's models go. */
    readonly scene: Object3D;
    private readonly factories: {
        type: number;
        name: string;
        create: (entity: Entity) => Object3D;
        /** The simulated class it was given, whose objects it's handed. */
        simulated: (abstract new () => Simulated) | null;
        /** The defined entity bundle it was given, whose live entity objects it's handed. */
        defined: DefinedEntityInfo | null;
    }[] = [];
    private readonly shown = new Map<PacketEntity, Shown>();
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
    private readonly previous: Shown[] = [];
    private frames = 0;

    /** @internal Made by load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions) {
        super(game, page, schema, options);
        this.scene = options.scene;
        this.cachePoseOffsets(schema);
        this.listen(packet => this.show(packet));
    }

    protected override onLayoutReload(schema: Schema): void {
        this.cachePoseOffsets(schema);
    }

    private cachePoseOffsets(schema: Schema): void {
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

    /** @internal */
    static override readonly optionNames: readonly string[] = [...Core.optionNames, "scene"];

    /** @internal */
    static override checkOwnOptions(options: ThreeLoadOptions): void {
        const scene = (options as Partial<ThreeLoadOptions>).scene;
        if (!(scene instanceof Object3D)) {
            throw new PurrError("PWB0011", "Simulation.load from @purrnet/three needs a scene, " +
                `\`Simulation.load(game, { scene })\`, not ${described(scene)}` + (scene && typeof scene === "object" && "isObject3D" in scene
                    ? " from another copy of three. Make the page and @purrnet/three share one (your bundler's dedupe)." : ""));
        }
    }

    /** @internal */
    static override create(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions): Simulation {
        return new Simulation(game, page, schema, options);
    }

    /**
     * Shows each entity of `component` with the model `create` returns. `create` runs once per entity. If an entity matches
     * two calls, the first one wins.
     */
    models<D extends EntityDefinition>(def: DefinedEntity<D>, create: (entity: EntityInstance<D>) => Object3D): void;
    models<T extends Simulated>(type: abstract new () => T, create: (object: T) => Object3D): void;
    models<V>(component: Component<V>, create: ModelFactory): void;
    models(given: Component | (abstract new () => Simulated) | DefinedEntity, create: (entity: never) => Object3D): void {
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
            type, name: component.name, create: create as (entity: Entity) => Object3D,
            simulated: info ? given as abstract new () => Simulated : null,
            defined: def,
        });
        this.wantType(type);
        if (this.body3dType >= 0) this.wantType(this.body3dType);
        if (this.body2dType >= 0) this.wantType(this.body2dType);
        if (this.animatedType >= 0) this.wantType(this.animatedType);
        if (this.animatedLocalType >= 0) this.wantType(this.animatedLocalType);
    }

    /** The model showing `entity`, or undefined. */
    modelOf(entity: Entity): Object3D | undefined {
        const shown = this.shown.get(this.entity(entity, "modelOf"));
        return shown?.model ? shown.object : undefined;
    }

    /** The scene the camera is taken from as it's drawn (Three.js calls a Scene's onBeforeRender with it), and what it had. */
    private drawn: { scene: Scene; before: Scene["onBeforeRender"] } | null = null;
    private readonly toWorld = new Matrix4();
    private readonly eye = new Vector3();
    private readonly look = new Vector3();

    /**
     * Runs a frame: reads the page's devices, runs the ticks that are due and updates the models. The camera the scene
     * was last drawn with (`renderer.render(scene, camera)`) is what `devices.camera` asks in an input's sample, unless
     * the page named one (`Simulation.load(game, { scene, camera })`, `sim.camera(camera)`).
     */
    override frame(): void {
        this.followDrawing();
        super.frame();
    }

    /** Hears the camera each time the Scene the models are in is drawn: the root of `scene`, once it has one. */
    private followDrawing(): void {
        let root: Object3D = this.scene;
        while (root.parent) root = root.parent;
        if (!(root instanceof Scene) || this.drawn?.scene === root) return;
        this.stopFollowing();
        const before = root.onBeforeRender;
        this.drawn = { scene: root, before };
        root.onBeforeRender = (renderer, scene, camera, ...rest) => {
            this.drawnWith(camera);
            before.call(root, renderer, scene, camera, ...rest);
        };
    }

    private stopFollowing(): void {
        if (this.drawn) this.drawn.scene.onBeforeRender = this.drawn.before;
        this.drawn = null;
    }

    private drawnWith(camera: Camera): void {
        // A camera the page named (load's `camera`, sim.camera(...)) is asked instead
        if (this.namedCamera) return;
        // Three.js updated the camera's world matrix before it called this
        this.toWorld.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
        camera.getWorldPosition(this.eye);
        camera.getWorldDirection(this.look);
        this.pageCamera(this.toWorld.elements, this.eye, this.look, camera);
    }

    override close(): void {
        this.stopFollowing();
        for (const shown of this.shown.values()) shown.object.removeFromParent();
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
                const of = view.of as unknown as Record<string, (model: Object3D) => void>;
                for (const name of view.names) of[name]!.call(of, shown.object);
            }
        }
    }

    private collectModels(packet: FramePacket, frame: number): void {
        let next = 0;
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
                    const object = factory.create(defObj ?? of ?? entity);
                    if (!(object instanceof Object3D)) {
                        throw new PurrError("PWB0011", `models(${factory.name}, ...) must return a Three.js Object3D, like a Mesh, a Group or model.clone(), not ${described(object)}`);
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
        // Each model's parents, which carry it as they move: the page's own model, or a group for one with none
        for (const shown of this.shown.values()) {
            if (shown.seen !== frame || !shown.model) continue;
            let child = shown;
            for (let parent = child.entity.parent; parent; parent = parent.parent) {
                let up = this.shown.get(parent);
                if (!up) {
                    up = { entity: parent, object: new Group(), model: false, seen: frame, views: [] };
                    this.shown.set(parent, up);
                }
                up.seen = frame;
                if (child.object.parent !== up.object) {
                    // A hierarchy reversal can put the new parent below us in the previous frame.
                    for (let at: Object3D | null = up.object.parent; at; at = at.parent) {
                        if (at === child.object) { up.object.removeFromParent(); break; }
                    }
                    up.object.add(child.object);
                }
                child = up;
            }
            if (child.object.parent !== this.scene) this.scene.add(child.object);
        }
    }

    private placeModels(packet: FramePacket, frame: number): boolean {
        // What's gone (destroyed, or no longer shown), and where the rest are
        let hasViews = false;
        for (const shown of this.shown.values()) {
            if (shown.seen !== frame) {
                shown.object.removeFromParent();
                this.shown.delete(shown.entity);
                continue;
            }
            this.place(packet, shown);
            if (shown.views.length) hasViews = true;
        }
        return hasViews;
    }

    /** Its Transform, Box3D.Body or Box2D.Body this frame, blended between ticks, zero allocations. */
    private place(packet: FramePacket, shown: Shown): void {
        if (!packet.view) return;
        const v = packet.view;
        const o = shown.object;
        const at = this.transformType >= 0 ? packet.valueOf(this.transformType, shown.entity) : -1;
        if (at >= 0) {
            // Packet Transform stores local TRS, even on the frame the parent changes.
            o.position.set(v.getFloat32(at, true), v.getFloat32(at + 4, true), v.getFloat32(at + 8, true));
            o.quaternion.set(v.getFloat32(at + 12, true), v.getFloat32(at + 16, true), v.getFloat32(at + 20, true),
                             v.getFloat32(at + 24, true));
            o.scale.set(v.getFloat32(at + 28, true), v.getFloat32(at + 32, true), v.getFloat32(at + 36, true));
            this.applyBones(packet, shown);
            return;
        }
        const b3 = this.body3dType >= 0 && this.body3dPosOffset >= 0 && this.body3dRotOffset >= 0
            ? packet.valueOf(this.body3dType, shown.entity) : -1;
        if (b3 >= 0) {
            const p = b3 + this.body3dPosOffset;
            const r = b3 + this.body3dRotOffset;
            o.position.set(v.getFloat32(p, true), v.getFloat32(p + 4, true), v.getFloat32(p + 8, true));
            o.quaternion.set(v.getFloat32(r, true), v.getFloat32(r + 4, true), v.getFloat32(r + 8, true),
                             v.getFloat32(r + 12, true));
            this.applyBones(packet, shown);
            return;
        }
        const b2 = this.body2dType >= 0 && this.body2dPosOffset >= 0 && this.body2dAngleOffset >= 0
            ? packet.valueOf(this.body2dType, shown.entity) : -1;
        if (b2 >= 0) {
            const p = b2 + this.body2dPosOffset;
            const angle = v.getFloat32(b2 + this.body2dAngleOffset, true);
            o.position.set(v.getFloat32(p, true), v.getFloat32(p + 4, true), 0);
            const half = angle * 0.5;
            o.quaternion.set(0, 0, Math.sin(half), Math.cos(half));
        }
        this.applyBones(packet, shown);
    }

    /** Applies deterministic `Animator.Animated` bone poses (`view Shown`) onto matching Three.js bones/nodes. */
    private applyBones(packet: FramePacket, shown: Shown): void {
        if (this.animatedLocalType < 0 || this.animPoseOffset < 0 || this.animPoseElem !== 40 || !packet.view) return;
        const v = packet.view;
        const localAt = packet.valueOf(this.animatedLocalType, shown.entity, true);
        if (localAt < 0) return;
        const poseEntry = packet.entry(v.getUint32(localAt + this.animPoseOffset, true));
        if (!poseEntry || poseEntry.length < 40) return;
        const bcount = Math.floor(poseEntry.length / 40);
        if (!shown.bones || shown.boneCount !== bcount) {
            if (!shown.boneLookup) {
                const lookup = new Map<string, Object3D>();
                shown.object.traverse(child => {
                    if (child.name && !lookup.has(child.name)) lookup.set(child.name, child);
                    if (child instanceof SkinnedMesh && child.skeleton) {
                        for (const bone of child.skeleton.bones) {
                            if (bone.name) lookup.set(bone.name, bone);
                        }
                    }
                });
                shown.boneLookup = lookup;
            }
            const resolved: (Object3D | null)[] = new Array(bcount).fill(null);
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
                        resolved[i] = shown.boneLookup.get(name) ?? null;
                    }
                }
            }
            shown.bones = resolved;
            shown.boneCount = bcount;
        }
        const bones = shown.bones;
        for (let i = 0; i < bcount; i++) {
            const bone = bones[i];
            if (!bone) continue;
            const o = poseEntry.at + i * 40;
            bone.position.set(v.getFloat32(o, true), v.getFloat32(o + 4, true), v.getFloat32(o + 8, true));
            bone.quaternion.set(
                v.getFloat32(o + 12, true), v.getFloat32(o + 16, true),
                v.getFloat32(o + 20, true), v.getFloat32(o + 24, true),
            );
            bone.scale.set(v.getFloat32(o + 28, true), v.getFloat32(o + 32, true), v.getFloat32(o + 36, true));
        }
    }
}

export { PurrError, Session } from "@purrnet/cheetah";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/cheetah";
