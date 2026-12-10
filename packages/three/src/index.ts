// @purrnet/three: a PurrNet Framework game shown with Three.js (notes/three/README.md). Each entity of a component
// the page gives a model for gets one, made once when it's first seen, placed where the match has it every frame (its
// Transform, blended between ticks), under its parent's object where it has a parent, and taken away when it's gone.
//
//   const sim = await Simulation.load(game, { scene });
//   sim.models(Runner, () => runnerModel.clone());
//   renderer.setAnimationLoop(() => { sim.frame(); renderer.render(scene, camera); });

import { Group, Object3D } from "three";
import {
    Simulation as Core,
    type Component,
    type Entity,
    type Game,
    type LoadOptions,
    type Simulated,
} from "@purrnet/simulation";
import {
    described,
    PurrError,
    simulatedInfo,
    type FramePacket,
    type PacketEntity,
    type PurrPage,
    type Schema,
} from "@purrnet/simulation/binding";

/** Simulation.load's options here: the core's, and where the game's models go. */
export interface ThreeLoadOptions extends LoadOptions {
    /** The object the game's models go in, the scene's root or any object in it. */
    readonly scene: Object3D;
}

/** Makes the model of one entity: called once, when the entity is first seen. */
export type ModelFactory = (entity: Entity) => Object3D;

interface Shown {
    readonly entity: PacketEntity;
    readonly object: Object3D;
    /** A simulated class's object for the entity, and its @view methods, run each frame with the model. */
    readonly views: { readonly of: Simulated; readonly names: readonly string[] } | null;
    /** The page's model (models()), or a group that stands for a parent the page gave none. */
    readonly model: boolean;
    seen: number;
}

/** The game, with Three.js showing it: what @purrnet/simulation's Simulation does, and models. */
export class Simulation extends Core {
    /** Where the game's models go. */
    readonly scene: Object3D;
    private readonly factories: {
        type: number;
        name: string;
        create: (entity: Entity) => Object3D;
        /** The simulated class it was given, whose objects it's handed. */
        simulated: (abstract new () => Simulated) | null;
    }[] = [];
    private readonly shown = new Map<PacketEntity, Shown>();
    private readonly transformType: number;
    private readonly with: PacketEntity[] = [];
    private frames = 0;

    /** @internal Made by load(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions) {
        super(game, page, schema, options);
        this.scene = options.scene;
        this.transformType = schema.types.findIndex(type => type.name === "Transform");
        this.listen(packet => this.show(packet));
    }

    /** @internal */
    static override readonly optionNames: readonly string[] = [...Core.optionNames, "scene"];

    /** @internal */
    static override checkOwnOptions(options: ThreeLoadOptions): void {
        const scene = (options as Partial<ThreeLoadOptions>).scene;
        if (!(scene instanceof Object3D)) {
            throw new PurrError("PWB0011", "Simulation.load from @purrnet/three takes `scene`, the Three.js object the " +
                `game's models go in (\`Simulation.load(game, { scene })\`), and was given ${described(scene)}` +
                (scene && typeof scene === "object" && "isObject3D" in scene
                    ? ": an Object3D of another copy of three; make the page and @purrnet/three use one (a bundler's dedupe)"
                    : ""));
        }
    }

    /** @internal */
    static override create(game: Game, page: PurrPage, schema: Schema, options: ThreeLoadOptions): Simulation {
        return new Simulation(game, page, schema, options);
    }

    /**
     * Shows each entity of `component` with a model `create` makes, once, when the entity is first seen. An entity that
     * has two components the page gives models for gets the model of the one given first.
     */
    models<T extends Simulated>(type: abstract new () => T, create: (object: T) => Object3D): void;
    models<V>(component: Component<V>, create: ModelFactory): void;
    models(given: Component | (abstract new () => Simulated), create: (entity: never) => Object3D): void {
        const info = simulatedInfo(given, "models");
        const component = info ? info.component : given as Component;
        const type = this.typeNumber(component, "models");
        if (component.kind !== "component") {
            throw new PurrError("PWB0011", `models takes a component, and ${component.name} is a ${component.kind}: ` +
                (component.kind === "singleton" ? "a singleton has no entities to show"
                                                : "a command is sent (sim.send), not shown"));
        }
        if (typeof create !== "function") {
            throw new PurrError("PWB0011", `models(${component.name}, ...) takes a function that makes one entity's model, ` +
                `like \`() => model.clone()\`, and was given ${described(create)}`);
        }
        if (this.factories.some(f => f.type === type)) {
            throw new PurrError("PWB0011", `models was given ${component.name} twice: give each component one function, ` +
                "which can choose a model by the entity it's given");
        }
        this.factories.push({
            type, name: component.name, create: create as (entity: Entity) => Object3D,
            simulated: info ? given as abstract new () => Simulated : null,
        });
        this.wantType(type);
    }

