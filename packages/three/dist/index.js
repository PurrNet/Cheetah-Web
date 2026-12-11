// @purrnet/three: a PurrNet Framework game shown with Three.js (notes/three/README.md). Each entity of a component
// the page gives a model for gets one, made once when it's first seen, placed where the match has it every frame (its
// Transform, blended between ticks), under its parent's object where it has a parent, and taken away when it's gone.
//
//   const sim = await Simulation.load(game, { scene });
//   sim.models(Runner, () => runnerModel.clone());
//   renderer.setAnimationLoop(() => { sim.frame(); renderer.render(scene, camera); });
import { Group, Object3D } from "three";
import { Simulation as Core, } from "@purrnet/simulation";
import { described, entityInfo, PurrError, simulatedInfo, } from "@purrnet/simulation/binding";
/** The game, with Three.js showing it: what @purrnet/simulation's Simulation does, and models. */
export class Simulation extends Core {
    /** Where the game's models go. */
    scene;
    factories = [];
    shown = new Map();
    transformType = -1;
    body3dType = -1;
    body3dPosOffset = -1;
    body3dRotOffset = -1;
    body2dType = -1;
    body2dPosOffset = -1;
    body2dAngleOffset = -1;
    with = [];
    frames = 0;
    /** @internal Made by load(). */
    constructor(game, page, schema, options) {
        super(game, page, schema, options);
        this.scene = options.scene;
        this.cachePoseOffsets(schema);
        this.listen(packet => this.show(packet));
    }
    onLayoutReload(schema) {
        this.cachePoseOffsets(schema);
    }
    cachePoseOffsets(schema) {
        this.transformType = schema.types.findIndex(type => type.name === "Transform");
        this.body3dType = schema.types.findIndex(type => type.name === "Box3D.Body");
        const b3 = this.body3dType >= 0 ? schema.types[this.body3dType] : undefined;
        this.body3dPosOffset = b3?.fields.find(f => f.name === "position")?.offset ?? -1;
        this.body3dRotOffset = b3?.fields.find(f => f.name === "rotation")?.offset ?? -1;
        this.body2dType = schema.types.findIndex(type => type.name === "Box2D.Body");
        const b2 = this.body2dType >= 0 ? schema.types[this.body2dType] : undefined;
        this.body2dPosOffset = b2?.fields.find(f => f.name === "position")?.offset ?? -1;
        this.body2dAngleOffset = b2?.fields.find(f => f.name === "angle")?.offset ?? -1;
    }
    /** @internal */
    static optionNames = [...Core.optionNames, "scene"];
    /** @internal */
    static checkOwnOptions(options) {
        const scene = options.scene;
        if (!(scene instanceof Object3D)) {
            throw new PurrError("PWB0011", "Simulation.load from @purrnet/three takes `scene`, the Three.js object the " +
                `game's models go in (\`Simulation.load(game, { scene })\`), and was given ${described(scene)}` +
                (scene && typeof scene === "object" && "isObject3D" in scene
                    ? ": an Object3D of another copy of three; make the page and @purrnet/three use one (a bundler's dedupe)"
                    : ""));
        }
    }
    /** @internal */
    static create(game, page, schema, options) {
        return new Simulation(game, page, schema, options);
    }
    models(given, create) {
        const def = entityInfo(given, "models");
        const info = def ? null : simulatedInfo(given, "models");
        const component = def ? def.component : info ? info.component : given;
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
            type, name: component.name, create: create,
            simulated: info ? given : null,
            defined: def,
        });
        this.wantType(type);
        if (this.body3dType >= 0)
            this.wantType(this.body3dType);
        if (this.body2dType >= 0)
            this.wantType(this.body2dType);
    }
    /** The model showing `entity`, or undefined while it has none. */
    modelOf(entity) {
        const shown = this.shown.get(this.entity(entity, "modelOf"));
        return shown?.model ? shown.object : undefined;
    }
    close() {
        for (const shown of this.shown.values())
            shown.object.removeFromParent();
        this.shown.clear();
        super.close();
    }
    show(packet) {
        const frame = ++this.frames;
        // The models: made for entities seen for the first time
        for (const factory of this.factories) {
            for (const entity of packet.entitiesWith(factory.type, this.with)) {
                let shown = this.shown.get(entity);
                if (!shown) {
                    const defObj = factory.defined ? this.definedObjectOf(factory.defined, entity) : null;
                    const of = factory.simulated ? this.objectOf(factory.simulated, entity) : null;
                    const object = factory.create(defObj ?? of ?? entity);
                    if (!(object instanceof Object3D)) {
                        throw new PurrError("PWB0011", `the function models(${factory.name}, ...) was given made ` +
                            `${described(object)}, where it makes a Three.js Object3D (a Mesh, a Group, a model's clone)`);
                    }
                    // The object's own class's views (its own and those above it): a Harvester's under models(Unit),
                    // or every Simulated component's views under models(Crate)
                    const views = [];
                    if (of) {
                        const names = simulatedInfo(of.constructor, "models")?.views ?? [];
                        if (names.length)
                            views.push({ of, names });
                    }
                    else if (factory.defined) {
                        for (const v of factory.defined.views) {
                            if (v.names.length)
                                views.push({ of: this.objectOf(v.simulated, entity), names: v.names });
                        }
                    }
                    shown = { entity, object, model: true, seen: frame, views };
                    this.shown.set(entity, shown);
                }
                shown.seen = frame;
            }
        }
        // Each model's parents, which carry it as they move: the page's own model, or a group for one with none
        for (const shown of this.shown.values()) {
            if (shown.seen !== frame || !shown.model)
                continue;
            let child = shown;
            for (let parent = child.entity.parent; parent; parent = parent.parent) {
                let up = this.shown.get(parent);
                if (!up) {
                    up = { entity: parent, object: new Group(), model: false, seen: frame, views: [] };
                    this.shown.set(parent, up);
                }
                up.seen = frame;
                if (child.object.parent !== up.object)
                    up.object.add(child.object);
                child = up;
            }
            if (child.object.parent !== this.scene)
                this.scene.add(child.object);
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
            for (const view of shown.views) {
                const of = view.of;
                for (const name of view.names)
                    of[name].call(of, shown.object);
            }
        }
    }
    /** Its Transform, Box3D.Body or Box2D.Body this frame, blended between ticks, zero allocations. */
    place(packet, shown) {
        if (!packet.view)
            return;
        const v = packet.view;
        const o = shown.object;
        const at = this.transformType >= 0 ? packet.valueOf(this.transformType, shown.entity) : -1;
        if (at >= 0) {
            o.position.set(v.getFloat32(at, true), v.getFloat32(at + 4, true), v.getFloat32(at + 8, true));
            o.quaternion.set(v.getFloat32(at + 12, true), v.getFloat32(at + 16, true), v.getFloat32(at + 20, true), v.getFloat32(at + 24, true));
            o.scale.set(v.getFloat32(at + 28, true), v.getFloat32(at + 32, true), v.getFloat32(at + 36, true));
            return;
        }
        const b3 = this.body3dType >= 0 && this.body3dPosOffset >= 0 && this.body3dRotOffset >= 0
            ? packet.valueOf(this.body3dType, shown.entity) : -1;
        if (b3 >= 0) {
            const p = b3 + this.body3dPosOffset;
            const r = b3 + this.body3dRotOffset;
            o.position.set(v.getFloat32(p, true), v.getFloat32(p + 4, true), v.getFloat32(p + 8, true));
            o.quaternion.set(v.getFloat32(r, true), v.getFloat32(r + 4, true), v.getFloat32(r + 8, true), v.getFloat32(r + 12, true));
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
    }
}
export { PurrError, Session } from "@purrnet/simulation";
//# sourceMappingURL=index.js.map