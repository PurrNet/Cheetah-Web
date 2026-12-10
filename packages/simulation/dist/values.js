// The game's values as JavaScript: read out of the frame's packet (a component's, a singleton's), and written into the
// bytes a command is sent with. The schema says each type's fields: their kind, place and size (purr_schema_json,
// engine/src/embed_game.c); the packet's STRINGS hold text and lists (purr/embed_game.h).
import { described, PurrError } from "./errors.js";
import { Quat, Vec2, Vec3 } from "./math.js";
const VECTOR = ["x", "y", "z", "w"];
const decoder = new TextDecoder();
const encoder = new TextEncoder();
function scalarOf(kind, type, size) {
    const base = type.replace(/[0-9]+$/, ""); // float3's numbers are floats
    if (kind === "bool" || base === "bool") {
        return { size: 1, get: (v, at) => v.getUint8(at) !== 0, set: (v, at, x) => v.setUint8(at, x ? 1 : 0) };
    }
    if (kind === "long" || base === "long" || base === "ulong") {
        const unsigned = base === "ulong";
        return {
            size: 8,
            get: (v, at) => unsigned ? v.getBigUint64(at, true) : v.getBigInt64(at, true),
            set: (v, at, x) => unsigned ? v.setBigUint64(at, BigInt(x), true) : v.setBigInt64(at, BigInt(x), true),
        };
    }
    if (kind === "double" || base === "double" || (kind === "float" && size === 8)) {
        return { size: 8, get: (v, at) => v.getFloat64(at, true), set: (v, at, x) => v.setFloat64(at, Number(x), true) };
    }
    if (kind === "float" || base === "float") {
        return { size: 4, get: (v, at) => v.getFloat32(at, true), set: (v, at, x) => v.setFloat32(at, Number(x), true) };
    }
    if (kind === "byte" || base === "byte" || size === 1) {
        return base === "sbyte"
            ? { size: 1, get: (v, at) => v.getInt8(at), set: (v, at, x) => v.setInt8(at, Number(x)) }
            : { size: 1, get: (v, at) => v.getUint8(at), set: (v, at, x) => v.setUint8(at, Number(x)) };
    }
    if (size === 2) {
        return base === "ushort"
            ? { size: 2, get: (v, at) => v.getUint16(at, true), set: (v, at, x) => v.setUint16(at, Number(x), true) }
            : { size: 2, get: (v, at) => v.getInt16(at, true), set: (v, at, x) => v.setInt16(at, Number(x), true) };
    }
    if (size === 4) {
        return base === "uint" || base === "PlayerID"
            ? { size: 4, get: (v, at) => v.getUint32(at, true), set: (v, at, x) => v.setUint32(at, Number(x), true) }
            : { size: 4, get: (v, at) => v.getInt32(at, true), set: (v, at, x) => v.setInt32(at, Number(x), true) };
    }
    return null;
}
/** The element type of a list's name ("List<int>": "int"). */
function inner(type) {
    const open = type.indexOf("<");
    return open >= 0 && type.endsWith(">") ? type.slice(open + 1, -1).trim() : type;
}
/** @internal The game's values, read and written by the schema. */
export class Values {
    types;
    enums = new Map();
    flags;
    constructor(types, enums, flags) {
        this.types = types;
        for (const e of enums)
            this.enums.set(e.name, e);
        this.flags = new Set(flags);
    }
    /** The value of type `type` at `at` of the packet's view: an object of its fields. */
    read(packet, type, at) {
        const view = packet.view;
        const out = {};
        for (const field of this.types[type]?.fields ?? []) {
            if (field.kind === "map" || field.kind === "grid")
                continue; // Not in the packet
            out[field.name] = this.readField(packet, view, field, at + field.offset);
        }
        return out;
    }
    readField(packet, view, field, at) {
        switch (field.kind) {
            case "struct": return this.read(packet, field.ref, at);
            case "text": {
                const entry = packet.entry(view.getUint32(at, true));
                if (!entry)
                    return "";
                // Copied out: the browser's decoder won't read memory the program shares with its threads
                return decoder.decode(new Uint8Array(view.buffer, view.byteOffset + entry.at, entry.length).slice());
            }
            case "list": {
                const entry = packet.entry(view.getUint32(at, true));
                const items = [];
                if (!entry || !field.element)
                    return items;
                const element = field.ref >= 0
                    ? { ...field, kind: "struct", offset: 0, size: field.element }
                    : this.elementField(inner(field.type), field.element);
                for (let i = 0; i + field.element <= entry.length; i += field.element) {
                    items.push(this.readField(packet, view, element, entry.at + i));
                }
                return items;
            }
            case "entity":
                return packet.entityOf(view.getUint32(at, true), view.getUint32(at + 4, true), view.getUint32(at + 8, true), view.getUint32(at + 12, true));
            case "enum": {
                const scalar = scalarOf("int", "int", field.size);
                const number = scalar.get(view, at);
                if (this.flags.has(field.type))
                    return number;
                const e = this.enums.get(field.type);
                const i = e ? e.values.indexOf(number) : -1;
                return e && i >= 0 ? e.members[i] : number;
            }
            default: {
                const dim = Math.max(1, field.dim);
                const scalar = scalarOf(field.kind, field.type, field.size / dim);
                if (!scalar)
                    return undefined;
                if (dim === 1)
                    return scalar.get(view, at);
                // The vectors simulated code computes with: float2 and int2 a Vec2, float3 and int3 a Vec3, a quaternion a Quat
                const part = (i) => scalar.get(view, at + i * scalar.size);
                const numbers = typeof scalar.get(view, at) === "number";
                if (numbers && field.type === "quaternion")
                    return new Quat(part(0), part(1), part(2), part(3));
                if (numbers && dim === 2)
                    return new Vec2(part(0), part(1));
                if (numbers && dim === 3)
                    return new Vec3(part(0), part(1), part(2));
                const vector = {};
                for (let i = 0; i < dim && i < 4; i++)
                    vector[VECTOR[i]] = scalar.get(view, at + i * scalar.size);
                return Object.freeze(vector);
            }
        }
    }
    /** A list's element of a number, vector, text or reference type, as a field of its own. */
    elementField(type, size) {
        const dim = /[234]$/.test(type) && !/^u?(short|long)$/.test(type) ? Number(type.slice(-1)) : 1;
        const kind = this.enums.has(type) ? "enum" : type === "string" ? "text"
            : type === "Entity" || type.startsWith("Entity<") ? "entity" : type.replace(/[0-9]+$/, "");
        return { name: "", type, kind, dim, ref: -1, offset: 0, size, element: 0 };
    }
    /**
     * The bytes `values` are sent as for the command `type` (`name` in messages): its value, its declared defaults
     * where `values` leaves a field out, then its text and lists, as purr_embed_command takes them.
     */
    write(type, name, values, texts) {
        const schema = this.types[type];
        const value = new Uint8Array(schema.size);
        if (schema.defaults) {
            for (let i = 0; i < schema.size; i++)
                value[i] = parseInt(schema.defaults.slice(i * 2, i * 2 + 2), 16) || 0;
        }
        const tail = [];
        const view = new DataView(value.buffer);
        const known = new Set(schema.fields.map(f => f.name));
        for (const key of Object.keys(values)) {
            if (!known.has(key)) {
                throw new PurrError("PWB0013", `${name} has no value "${key}"; it's sent with ` +
                    `${[...known].join(", ") || "nothing"}`);
            }
        }
        for (const field of schema.fields) {
            let given = values[field.name];
            if (given === undefined && field.kind === "text" && texts[field.name] !== undefined)
                given = texts[field.name];
            if (given === undefined)
                continue; // Its declared default, or zero
            this.writeField(view, field, field.offset, given, `${name}'s ${field.name}`, tail);
        }
        // The tail: a count, its {offset, length} entries, then their bytes, each from a multiple of 8
        if (!tail.length)
            return value;
        let bytes = 0;
        const offsets = tail.map(t => {
            const at = bytes;
            bytes += (t.length + 7) & ~7;
            return at;
        });
        const out = new Uint8Array(value.length + 4 + tail.length * 8 + bytes);
        out.set(value);
        const o = new DataView(out.buffer);
        let at = value.length;
        o.setUint32(at, tail.length, true);
        at += 4;
        tail.forEach((t, i) => {
            o.setUint32(at + i * 8, offsets[i], true);
            o.setUint32(at + i * 8 + 4, t.length, true);
        });
        at += tail.length * 8;
        tail.forEach((t, i) => out.set(t, at + offsets[i]));
        return out;
    }
    writeField(view, field, at, given, what, tail) {
        const wrong = (expected) => new PurrError("PWB0013", `${what} is ${expected}, and was ${described(given)}`);
        switch (field.kind) {
            case "struct": {
                if (!given || typeof given !== "object")
                    throw wrong(`an object of ${field.type}'s fields`);
                const struct = this.types[field.ref];
                for (const f of struct?.fields ?? []) {
                    const v = given[f.name];
                    if (v !== undefined)
                        this.writeField(view, f, at + f.offset, v, `${what}.${f.name}`, tail);
                }
                return;
            }
            case "text": {
                if (typeof given !== "string")
                    throw wrong("a string");
                if (given.length) {
                    tail.push(encoder.encode(given));
                    view.setUint32(at, tail.length, true);
                }
                return;
            }
            case "list": {
                if (!Array.isArray(given))
                    throw wrong(`an array (${field.type})`);
                if (!given.length)
                    return;
                const bytes = new Uint8Array(given.length * field.element);
                const items = new DataView(bytes.buffer);
                const element = field.ref >= 0
                    ? { ...field, kind: "struct", offset: 0, size: field.element }
                    : this.elementField(inner(field.type), field.element);
                given.forEach((item, i) => this.writeField(items, element, i * field.element, item, `${what}[${i}]`, tail));
                tail.push(bytes);
                view.setUint32(at, tail.length, true);
                return;
            }
            case "entity": {
                if (given === null)
                    return;
                const words = given.words;
                if (!words || given.local) {
                    throw wrong("one of the match's entities, as sim.entities or sim.get gave it, or null");
                }
                words.forEach((word, i) => view.setUint32(at + i * 4, word, true));
                return;
            }
            case "enum": {
                const scalar = scalarOf("int", "int", field.size);
                if (this.flags.has(field.type)) {
                    if (typeof given !== "number")
                        throw wrong(`a number (${field.type} is a flags enum: its members' bits)`);
                    scalar.set(view, at, given);
                    return;
                }
                const e = this.enums.get(field.type);
                const i = e ? e.members.indexOf(given) : -1;
                if (!e || i < 0)
                    throw wrong(`one of ${e ? e.members.map(m => JSON.stringify(m)).join(", ") : field.type}`);
                scalar.set(view, at, e.values[i]);
                return;
            }
            default: {
                const dim = Math.max(1, field.dim);
                const scalar = scalarOf(field.kind, field.type, field.size / dim);
                if (!scalar)
                    throw new PurrError("PWB0013", `${what} is a ${field.type}, which a page can't send yet`);
                const one = (v, place, part) => {
                    const expected = typeof scalar.get(view, place);
                    if (typeof v !== expected || (expected === "number" && !Number.isFinite(v))) {
                        throw new PurrError("PWB0013", `${what}${part} is a ${expected === "bigint" ? "bigint" : expected === "boolean" ? "boolean" : "finite number"}, and was ${described(v)}`);
                    }
                    scalar.set(view, place, v);
                };
                if (dim === 1) {
                    one(given, at, "");
                    return;
                }
                if (!given || typeof given !== "object") {
                    throw wrong(`a ${field.type}, an object with ${VECTOR.slice(0, dim).join(", ")} (a THREE.Vector${dim} is one)`);
                }
                for (let i = 0; i < dim && i < 4; i++) {
                    one(given[VECTOR[i]], at + i * scalar.size, `.${VECTOR[i]}`);
                }
            }
        }
    }
}
//# sourceMappingURL=values.js.map