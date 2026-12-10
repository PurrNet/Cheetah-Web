// @purrnet/three: a PurrNet Framework game shown with Three.js (notes/three/README.md). Each entity of a component
// the page gives a model for gets one, made once when it's first seen, placed where the match has it every frame (its
// Transform, blended between ticks), under its parent's object where it has a parent, and taken away when it's gone.
//
//   const sim = await Simulation.load(game, { scene });
//   sim.models(Runner, () => runnerModel.clone());
//   renderer.setAnimationLoop(() => { sim.frame(); renderer.render(scene, camera); });
import { Group, Object3D } from "three";
import { Simulation as Core, } from "@purrnet/simulation";
import { described, PurrError, simulatedInfo, } from "@purrnet/simulation/binding";
/** The game, with Three.js showing it: what @purrnet/simulation's Simulation does, and models. */
export class Simulation extends Core {
    /** Where the game's models go. */
    scene;
    factories = [];
    shown = new Map();
    transformType;
    with = [];
    frames = 0;
    /** @internal Made by load(). */
    constructor(game, page, schema, options) {
        super(game, page, schema, options);
        this.scene = options.scene;
        this.transformType = schema.types.findIndex(type => type.name === "Transform");
        this.listen(packet => this.show(packet));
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
        const info = simulatedInfo(given, "models");
        const component = info ? info.component : given;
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
        });
        this.wantType(type);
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
            if (shown.seen !== frame || !shown.model)
                continue;
            let child = shown;
            for (let parent = child.entity.parent; parent; parent = parent.parent) {
                let up = this.shown.get(parent);
                if (!up) {
                    up = { entity: parent, object: new Group(), model: false, seen: frame, views: null };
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
            if (!shown.views)
                continue;
            const of = shown.views.of;
            for (const name of shown.views.names)
                of[name].call(of, shown.object);
        }
    }
    /** Its Transform this frame, blended between ticks, local to its parent's as Three's objects are. */
    place(packet, shown) {
        const at = this.transformType >= 0 ? packet.valueOf(this.transformType, shown.entity) : -1;
        if (at < 0 || !packet.view)
            return;
        const v = packet.view;
        const o = shown.object;
        o.position.set(v.getFloat32(at, true), v.getFloat32(at + 4, true), v.getFloat32(at + 8, true));
        o.quaternion.set(v.getFloat32(at + 12, true), v.getFloat32(at + 16, true), v.getFloat32(at + 20, true), v.getFloat32(at + 24, true));
        o.scale.set(v.getFloat32(at + 28, true), v.getFloat32(at + 32, true), v.getFloat32(at + 36, true));
    }
}
export { PurrError } from "@purrnet/simulation";
//# sourceMappingURL=index.js.map