    /** The model showing `entity`, or undefined while it has none. */
    modelOf(entity: Entity): Object3D | undefined {
        const shown = this.shown.get(this.entity(entity, "modelOf"));
        return shown?.model ? shown.object : undefined;
    }

    override close(): void {
        for (const shown of this.shown.values()) shown.object.removeFromParent();
        this.shown.clear();
        super.close();
    }

    private show(packet: FramePacket): void {
        const frame = ++this.frames;
        // The models: made for entities seen for the first time
        for (const factory of this.factories) {
            for (const entity of packet.entitiesWith(factory.type, this.with)) {
                let shown = this.shown.get(entity);
                if (!shown) {
                    const of = factory.simulated ? this.objectOf(factory.simulated, entity) : null;
                    const object = factory.create(of ?? entity);
                    if (!(object instanceof Object3D)) {
                        throw new PurrError("PWB0011", `the function models(${factory.name}, ...) was given made ` +
                            `${described(object)}, where it makes a Three.js Object3D (a Mesh, a Group, a model's clone)`);
                    }
                    // The object's own class's views (its own and those above it): a Harvester's under models(Unit)
                    const views = of ? simulatedInfo(of.constructor, "models")?.views ?? [] : [];
                    shown = { entity, object, model: true, seen: frame, views: of && views.length ? { of, names: views } : null };
                    this.shown.set(entity, shown);
                }
                shown.seen = frame;
            }
        }
        // Each model's parents, which carry it as they move: the page's own model, or a group for one with none
        for (const shown of this.shown.values()) {
            if (shown.seen !== frame || !shown.model) continue;
            let child = shown;
            for (let parent = child.entity.parent; parent; parent = parent.parent) {
                let up = this.shown.get(parent);
                if (!up) {
                    up = { entity: parent, object: new Group(), model: false, seen: frame, views: null };
                    this.shown.set(parent, up);
                }
                up.seen = frame;
                if (child.object.parent !== up.object) up.object.add(child.object);
                child = up;
            }
            if (child.object.parent !== this.scene) this.scene.add(child.object);
        }
        // What's gone (destroyed, or no longer shown), and where the rest are
        for (const [entity, shown] of this.shown) {
            if (shown.seen !== frame) {
                shown.object.removeFromParent();
                this.shown.delete(entity);
                continue;
            }
            this.place(packet, shown);
        }
        // The @view methods, once every model is where the match has it
        for (const shown of this.shown.values()) {
            if (!shown.views) continue;
            const of = shown.views.of as unknown as Record<string, (model: Object3D) => void>;
            for (const name of shown.views.names) of[name]!.call(of, shown.object);
        }
    }

    /** Its Transform this frame, blended between ticks, local to its parent's as Three's objects are. */
    private place(packet: FramePacket, shown: Shown): void {
        const at = this.transformType >= 0 ? packet.valueOf(this.transformType, shown.entity) : -1;
        if (at < 0 || !packet.view) return;
        const v = packet.view;
        const o = shown.object;
        o.position.set(v.getFloat32(at, true), v.getFloat32(at + 4, true), v.getFloat32(at + 8, true));
        o.quaternion.set(v.getFloat32(at + 12, true), v.getFloat32(at + 16, true), v.getFloat32(at + 20, true),
                         v.getFloat32(at + 24, true));
        o.scale.set(v.getFloat32(at + 28, true), v.getFloat32(at + 32, true), v.getFloat32(at + 36, true));
    }
}

export { PurrError } from "@purrnet/simulation";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/simulation";
