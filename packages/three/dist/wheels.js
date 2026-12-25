// A car's wheels on its model: each Physics3D.WheelCollider of a defineEntity that names a `mesh` moves the object of
// that name in the car's model (notes/three/wheels.md). It's put where the frame has the wheel on its car, blended between
// ticks, steered and rolled over the turn the model gave it, whatever is between it and the model.
import { Object3D, PropertyBinding, Quaternion, Vector3 } from "three";
import { boundEntities, PurrError } from "@purrnet/cheetah/binding";
const WHEEL = "Box3D.Wheel";
/** Visits what is in `model`, and in none of the other models under it: a trailer's on its car, a rider's on its horse. */
export function visitModel(model, isModel, visit) {
    for (const child of model.children) {
        if (isModel(child))
            continue;
        visit(child);
        visitModel(child, isModel, visit);
    }
}
export class ModelWheels {
    host;
    /** Counts what the shown cars' wheels were worked out of: the game's build and the entities defined. */
    version = 0;
    bound = -1;
    schema = { typesHash: "", types: [], shapes: [], enums: [] };
    wheelType = -1;
    center = 0;
    rotation = 0;
    distance = 0;
    target = 0;
    steer = 0;
    compression = 0;
    angle = 0;
    cars = [];
    /** How each object a wheel moves was turned before it did: a model shown again has it moved already. */
    turns = new WeakMap();
    /** The wheels whose missing mesh was said, once each however many cars there are. */
    said = new Set();
    at = new Vector3();
    turned = new Quaternion();
    by = new Quaternion();
    constructor(host) {
        this.host = host;
    }
    /** Hears the types of the running build: as it starts, and as another takes its place. */
    layout(schema) {
        this.schema = schema;
        this.bound = -1;
        this.wheelType = this.typeOf(WHEEL);
        this.center = this.offset(WHEEL, "center");
        this.rotation = this.offset(WHEEL, "rotation");
        this.distance = this.offset(WHEEL, "suspensionDistance");
        this.target = this.offset(WHEEL, "targetPosition");
        this.steer = this.offset(WHEEL, "steerAngle");
        this.compression = this.offset(WHEEL, "compression");
        const turned = schema.types[this.wheelType]?.fields.find(f => f.name === "turned");
        this.angle = this.offset(WHEEL, "turned") + (schema.types[turned?.ref ?? -1]?.fields.find(f => f.name === "angle")?.offset ?? 0);
    }
    typeOf(name) {
        return this.schema.types.findIndex(type => type.name === name);
    }
    offset(type, field) {
        return this.schema.types[this.typeOf(type)]?.fields.find(f => f.name === field)?.offset ?? 0;
    }
    /** Finds the cars that have wheels to move, and has the packet hold them. Nothing once it has, until more are defined. */
    ready() {
        if (this.bound === boundEntities.length || this.wheelType < 0)
            return;
        this.bound = boundEntities.length;
        this.version++;
        this.cars = [];
        // The last defined first: a file run again on a dev server defines its cars again
        for (const { def, info } of [...boundEntities].reverse()) {
            const type = this.host.isOurs(info.game) ? this.typeOf(info.component.name) : -1;
            if (type < 0 || this.cars.some(car => car.type === type))
                continue;
            const wheels = [];
            for (const { key, componentName, part } of info.slots) {
                const mesh = componentName === WHEEL ? def.components[key].mesh : undefined;
                if (mesh !== undefined && part)
                    wheels.push({ car: info.name, key, mesh, kept: this.typeOf(part), of: this.offset(part, "of") });
            }
            this.cars.push({ type, wheels });
            if (!wheels.length)
                continue;
            for (const wanted of [type, this.wheelType, ...wheels.map(wheel => wheel.kept)])
                this.host.want(wanted);
        }
    }
    /** The wheels of the car `entity` is that move something in its model, or null for what has none. */
    of(packet, entity) {
        const car = this.cars.find(car => car.wheels.length && packet.valueOf(car.type, entity) >= 0);
        return car?.wheels.map(wheel => ({ wheel, entity: null, child: null, between: [], turn: new Quaternion(), searched: -1, wait: 0 })) ?? null;
    }
    /** Moves what the wheels of `model` move in it. Allocates nothing once they have been found. */
    place(packet, car, model, wheels) {
        const v = packet.view;
        if (!v)
            return;
        const { at, turned, by } = this;
        for (const wheel of wheels) {
            if (!(wheel.child && isUnder(model, wheel)) && !this.find(model, wheel))
                continue;
            if (!wheel.entity?.alive)
                wheel.entity = this.entityOf(packet, v, car, wheel.wheel);
            const row = wheel.entity ? packet.valueOf(this.wheelType, wheel.entity) : -1;
            if (row < 0)
                continue;
            // Down its own up from the top of its travel, as Box3D.WheelPose has it
            const rests = Math.min(Math.max(v.getFloat32(row + this.target, true), 0), 1);
            const down = v.getFloat32(row + this.distance, true) * (1 - rests) - v.getFloat32(row + this.compression, true);
            const r = row + this.rotation, c = row + this.center;
            turned.set(v.getFloat32(r, true), v.getFloat32(r + 4, true), v.getFloat32(r + 8, true), v.getFloat32(r + 12, true));
            at.set(0, -down, 0).applyQuaternion(turned);
            at.x += v.getFloat32(c, true);
            at.y += v.getFloat32(c + 4, true);
            at.z += v.getFloat32(c + 8, true);
            // Steered about its up, then rolled about its side
            const steer = v.getFloat32(row + this.steer, true) * (Math.PI / 360), roll = v.getFloat32(row + this.angle, true) / 2;
            const sinS = Math.sin(steer), cosS = Math.cos(steer), sinR = Math.sin(roll), cosR = Math.cos(roll);
            turned.multiply(by.set(cosS * sinR, sinS * cosR, -sinS * sinR, cosS * cosR));
            // That is on the car, in meters: from there into what holds the object, turn and mirror for turn and mirror
            into(model.scale, at, turned);
            for (const up of wheel.between) {
                by.copy(up.quaternion).conjugate();
                at.sub(up.position).applyQuaternion(by);
                turned.premultiply(by).multiply(up.quaternion);
                into(up.scale, at, turned);
            }
            wheel.child.position.copy(at);
            wheel.child.quaternion.multiplyQuaternions(turned, wheel.turn);
        }
    }
    entityOf(packet, v, car, wheel) {
        const kept = wheel.kept < 0 ? -1 : packet.valueOf(wheel.kept, car);
        if (kept < 0)
            return null;
        const at = kept + wheel.of;
        return packet.entityOf(v.getUint32(at, true), v.getUint32(at + 4, true), v.getUint32(at + 8, true), v.getUint32(at + 12, true));
    }
    /** Looks for what `wheel` moves. A model is searched again as it's given something, and now and then for what is deeper. */
    find(model, wheel) {
        if (wheel.searched === model.children.length && wheel.wait-- > 0)
            return false;
        const { mesh, car, key } = wheel.wheel;
        // GLTFLoader gives an object its name as an animation can say it: "Wheel FL" is Wheel_FL there, "Wheel.FL" WheelFL
        const loaded = PropertyBinding.sanitizeNodeName(mesh);
        let child = null, near = null, any = false;
        const names = new Set();
        visitModel(model, object => this.host.isModel(object), object => {
            any = true;
            if (object.name)
                names.add(object.name);
            if (object.name === mesh)
                child ??= object;
            else if (object.name === loaded)
                near ??= object;
        });
        const found = (child ?? near);
        wheel.child = found;
        wheel.between.length = 0;
        if (!found) {
            wheel.searched = model.children.length;
            wheel.wait = 30;
            // One with nothing in it is still being loaded. What has the car's shape and no more is a model like any.
            if ((any || "isMesh" in model) && !this.said.has(`${car}.${key}`)) {
                this.said.add(`${car}.${key}`);
                const has = [...names];
                console.error(new PurrError("PWB0011", `${car}.${key} moves "${mesh}", and the model that models(${car}, ...) made has nothing of that name in it. ` +
                    (has.length ? `It has ${has.slice(0, 20).join(", ")}${has.length > 20 ? ` and ${has.length - 20} more` : ""}. Give \`mesh\` one of these names, or name the wheel's object so.`
                        : `Name the wheel's object so (\`wheel.name = "${mesh}"\`), or leave \`mesh\` out.`)).message);
            }
            return false;
        }
        for (let up = found.parent; up && up !== model; up = up.parent)
            wheel.between.unshift(up);
        let turn = this.turns.get(found);
        if (!turn)
            this.turns.set(found, turn = found.quaternion.clone());
        wheel.turn = turn;
        return true;
    }
}
/** Whether what `wheel` moves is where it was found. */
function isUnder(model, wheel) {
    let up = wheel.child.parent;
    for (let i = wheel.between.length - 1; i >= 0; i--) {
        if (up !== wheel.between[i])
            return false;
        up = up.parent;
    }
    return up === model;
}
/** A place and a turn in what is scaled by `scale`: an axis mirrored turns the other two about the other way. */
function into(scale, at, turn) {
    at.set(at.x / (scale.x || 1), at.y / (scale.y || 1), at.z / (scale.z || 1));
    const x = scale.x < 0, y = scale.y < 0, z = scale.z < 0;
    if (y !== z)
        turn.x = -turn.x;
    if (x !== z)
        turn.y = -turn.y;
    if (x !== y)
        turn.z = -turn.z;
}
//# sourceMappingURL=wheels.js.map