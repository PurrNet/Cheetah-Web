// Shows a match with a renderer's own models, whichever renderer it is (notes/three/renderers.md). Each entity of a
// component the page gives a model for gets one, made once when it's first seen, placed where the match has it every
// frame (its Transform, blended between ticks), under its parent's model where it has a parent, and taken away when it's
// gone. A renderer's binding (@purrnet/three) extends this with what only it knows: how its models are put in each
// other, moved and resized.
import { boundEntities, simulatedInfo, entityInfo } from "./authoring.js";
import { described, PurrError } from "./errors.js";
import { Simulation } from "./simulation.js";
/** Runs the game and shows its entities with models of the renderer's `Model` type. */
export class ModelSimulation extends Simulation {
    factories = [];
    /** What is shown, in the order it first was. An entity has its own in `PacketEntity.shown`. */
    shown = [];
    /** Those of `shown` with @view methods. */
    viewed = [];
    /** The packet's `arrangement`, and the root, that `shown` was made from. */
    arrangement = -1;
    under = null;
    /** Every object that stands for an entity (`standsForEntity`). */
    standing = new WeakSet();
    parts;
    transformType = -1;
    body3dType = -1;
    body3dPosOffset = -1;
    body3dRotOffset = -1;
    body2dType = -1;
    body2dPosOffset = -1;
    body2dAngleOffset = -1;
    animatedType = -1;
    animatedLocalType = -1;
    animPoseOffset = -1;
    animPoseElem = 0;
    animBonesOffset = -1;
    animBonesElem = 0;
    textDecoder = new TextDecoder();
    with = [];
    passes = 0;
    /** @internal Made by a binding's load(). */
    constructor(game, page, schema, options) {
        super(game, page, schema, options);
        this.parts = this.makeParts({
            want: type => this.wantType(type), isOurs: given => this.matchesGame(given), isModel: object => this.standsForEntity(object),
        });
        this.cachePoseOffsets(schema);
        this.listen(packet => this.show(packet));
    }
    /** Lets go of `model`, whose entity is gone or whose match is over. For a renderer that keeps what it isn't told to free. */
    discard(model) { this.detach(model); }
    /** The parts of `model` the match's animator poses, by name: none of another entity's model under it (`standsForEntity`). */
    bonesOf(_model) { return new Map(); }
    /** What moves a car's wheels in its model (a WheelCollider's `mesh`), or null for a renderer that moves none. Called once, as it's made. */
    makeParts(_host) { return null; }
    /** Whether `model` is an entity's own: one under another, as a rider on its horse, is no part of it. */
    standsForEntity(model) { return this.standing.has(model); }
    /** flatCamera's matrices, by columns: where the camera is, its projection's inverse, and the one times the other. */
    flat = { view: new Float64Array(16), lens: new Float64Array(16), toWorld: new Float64Array(16) };
    /**
     * For a 2D renderer, whose camera is no object in the game: what `devices.camera` asks in an input's sample, from where
     * three places of the canvas are in the match: its middle, the middle of its right edge and the middle of its top
     * edge. That's an orthographic camera looking down -z from 10 in front of the game, with 20 in its view.
     */
    flatCamera(x, y, rightX, rightY, topX, topY) {
        const right = Math.hypot(rightX - x, rightY - y), top = Math.hypot(topX - x, topY - y);
        if (this.namedCamera || !(right > 0 && top > 0))
            return;
        const { view, lens, toWorld } = this.flat, cos = (rightX - x) / right, sin = (rightY - y) / right;
        view.set([cos, sin, 0, 0, -sin, cos, 0, 0, 0, 0, 1, 0, x, y, 10, 1]);
        lens.set([right, 0, 0, 0, 0, top, 0, 0, 0, 0, -10, 0, 0, 0, -10, 1]);
        toWorld.set([rightX - x, rightY - y, 0, 0, topX - x, topY - y, 0, 0, 0, 0, -10, 0, x, y, 0, 1]);
        this.pageCamera(toWorld, { x, y, z: 10 }, { x: 0, y: 0, z: -1 }, { matrixWorld: { elements: view }, projectionMatrixInverse: { elements: lens } });
    }
    onLayoutReload(schema) {
        this.cachePoseOffsets(schema);
        // The build that runs now numbers its types its own way
        for (const factory of this.factories)
            factory.type = schema.types.findIndex(type => type.name === factory.name);
        if (this.factories.length)
            this.wantShown();
        this.arrangement = -1;
    }
    /** Has the packet hold what the models are placed by. */
    wantShown() {
        for (const factory of this.factories)
            this.wantType(factory.type);
        for (const type of [this.body3dType, this.body2dType, this.animatedType, this.animatedLocalType])
            this.wantType(type);
        this.parts?.ready();
    }
    cachePoseOffsets(schema) {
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
    models(given, create) {
        const def = entityInfo(given, "models");
        const info = def ? null : simulatedInfo(given, "models");
        const component = def ? def.component : info ? info.component : given;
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
            type, name: component.name, create: create,
            simulated: info ? given : null,
            defined: def, version: -1,
        });
        this.wantShown();
        if (!this.parts && def)
            this.sayUnmoved(def);
    }
    /** A wheel that names what it moves in its car's model, shown by a renderer whose binding moves none. */
    sayUnmoved(info) {
        const def = boundEntities.find(bound => bound.info === info)?.def;
        for (const { key, componentName } of info.slots) {
            const mesh = componentName === "Box3D.Wheel" ? def?.components[key]?.mesh : undefined;
            if (mesh === undefined)
                continue;
            console.error(new PurrError("PWB0011", `${info.name}.${key} moves "${mesh}", and this renderer's binding moves no wheels. ` +
                `Leave \`mesh\` out and place the wheel in a @view by its worldPose(), or give the binding a makeParts, as @purrnet/three has.`).message);
        }
    }
    /** The model showing `entity`, or undefined. */
    modelOf(entity) {
        const shown = this.entity(entity, "modelOf").shown;
        return shown?.model ? shown.object : undefined;
    }
    close() {
        for (const shown of this.shown)
            this.drop(shown);
        this.shown.length = this.viewed.length = 0;
        super.close();
    }
    /**
     * Shows the frame. Which models there are and what each is in is worked out when the packet's entities, or which of
     * them have a component the page gave a model for, aren't what they were; every frame puts each model back where the
     * match has it, whatever the page did with it.
     */
    show(packet) {
        if (this.factories.length)
            this.parts?.ready();
        if (this.rearranged(packet)) {
            this.collectModels(packet);
            this.attachParents();
            this.dropUnseen();
            this.arrangement = packet.arrangement;
            this.under = this.root;
            for (const factory of this.factories)
                factory.version = packet.rowsOf(factory.type).version;
        }
        else {
            for (const shown of this.shown) {
                if (this.modelParent(shown.object) === shown.under)
                    continue;
                this.attachParents(); // The page took one elsewhere
                break;
            }
        }
        this.placeModels(packet);
        // The @view methods, once every model is where the match has it
        const viewed = this.viewed;
        for (let i = 0; i < viewed.length; i++) {
            const { views, object } = viewed[i];
            for (const view of views) {
                const of = view.of;
                for (const name of view.names)
                    of[name].call(of, object);
            }
        }
    }
    rearranged(packet) {
        if (packet.arrangement !== this.arrangement || this.root !== this.under)
            return true;
        for (const factory of this.factories)
            if (packet.rowsOf(factory.type).version !== factory.version)
                return true;
        return false;
    }
    /** The models: made for entities seen for the first time. */
    collectModels(packet) {
        const pass = ++this.passes;
        for (const factory of this.factories) {
            const entities = packet.entitiesWith(factory.type, this.with);
            for (let i = 0; i < entities.length; i++) {
                const entity = entities[i];
                let shown = entity.shown;
                if (!shown) {
                    const defObj = factory.defined ? this.definedObjectOf(factory.defined, entity) : null;
                    const of = factory.simulated ? this.objectOf(factory.simulated, entity) : null;
                    const object = factory.create(defObj ?? of ?? entity);
                    this.atHand(); // The page's code may have sent a command
                    if (!this.isModel(object)) {
                        throw new PurrError("PWB0011", `models(${factory.name}, ...) must return ${this.modelKind}, not ${described(object)}`);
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
                    shown = this.showWith(entity, object, true, views);
                    if (views.length)
                        this.viewed.push(shown);
                }
                shown.seen = pass;
            }
        }
    }
    showWith(entity, object, model, views) {
        const shown = {
            entity, object, under: this.root, model, seen: this.passes, views,
            boneLookup: null, bones: null, boneCount: 0, boneWait: 0, parts: null, partsOf: -1,
        };
        this.standing.add(object);
        entity.shown = shown;
        this.shown.push(shown);
        return shown;
    }
    /** Each model's parents, which carry it as they move: the page's own model, or a group for one with none. */
    attachParents() {
        const pass = this.passes, root = this.root;
        for (const shown of this.shown) {
            if (shown.seen !== pass || !shown.model)
                continue;
            let child = shown;
            for (let parent = child.entity.parent; parent; parent = parent.parent) {
                const up = parent.shown ?? this.showWith(parent, this.makeGroup(), false, []);
                up.seen = pass;
                child.under = up.object;
                if (this.modelParent(child.object) !== up.object) {
                    // A hierarchy reversal can put the new parent below us in the previous frame.
                    for (let at = this.modelParent(up.object); at; at = this.modelParent(at)) {
                        if (at === child.object) {
                            this.detach(up.object);
                            break;
                        }
                    }
                    this.attach(up.object, child.object);
                }
                child = up;
            }
            child.under = root;
            if (this.modelParent(child.object) !== root)
                this.attach(root, child.object);
        }
    }
    /** What's gone: destroyed, or no longer shown. */
    dropUnseen() {
        const pass = this.passes;
        let gone = false;
        for (const shown of this.shown) {
            if (shown.seen === pass)
                continue;
            this.drop(shown);
            gone = true;
        }
        if (!gone)
            return;
        keepSeen(this.shown, pass);
        keepSeen(this.viewed, pass);
    }
    drop(shown) {
        this.discard(shown.object);
        shown.entity.shown = undefined;
    }
    /** Each at its Transform this frame, blended between ticks, or its Box3D.Body's or Box2D.Body's place. */
    placeModels(packet) {
        const view = packet.view;
        if (!view)
            return;
        const transforms = this.transformType >= 0 ? packet.sectionByType[this.transformType] : undefined;
        const index = transforms ? packet.rowsOf(this.transformType).index : NO_ROWS;
        const floats = floatsOf(view);
        const first = transforms ? transforms.values >> 2 : 0, stride = transforms ? transforms.stride >> 2 : 0;
        const posed = this.animatedLocalType >= 0 && packet.localSections.has(this.animatedLocalType);
        const shown = this.shown, parts = this.parts;
        for (let i = 0; i < shown.length; i++) {
            const each = shown[i], { entity, object } = each;
            const at = index[entity.row] ?? -1;
            // Packet Transform stores local TRS, even on the frame the parent changes.
            if (at >= 0) {
                const place = first + at * stride;
                this.placeAt(object, floats, place, place + 3, place + 7);
            }
            else
                this.placeBody(packet, entity, object, floats);
            if (posed)
                this.applyBones(packet, each, floats);
            if (!parts)
                continue;
            if (each.partsOf !== parts.version) {
                each.parts = each.model ? parts.of(packet, entity) : null;
                each.partsOf = parts.version;
            }
            if (each.parts)
                parts.place(packet, entity, object, each.parts);
        }
    }
    /** One with no Transform, at its physics body's place. */
    placeBody(packet, entity, model, floats) {
        const b3 = this.body3dType >= 0 && this.body3dPosOffset >= 0 && this.body3dRotOffset >= 0
            ? packet.valueOf(this.body3dType, entity) : -1;
        if (b3 >= 0) {
            this.placeAt(model, floats, (b3 + this.body3dPosOffset) >> 2, (b3 + this.body3dRotOffset) >> 2, -1);
            return;
        }
        const b2 = this.body2dType >= 0 && this.body2dPosOffset >= 0 && this.body2dAngleOffset >= 0
            ? packet.valueOf(this.body2dType, entity) : -1;
        if (b2 >= 0) {
            const p = (b2 + this.body2dPosOffset) >> 2;
            const half = floats[(b2 + this.body2dAngleOffset) >> 2] * 0.5;
            this.move(model, floats[p], floats[p + 1], 0, 0, 0, Math.sin(half), Math.cos(half));
        }
    }
    /**
     * @internal Places `model` by the packet's floats: its position from `p`, its rotation from `r` and its scale from `s`, or
     * the page's own scale where that's -1 (a body has none). A binding whose renderer reads them from an array itself
     * overrides it, and then no number is handed from function to function, for which V8 may make an object of each.
     */
    placeAt(model, f, p, r, s) {
        this.move(model, f[p], f[p + 1], f[p + 2], f[r], f[r + 1], f[r + 2], f[r + 3]);
        if (s >= 0)
            this.resize(model, f[s], f[s + 1], f[s + 2]);
    }
    /** Applies deterministic `Animator.Animated` bone poses (`view Shown`) onto the model's matching parts. */
    applyBones(packet, shown, floats) {
        if (this.animPoseOffset < 0 || this.animPoseElem !== 40 || !packet.view)
            return;
        const v = packet.view;
        const localAt = packet.valueOf(this.animatedLocalType, shown.entity, true);
        if (localAt < 0)
            return;
        const poseEntry = packet.entry(v.getUint32(localAt + this.animPoseOffset, true));
        if (!poseEntry || poseEntry.length < 40)
            return;
        const bcount = Math.floor(poseEntry.length / 40);
        if (shown.boneWait && --shown.boneWait === 0) {
            shown.bones = null;
            shown.boneLookup = null;
        }
        if (!shown.bones || shown.boneCount !== bcount) {
            const lookup = shown.boneLookup ??= this.bonesOf(shown.object);
            const resolved = new Array(bcount).fill(null);
            if (this.animBonesOffset >= 0 && this.animBonesElem > 0) {
                const namesEntry = packet.entry(v.getUint32(localAt + this.animBonesOffset, true));
                if (namesEntry) {
                    const ncount = Math.min(bcount, Math.floor(namesEntry.length / this.animBonesElem));
                    for (let i = 0; i < ncount; i++) {
                        const strEntry = packet.entry(v.getUint32(namesEntry.at + i * this.animBonesElem, true));
                        if (!strEntry)
                            continue;
                        const name = this.textDecoder.decode(new Uint8Array(v.buffer, v.byteOffset + strEntry.at, strEntry.length).slice());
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
            const at = (poseEntry.at >> 2) + i * 10;
            if (bone)
                this.placeAt(bone, floats, at, at + 3, at + 7);
        }
    }
}
/** Those of `all` seen in `pass`, in the same order and the same array. */
function keepSeen(all, pass) {
    let kept = 0;
    for (const shown of all)
        if (shown.seen === pass)
            all[kept++] = shown;
    all.length = kept;
}
const NO_ROWS = new Int32Array(0);
const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
/** The packet as f32s, which its values are laid out by: in place where this machine reads them so, and else a copy. */
function floatsOf(view) {
    const count = view.byteLength >> 2;
    if (littleEndian && (view.byteOffset & 3) === 0)
        return new Float32Array(view.buffer, view.byteOffset, count);
    const floats = new Float32Array(count);
    for (let i = 0; i < count; i++)
        floats[i] = view.getFloat32(i * 4, true);
    return floats;
}
//# sourceMappingURL=models.js.map