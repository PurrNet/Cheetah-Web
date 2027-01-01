// The game's values as JavaScript: read out of the frame's packet (a component's, a singleton's), and written into the
// bytes a command is sent with. The schema says each type's fields: their kind, place and size (purr_schema_json,
// engine/src/embed_game.c); the packet's STRINGS hold text and lists (purr/embed_game.h).
import { entityOfObject } from "./authoring.js";
import { described, PurrError } from "./errors.js";
import { Int3 } from "./chunks.js";
import { Quat, Vec2, Vec3 } from "./math.js";
const VECTOR = ["x", "y", "z", "w"];
const COLOR = ["r", "g", "b", "a"];
const RECT = ["x", "y", "width", "height"];
const EMPTY_FROZEN_ARRAY = Object.freeze([]);
const EMPTY_FROZEN_OBJECT = Object.freeze({});
const decoder = new TextDecoder();
const encoder = new TextEncoder();
const textScratch = new Uint8Array(4096);
function notGiven(type, field) {
    return new PurrError("PWB0076", `${type}'s ${field.name} is a ${field.type}, which the page isn't given. ` +
        "Keep what the page shows of it in a list or a map beside it, and read that.");
}
function decodeText(view, start, length) {
    const buf = view.buffer;
    if (typeof SharedArrayBuffer !== "undefined" && buf instanceof SharedArrayBuffer) {
        const src = new Uint8Array(buf, start, length);
        if (length <= textScratch.length) {
            textScratch.set(src);
            return decoder.decode(textScratch.subarray(0, length));
        }
        return decoder.decode(src.slice());
    }
    return decoder.decode(new Uint8Array(buf, start, length));
}
const SCALAR_BOOL = { size: 1, isNumber: false, get: (v, at) => v.getUint8(at) !== 0, set: (v, at, x) => v.setUint8(at, x ? 1 : 0) };
const SCALAR_I64 = { size: 8, isNumber: false, get: (v, at) => v.getBigInt64(at, true), set: (v, at, x) => v.setBigInt64(at, BigInt(x), true) };
const SCALAR_F64 = { size: 8, isNumber: true, get: (v, at) => v.getFloat64(at, true), set: (v, at, x) => v.setFloat64(at, Number(x), true) };
const SCALAR_F32 = { size: 4, isNumber: true, typed: Float32Array, get: (v, at) => v.getFloat32(at, true), set: (v, at, x) => v.setFloat32(at, Number(x), true) };
const SCALAR_U8 = { size: 1, isNumber: true, get: (v, at) => v.getUint8(at), set: (v, at, x) => v.setUint8(at, Number(x)) };
const SCALAR_U16 = { size: 2, isNumber: true, get: (v, at) => v.getUint16(at, true), set: (v, at, x) => v.setUint16(at, Number(x), true) };
const SCALAR_I32 = { size: 4, isNumber: true, typed: Int32Array, get: (v, at) => v.getInt32(at, true), set: (v, at, x) => v.setInt32(at, Number(x), true) };
const SCALAR_U32 = { size: 4, isNumber: true, typed: Uint32Array, get: (v, at) => v.getUint32(at, true), set: (v, at, x) => v.setUint32(at, Number(x), true) };
const READ_BOOL = (_p, v, at) => v.getUint8(at) !== 0;
const READ_I64 = (_p, v, at) => v.getBigInt64(at, true);
const READ_F64 = (_p, v, at) => v.getFloat64(at, true);
const READ_F32 = (_p, v, at) => v.getFloat32(at, true);
const READ_U8 = (_p, v, at) => v.getUint8(at);
const READ_U16 = (_p, v, at) => v.getUint16(at, true);
const READ_I32 = (_p, v, at) => v.getInt32(at, true);
const READ_U32 = (_p, v, at) => v.getUint32(at, true);
const READ_VEC2_F32 = (_p, v, at) => new Vec2(v.getFloat32(at, true), v.getFloat32(at + 4, true));
const READ_VEC3_F32 = (_p, v, at) => new Vec3(v.getFloat32(at, true), v.getFloat32(at + 4, true), v.getFloat32(at + 8, true));
const READ_QUAT_F32 = (_p, v, at) => new Quat(v.getFloat32(at, true), v.getFloat32(at + 4, true), v.getFloat32(at + 8, true), v.getFloat32(at + 12, true));
// A code point past Unicode's, which no text has
const READ_CHAR = (_p, v, at) => {
    const code = v.getUint32(at, true);
    return code <= 0x10ffff ? String.fromCodePoint(code) : "\ufffd";
};
const READ_COLOR = (_p, v, at) => Object.freeze({
    r: v.getFloat32(at, true), g: v.getFloat32(at + 4, true), b: v.getFloat32(at + 8, true), a: v.getFloat32(at + 12, true),
});
const READ_RECT = (_p, v, at) => Object.freeze({
    x: v.getFloat32(at, true), y: v.getFloat32(at + 4, true), width: v.getFloat32(at + 8, true), height: v.getFloat32(at + 12, true),
});
const READ_TEXT = (packet, view, at) => {
    const handle = view.getUint32(at, true);
    if (!handle || packet.strings < 0 || handle > packet.stringsCount)
        return "";
    const entryAt = packet.stringsEntries + (handle - 1) * 8;
    const length = view.getUint32(entryAt + 4, true);
    if (!length)
        return "";
    const offset = view.getUint32(entryAt, true);
    return decodeText(view, view.byteOffset + packet.stringsData + offset, length);
};
const READ_ENTITY_RAW = (packet, view, at) => packet.entityOf(view.getUint32(at, true), view.getUint32(at + 4, true), view.getUint32(at + 8, true), view.getUint32(at + 12, true));
const READ_LOCAL_ENTITY = (packet, view, at) => packet.localEntityOf(view.getUint32(at, true), view.getUint32(at + 4, true), view.getUint32(at + 8, true), view.getUint32(at + 12, true));
function scalarFieldReader(scalar) {
    if (scalar === SCALAR_I32)
        return READ_I32;
    if (scalar === SCALAR_F32)
        return READ_F32;
    if (scalar === SCALAR_U32)
        return READ_U32;
    if (scalar === SCALAR_BOOL)
        return READ_BOOL;
    if (scalar === SCALAR_F64)
        return READ_F64;
    if (scalar === SCALAR_I64)
        return READ_I64;
    if (scalar === SCALAR_U8)
        return READ_U8;
    if (scalar === SCALAR_U16)
        return READ_U16;
    const get = scalar.get;
    return (_p, v, at) => get(v, at);
}
/** The numbers a value of `shape` is made of, side by side, or null for one that isn't of numbers or bools. */
function scalarOf(shape) {
    switch (shape.kind) {
        case "bool": return SCALAR_BOOL;
        case "byte": return SCALAR_U8;
        case "int": return SCALAR_I32;
        case "long":
        case "object": return SCALAR_I64;
        case "double":
        case "doubleMatrix": return SCALAR_F64;
        case "float":
        case "quaternion":
        case "color":
        case "rect":
        case "matrix": return SCALAR_F32;
        case "player":
        case "prefab": return SCALAR_U32;
        case "enum": return shape.size === 1 ? SCALAR_U8 : shape.size === 2 ? SCALAR_U16 : SCALAR_I32;
        default: return null;
    }
}
/** @internal Only numeric storage, never a string, collection handle or entity masquerading as an integer. */
export function numericField(type, shapes, name) {
    const field = type.fields.find(f => f.name === name), shape = field && shapes[field.shape];
    if (shape && !/^(long|object|player|prefab)$/.test(shape.kind)) {
        const scalar = scalarOf(shape);
        if (scalar?.isNumber && field.offset >= 0 && field.offset + field.size <= type.size)
            return { offset: field.offset, width: field.size / scalar.size, scalar };
    }
    throw new PurrError("PWB0006", `Choose a numeric field or vector of ${type.name} instead of '${name}'. Use sim.get for other values.`);
}
/** Whether a list's item is a number, a bool or a vector of them: read and written with one reader for the whole list. */
function plainScalar(item) {
    return /^(bool|byte|int|long|float|double|player|prefab|object)$/.test(item.kind) && item.dim <= 3 ? scalarOf(item) : null;
}
/**
 * Writes a list of 4-byte numbers, or of vectors of them, into `bytes` (new, so aligned) as one array. False, with
 * nothing decided, where an item isn't a finite number or a vector of them: writing each alone says which.
 */
function plainListInto(bytes, given, item) {
    const scalar = plainScalar(item);
    const dim = Math.max(1, item.dim);
    if (scalar !== SCALAR_F32 && scalar !== SCALAR_I32)
        return false;
    const whole = scalar === SCALAR_I32;
    const typed = new scalar.typed(bytes.buffer);
    if (dim === 1) {
        for (let i = 0; i < given.length; i++) {
            const value = given[i];
            if (typeof value !== "number" || !Number.isFinite(value) || (whole && (value | 0) !== value))
                return false;
            typed[i] = value;
        }
        return true;
    }
    for (let i = 0; i < given.length; i++) {
        const vector = given[i];
        if (!vector || typeof vector !== "object")
            return false;
        for (let part = 0; part < dim; part++) {
            const value = vector[VECTOR[part]];
            if (typeof value !== "number" || !Number.isFinite(value) || (whole && (value | 0) !== value))
                return false;
            typed[i * dim + part] = value;
        }
    }
    return true;
}
/** How a field that is one number or bool is read, with nothing made or called for it. */
var Plain;
(function (Plain) {
    Plain[Plain["None"] = 0] = "None";
    Plain[Plain["F32"] = 1] = "F32";
    Plain[Plain["I32"] = 2] = "I32";
    Plain[Plain["U32"] = 3] = "U32";
    Plain[Plain["Bool"] = 4] = "Bool";
    Plain[Plain["F64"] = 5] = "F64";
})(Plain || (Plain = {}));
/** @internal One field of a type, found once and read many times: a simulated class's field on the page. */
export class FieldAt {
    type;
    offset;
    plain;
    read;
    copies;
    fresh;
    /** What the field was read as where it isn't plain, by its value's place among its type's: the same object while the section's bytes are the same. */
    made = [];
    /** The section's `version` each of `made` is of. */
    versions = new Uint32Array(0);
    constructor(type, offset, plain, read, 
    /** A Map (1) or a Set (2): the page gets a copy each time, which it may change. */
    copies, 
    /** Made again at each read, where the page may change what it's given (`sim.get`). */
    fresh) {
        this.type = type;
        this.offset = offset;
        this.plain = plain;
        this.read = read;
        this.copies = copies;
        this.fresh = fresh;
    }
    /** The field of value `i` of `section`, the packet's section of its type. */
    of(packet, section, i) {
        const view = packet.view, at = section.values + i * section.stride + this.offset;
        switch (this.plain) {
            case Plain.F32: return view.getFloat32(at, true);
            case Plain.I32: return view.getInt32(at, true);
            case Plain.U32: return view.getUint32(at, true);
            case Plain.Bool: return view.getUint8(at) !== 0;
            case Plain.F64: return view.getFloat64(at, true);
        }
        if (this.fresh)
            return this.read(packet, view, at);
        if (i >= this.versions.length) {
            const room = Math.max(section.count, this.versions.length * 2);
            this.versions = new Uint32Array(room);
            this.made = new Array(room);
        }
        if (this.versions[i] !== section.version) {
            this.made[i] = this.read(packet, view, at);
            this.versions[i] = section.version;
        }
        const value = this.made[i];
        return this.copies === 0 ? value : this.copies === 1 ? new Map(value) : new Set(value);
    }
}
function plainOf(read) {
    return read === READ_F32 ? Plain.F32 : read === READ_I32 ? Plain.I32 : read === READ_U32 ? Plain.U32
        : read === READ_BOOL ? Plain.Bool : read === READ_F64 ? Plain.F64 : Plain.None;
}
/** The plain classes the match keeps objects of, by their names in the game: what one read on the page is made from. */
const plainClasses = new Map();
/** What a build's TypeScript says of its types, by their names: another build may number a family's classes otherwise. */
const structsOf = new WeakMap();
/** @internal What a game's module says of its types (@purrnet/vite). */
export function bindStructs(game, families, unset) {
    structsOf.set(game, { families, unset });
}
/** @internal A build put in a running one's place with none of its own, the host's edit built here, has that one's (keepAuthenticator). */
export function keepStructs(from, to) {
    const own = structsOf.get(from);
    if (own && !structsOf.has(to))
        structsOf.set(to, own);
}
/** @internal What @purrnet/vite's build adds after a class whose objects the match keeps (`brain = new Machine()`): the page's have its methods. `family`: the struct of the one it is of. */
export function bindPlain(type, name, family) {
    plainClasses.set(family === undefined ? name : `${family}.${name}`, type.prototype);
}
/** @internal Whether this page has every class of `game`'s families, for one put in a running one's place: a class written since isn't loaded. */
export function hasClasses(game) {
    return Object.entries(structsOf.get(game)?.families ?? {}).every(([struct, { kinds }]) => {
        const loaded = kinds.filter(([name]) => plainClasses.has(`${struct}.${name}`)).length;
        return loaded === 0 || loaded === kinds.length; // (None of them: the page reads none)
    });
}
/** PathStatus, ObstacleAvoidanceType, NavMeshObstacleShape and BehaviorStatus, whose values are numbers on the page as in simulated code. */
const NUMBERED = new Set(["Navigation.PathStatus", "Navigation.Avoidance", "Navigation.ObstacleShape", "BehaviorTrees.Status"]);
/** @internal An enum of a .purr file's that TypeScript has as its own: the page reads and sends its numbers. */
export function numberEnum(name) { NUMBERED.add(name); }
/** @internal The game's values, read and written by the schema. */
export class Values {
    types;
    shapes;
    enums;
    flags;
    simulated;
    freeze;
    cloneMaps;
    resolveEntity;
    recordReaders;
    structReaders;
    compilingStructs = new Set();
    /** What a record of a type with fields the page isn't given is made from: reading one of those says so. */
    holders = new Map();
    families;
    unset;
    constructor(types, shapes, enums, flags, options = false) {
        this.types = types;
        this.shapes = shapes;
        this.enums = enums;
        this.flags = new Set(flags);
        if (typeof options === "boolean") {
            this.simulated = options;
            this.freeze = false;
            this.cloneMaps = false;
            this.resolveEntity = undefined;
        }
        else {
            this.simulated = options.simulated ?? false;
            this.freeze = options.freeze ?? false;
            this.cloneMaps = options.cloneMaps ?? false;
            this.resolveEntity = options.resolveEntity;
        }
        const structs = typeof options === "object" && options.simulated && options.game ? structsOf.get(options.game) : undefined;
        this.families = structs?.families ?? {};
        this.unset = structs?.unset ?? {};
        this.recordReaders = new Array(types.length);
        this.structReaders = new Array(types.length);
    }
    /** User enums are top-level or a .purr file's, and NUMBERED's others are TypeScript's own. Other packages' types such as Box3D.BodyType keep their names. */
    typescriptEnum(type) {
        return this.simulated && (!type.includes(".") || NUMBERED.has(type));
    }
    /** The value of type `type` at `at` of the packet's view: an object of its fields. */
    read(packet, type, at) {
        let reader = this.recordReaders[type];
        if (reader === undefined) {
            reader = this.compileRecord(type, false, this.cloneMaps);
            if (type >= 0 && type < this.recordReaders.length)
                this.recordReaders[type] = reader;
        }
        return reader(packet, packet.view, at);
    }
    /** Whether the page is given a value: a grid's it isn't, nor a C library's, nor what holds one of those. */
    shown(at) {
        const shape = this.shapes[at];
        return shape.kind !== "grid" && shape.kind !== "other" && (shape.item < 0 || this.shown(shape.item)) && (shape.value < 0 || this.shown(shape.value));
    }
    /** The names of `type`'s fields that are read on the page. */
    fieldNames(type) {
        return (this.types[type]?.fields ?? []).filter(f => this.shown(f.shape)).map(f => f.name);
    }
    /** Type `type`'s field `name`, or null for one it hasn't or that the page isn't given. */
    field(type, name) {
        const field = this.types[type]?.fields.find(f => f.name === name);
        if (!field || !this.shown(field.shape))
            return null;
        const read = this.fieldReader(type, field), kind = this.shapes[field.shape].kind;
        const copies = !this.cloneMaps ? 0 : kind === "set" ? 2 : kind === "map" ? 1 : 0;
        return new FieldAt(type, field.offset, plainOf(read), read, copies, !this.freeze);
    }
    /** Throws where type `type` has a field `name` that the page isn't given. */
    given(type, name) {
        const of = this.types[type], field = of?.fields.find(f => f.name === name);
        if (field && !this.shown(field.shape))
            throw notGiven(of.name, field);
    }
    /** Reads type `type`'s field `name` of the value at `at`, or null for one it hasn't or that the page isn't given. */
    reader(type, name) {
        const field = this.types[type]?.fields.find(f => f.name === name);
        if (!field || !this.shown(field.shape))
            return null;
        const read = this.fieldReader(type, field), offset = field.offset;
        return offset ? (packet, view, at) => read(packet, view, at + offset) : read;
    }
    /** What a record of `type` is made from, where it has fields the page isn't given or is a class's object; else null. */
    holderOf(type) {
        const { name, fields } = this.types[type];
        const unshown = fields.filter(f => !this.shown(f.shape));
        const plain = this.simulated ? plainClasses.get(name) : undefined;
        if (!unshown.length)
            return plain ?? null;
        let holder = this.holders.get(type);
        if (!holder) {
            this.holders.set(type, holder = Object.create(plain ?? Object.prototype));
            for (const f of unshown) {
                Object.defineProperty(holder, f.name, { get() { throw notGiven(name, f); } });
            }
        }
        return holder;
    }
    /** What an object of the family's class `kind` is made from: its prototype, and what says so of a field the page isn't given. */
    kindHolder(type, [kind, has]) {
        const { name, fields } = this.types[type], prototype = plainClasses.get(`${name}.${kind}`);
        if (!prototype)
            throw new PurrError("PWB0013", `This page hasn't loaded the class \`${kind}\`, which a \`${name}\` of the match is. Reload the page.`);
        const unshown = fields.filter(f => has.includes(f.name) && !this.shown(f.shape));
        if (!unshown.length)
            return prototype;
        const holder = Object.create(prototype);
        for (const f of unshown)
            Object.defineProperty(holder, f.name, { get() { throw notGiven(name, f); } });
        return holder;
    }
    family(name) {
        return Object.hasOwn(this.families, name) ? this.families[name] : undefined;
    }
    /** Whether type `type`'s field `name` is undefined, not null, where it has no value. */
    isUnset(type, name) {
        return Object.hasOwn(this.unset, type) && this.unset[type].includes(name);
    }
    fieldReader(type, field) {
        const read = this.compileShape(field.shape);
        return this.isUnset(this.types[type].name, field.name) ? (packet, view, at) => read(packet, view, at) ?? undefined : read;
    }
    structReader(type) {
        let reader = this.structReaders[type];
        if (reader !== undefined)
            return reader;
        if (this.compilingStructs.has(type)) {
            return (p, v, at) => this.structReaders[type](p, v, at);
        }
        this.compilingStructs.add(type);
        try {
            reader = this.compileRecord(type, this.freeze, false);
            if (type >= 0 && type < this.structReaders.length)
                this.structReaders[type] = reader;
            return reader;
        }
        finally {
            this.compilingStructs.delete(type);
        }
    }
    compileRecord(type, freeze, cloneMaps) {
        const rawFields = this.types[type]?.fields;
        if (!rawFields || rawFields.length === 0) {
            return freeze ? () => EMPTY_FROZEN_OBJECT : () => ({});
        }
        const names = [];
        const offsets = [];
        const readers = [];
        const mapKinds = []; // 0 = normal, 1 = Map, 2 = Set
        let hasClonedMap = false;
        for (const field of rawFields) {
            if (!this.shown(field.shape))
                continue;
            names.push(field.name);
            offsets.push(field.offset);
            readers.push(this.fieldReader(type, field));
            const kind = this.shapes[field.shape].kind;
            mapKinds.push(!cloneMaps ? 0 : kind === "set" ? 2 : kind === "map" ? 1 : 0);
            hasClonedMap ||= mapKinds[mapKinds.length - 1] !== 0;
        }
        const family = this.family(this.types[type].name);
        const tag = family && rawFields.find(f => f.name === family.tag);
        if (tag) { // Null, or an object of the class it is of, with the fields that class has
            const kinds = [];
            const of = (n) => {
                const kind = family.kinds[n - 1], holder = this.kindHolder(type, kind);
                const has = names.map((_, i) => i).filter(i => kind[1].includes(names[i]));
                const pick = (all) => has.map(i => all[i]);
                return kinds[n] = this.recordOf(pick(names), pick(offsets), pick(readers), pick(mapKinds), freeze, () => Object.create(holder));
            };
            return ((p, v, at) => {
                const n = v.getInt32(at + tag.offset, true);
                return n > 0 && n <= family.kinds.length ? (kinds[n] ?? of(n))(p, v, at) : null; // (A command may be sent with a number that is no class's)
            });
        }
        const n = names.length, holder = this.holderOf(type);
        if (holder) {
            const plain = this.recordOf(names, offsets, readers, mapKinds, false, () => Object.create(holder));
            return freeze ? (p, v, at) => Object.freeze(plain(p, v, at)) : plain;
        }
        if (n === 0)
            return freeze ? () => EMPTY_FROZEN_OBJECT : () => ({});
        if (!hasClonedMap) {
            if (n === 1) {
                const k0 = names[0], o0 = offsets[0], r0 = readers[0];
                return freeze
                    ? (p, v, at) => {
                        const out = {};
                        out[k0] = r0(p, v, at + o0);
                        return Object.freeze(out);
                    }
                    : (p, v, at) => {
                        const out = {};
                        out[k0] = r0(p, v, at + o0);
                        return out;
                    };
            }
            if (n === 2) {
                const k0 = names[0], o0 = offsets[0], r0 = readers[0];
                const k1 = names[1], o1 = offsets[1], r1 = readers[1];
                return freeze
                    ? (p, v, at) => {
                        const out = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        return Object.freeze(out);
                    }
                    : (p, v, at) => {
                        const out = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        return out;
                    };
            }
            if (n === 3) {
                const k0 = names[0], o0 = offsets[0], r0 = readers[0];
                const k1 = names[1], o1 = offsets[1], r1 = readers[1];
                const k2 = names[2], o2 = offsets[2], r2 = readers[2];
                return freeze
                    ? (p, v, at) => {
                        const out = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        out[k2] = r2(p, v, at + o2);
                        return Object.freeze(out);
                    }
                    : (p, v, at) => {
                        const out = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        out[k2] = r2(p, v, at + o2);
                        return out;
                    };
            }
            if (n === 4) {
                const k0 = names[0], o0 = offsets[0], r0 = readers[0];
                const k1 = names[1], o1 = offsets[1], r1 = readers[1];
                const k2 = names[2], o2 = offsets[2], r2 = readers[2];
                const k3 = names[3], o3 = offsets[3], r3 = readers[3];
                return freeze
                    ? (p, v, at) => {
                        const out = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        out[k2] = r2(p, v, at + o2);
                        out[k3] = r3(p, v, at + o3);
                        return Object.freeze(out);
                    }
                    : (p, v, at) => {
                        const out = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        out[k2] = r2(p, v, at + o2);
                        out[k3] = r3(p, v, at + o3);
                        return out;
                    };
            }
            return freeze
                ? (p, v, at) => {
                    const out = {};
                    for (let i = 0; i < n; i++)
                        out[names[i]] = readers[i](p, v, at + offsets[i]);
                    return Object.freeze(out);
                }
                : (p, v, at) => {
                    const out = {};
                    for (let i = 0; i < n; i++)
                        out[names[i]] = readers[i](p, v, at + offsets[i]);
                    return out;
                };
        }
        return this.recordOf(names, offsets, readers, mapKinds, freeze, () => ({}));
    }
    /** A record of any fields, a Map or a Set of its own copied at each read. */
    recordOf(names, offsets, readers, mapKinds, freeze, make) {
        const n = names.length;
        return (p, v, at) => {
            const out = make();
            for (let i = 0; i < n; i++) {
                const val = readers[i](p, v, at + offsets[i]);
                const kind = mapKinds[i];
                if (kind === 1) {
                    const src = val;
                    Object.defineProperty(out, names[i], { enumerable: true, get: () => new Map(src) });
                }
                else if (kind === 2) {
                    const src = val;
                    Object.defineProperty(out, names[i], { enumerable: true, get: () => new Set(src) });
                }
                else {
                    out[names[i]] = val;
                }
            }
            return freeze ? Object.freeze(out) : out;
        };
    }
    compileShape(which) {
        const freeze = this.freeze, shape = this.shapes[which];
        switch (shape.kind) {
            case "struct":
                return this.structReader(shape.ref);
            case "optional": { // Its value, and null for none
                const [value, ok] = this.types[shape.ref].fields;
                const valueAt = value.offset, okAt = ok.offset;
                const read = this.compileShape(value.shape);
                return (packet, view, at) => view.getUint8(at + okAt) ? read(packet, view, at + valueAt) : null;
            }
            case "text":
                return READ_TEXT;
            case "list": {
                const element = this.shapes[shape.item], stride = element.size;
                if (!stride)
                    return freeze ? () => EMPTY_FROZEN_ARRAY : () => [];
                if (element.kind === "struct") {
                    const ref = element.ref;
                    let elemRead;
                    return (packet, view, at) => {
                        const handle = view.getUint32(at, true);
                        if (!handle || packet.strings < 0 || handle > packet.stringsCount) {
                            return freeze ? EMPTY_FROZEN_ARRAY : [];
                        }
                        const entryAt = packet.stringsEntries + (handle - 1) * 8;
                        const length = view.getUint32(entryAt + 4, true);
                        const count = Math.floor(length / stride);
                        if (!count)
                            return freeze ? EMPTY_FROZEN_ARRAY : [];
                        const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                        const read = elemRead ?? (elemRead = this.structReader(ref));
                        const items = new Array(count);
                        for (let i = 0, p = dataAt; i < count; i++, p += stride)
                            items[i] = read(packet, view, p);
                        return freeze ? Object.freeze(items) : items;
                    };
                }
                const scalar = plainScalar(element);
                if (scalar) {
                    const dim = Math.max(1, element.dim);
                    const typedCtor = scalar.typed;
                    const get = scalar.get;
                    if (dim === 1) {
                        const aligned = !!typedCtor && stride === 4;
                        return (packet, view, at) => {
                            const handle = view.getUint32(at, true);
                            if (!handle || packet.strings < 0 || handle > packet.stringsCount) {
                                return freeze ? EMPTY_FROZEN_ARRAY : [];
                            }
                            const entryAt = packet.stringsEntries + (handle - 1) * 8;
                            const length = view.getUint32(entryAt + 4, true);
                            const count = Math.floor(length / stride);
                            if (!count)
                                return freeze ? EMPTY_FROZEN_ARRAY : [];
                            const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                            const items = new Array(count);
                            const from = view.byteOffset + dataAt;
                            if (aligned && (from & 3) === 0) {
                                const typed = new typedCtor(view.buffer, from, count);
                                for (let i = 0; i < count; i++)
                                    items[i] = typed[i];
                            }
                            else {
                                for (let i = 0, p = dataAt; i < count; i++, p += stride)
                                    items[i] = get(view, p);
                            }
                            return freeze ? Object.freeze(items) : items;
                        };
                    }
                    if (scalar.isNumber) {
                        const part = scalar.size;
                        const aligned = !!typedCtor && stride === dim * 4;
                        return (packet, view, at) => {
                            const handle = view.getUint32(at, true);
                            if (!handle || packet.strings < 0 || handle > packet.stringsCount) {
                                return freeze ? EMPTY_FROZEN_ARRAY : [];
                            }
                            const entryAt = packet.stringsEntries + (handle - 1) * 8;
                            const length = view.getUint32(entryAt + 4, true);
                            const count = Math.floor(length / stride);
                            if (!count)
                                return freeze ? EMPTY_FROZEN_ARRAY : [];
                            const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                            const items = new Array(count);
                            const from = view.byteOffset + dataAt;
                            if (aligned && (from & 3) === 0) {
                                const typed = new typedCtor(view.buffer, from, count * dim);
                                if (dim === 2) {
                                    for (let i = 0, j = 0; i < count; i++, j += 2)
                                        items[i] = new Vec2(typed[j], typed[j + 1]);
                                }
                                else {
                                    for (let i = 0, j = 0; i < count; i++, j += 3)
                                        items[i] = new Vec3(typed[j], typed[j + 1], typed[j + 2]);
                                }
                            }
                            else if (dim === 2) {
                                for (let i = 0, p = dataAt; i < count; i++, p += stride) {
                                    items[i] = new Vec2(get(view, p), get(view, p + part));
                                }
                            }
                            else {
                                for (let i = 0, p = dataAt; i < count; i++, p += stride) {
                                    items[i] = new Vec3(get(view, p), get(view, p + part), get(view, p + 2 * part));
                                }
                            }
                            return freeze ? Object.freeze(items) : items;
                        };
                    }
                }
                const elemRead = this.compileShape(shape.item);
                return (packet, view, at) => {
                    const handle = view.getUint32(at, true);
                    if (!handle || packet.strings < 0 || handle > packet.stringsCount) {
                        return freeze ? EMPTY_FROZEN_ARRAY : [];
                    }
                    const entryAt = packet.stringsEntries + (handle - 1) * 8;
                    const length = view.getUint32(entryAt + 4, true);
                    const count = Math.floor(length / stride);
                    if (!count)
                        return freeze ? EMPTY_FROZEN_ARRAY : [];
                    const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                    const items = new Array(count);
                    for (let i = 0, p = dataAt; i < count; i++, p += stride)
                        items[i] = elemRead(packet, view, p);
                    return freeze ? Object.freeze(items) : items;
                };
            }
            case "array": {
                const count = shape.count, stride = this.shapes[shape.item].size, read = this.compileShape(shape.item);
                return (packet, view, at) => {
                    const items = new Array(count);
                    for (let i = 0, p = at; i < count; i++, p += stride)
                        items[i] = read(packet, view, p);
                    return freeze ? Object.freeze(items) : items;
                };
            }
            case "set": {
                const keySize = this.shapes[shape.item].size;
                let keyRead;
                return (packet, view, at) => {
                    const out = new Set();
                    const handle = view.getUint32(at, true);
                    if (!handle || packet.strings < 0 || handle > packet.stringsCount)
                        return out;
                    const entryAt = packet.stringsEntries + (handle - 1) * 8;
                    const length = view.getUint32(entryAt + 4, true);
                    if (length < 8)
                        return out;
                    const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                    const count = view.getUint32(dataAt, true);
                    if (!count)
                        return out;
                    const readKey = keyRead ?? (keyRead = this.compileShape(shape.item));
                    const limit = Math.min(count, Math.floor((length - 8) / keySize));
                    for (let i = 0, p = dataAt + 8; i < limit; i++, p += keySize)
                        out.add(readKey(packet, view, p));
                    return out;
                };
            }
            case "map": {
                const keySize = this.shapes[shape.item].size, valSize = this.shapes[shape.value].size;
                let keyRead;
                let valRead;
                return (packet, view, at) => {
                    const out = new Map();
                    const handle = view.getUint32(at, true);
                    if (!handle || packet.strings < 0 || handle > packet.stringsCount)
                        return out;
                    const entryAt = packet.stringsEntries + (handle - 1) * 8;
                    const length = view.getUint32(entryAt + 4, true);
                    if (length < 8)
                        return out;
                    const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                    const count = view.getUint32(dataAt, true);
                    if (!count)
                        return out;
                    const readKey = keyRead ?? (keyRead = this.compileShape(shape.item));
                    const readVal = valRead ?? (valRead = this.compileShape(shape.value));
                    const keysBytes = (count * keySize + 7) & ~7;
                    const valsBase = dataAt + 8 + keysBytes;
                    const availVals = length - 8 - keysBytes;
                    const limit = availVals <= 0 ? 0 : Math.min(count, Math.floor(availVals / valSize));
                    for (let i = 0, kp = dataAt + 8, vp = valsBase; i < limit; i++, kp += keySize, vp += valSize) {
                        out.set(readKey(packet, view, kp), readVal(packet, view, vp));
                    }
                    return out;
                };
            }
            case "entity": {
                const resolve = this.resolveEntity;
                if (resolve) {
                    return (packet, view, at) => {
                        const e = packet.entityOf(view.getUint32(at, true), view.getUint32(at + 4, true), view.getUint32(at + 8, true), view.getUint32(at + 12, true));
                        return e ? resolve(e) : null;
                    };
                }
                return READ_ENTITY_RAW;
            }
            case "localEntity": return READ_LOCAL_ENTITY;
            case "char": return READ_CHAR;
            case "color": return READ_COLOR;
            case "rect": return READ_RECT;
            case "quaternion": return READ_QUAT_F32;
            case "matrix":
            case "doubleMatrix": { // Column by column, as a THREE.Matrix4's `elements` are and its fromArray takes
                const count = shape.dim * shape.dim, { get, size } = scalarOf(shape);
                return (_p, view, at) => {
                    const columns = new Array(count);
                    for (let i = 0; i < count; i++)
                        columns[i] = get(view, at + i * size);
                    return Object.freeze(columns);
                };
            }
            case "enum": {
                const scalar = scalarOf(shape);
                if (this.flags.has(shape.type) || this.typescriptEnum(shape.type)) {
                    return scalarFieldReader(scalar);
                }
                const e = this.enums[shape.ref];
                if (!e)
                    return scalarFieldReader(scalar);
                const get = scalar.get;
                const byValue = new Map();
                for (let i = 0; i < e.values.length; i++)
                    byValue.set(e.values[i], e.members[i]);
                return (_p, view, at) => {
                    const n = get(view, at);
                    return byValue.get(n) ?? n;
                };
            }
            default: {
                const scalar = scalarOf(shape);
                if (!scalar)
                    throw new Error(`a ${shape.type} was to be read, which the page isn't given`); // `shown` says so before
                const dim = Math.max(1, shape.dim);
                if (dim === 1)
                    return scalarFieldReader(scalar);
                const get = scalar.get;
                const step = scalar.size;
                if (scalar.isNumber) {
                    if (dim === 2) {
                        if (scalar === SCALAR_F32)
                            return READ_VEC2_F32;
                        return (_p, view, at) => new Vec2(get(view, at), get(view, at + step));
                    }
                    if (dim === 3) {
                        if (scalar === SCALAR_F32)
                            return READ_VEC3_F32;
                        return (_p, view, at) => new Vec3(get(view, at), get(view, at + step), get(view, at + 2 * step));
                    }
                }
                const count = Math.min(dim, 4);
                return (_p, view, at) => {
                    const vector = {};
                    for (let i = 0; i < count; i++)
                        vector[VECTOR[i]] = get(view, at + i * step);
                    return Object.freeze(vector);
                };
            }
        }
    }
    /**
     * The bytes `values` are sent as for the command `type` (`name` in messages): its value, its declared defaults
     * where `values` leaves a field out, then its text and lists, as purr_embed_command takes them. `written` has
     * the name a message says for a field the game names otherwise than the developer did (a worker's `input`, `input_` there).
     */
    write(type, name, values, texts, written) {
        const schema = this.types[type];
        const value = new Uint8Array(schema.size);
        if (schema.defaults) {
            for (let i = 0; i < schema.size; i++)
                value[i] = parseInt(schema.defaults.slice(i * 2, i * 2 + 2), 16) || 0;
        }
        const to = { name, path: [], tail: [] }, tail = to.tail;
        const view = new DataView(value.buffer);
        const known = new Set(schema.fields.map(f => f.name));
        for (const key of Object.keys(values)) {
            if (!known.has(key)) {
                throw new PurrError("PWB0013", `${name} has no value "${key}". It takes ${[...known].join(", ") || "nothing"}.`);
            }
        }
        for (const field of schema.fields) {
            let given = values[field.name];
            if (given === undefined && texts[field.name] !== undefined)
                given = texts[field.name];
            if (given === undefined)
                continue; // Its declared default, or zero
            to.path[0] = written?.[field.name] ?? field.name;
            this.writeShape(view, field.shape, field.offset, given, to);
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
    /**
     * An input's value over `view`, which is its size: each field of `fields` (TypeScript's name to the game's) from
     * `values`, and the rest zero.
     */
    writeInput(type, name, values, fields, view) {
        new Uint8Array(view.buffer, view.byteOffset, view.byteLength).fill(0);
        const schema = this.types[type];
        for (const written in fields) {
            const field = schema.fields.find(f => f.name === fields[written]);
            if (!field) {
                throw new PurrError("PWB0007", `${name}.${written} isn't in the running game. Build the game again and reload the page.`);
            }
            this.writeShape(view, field.shape, field.offset, values[written] ?? (this.isUnset(schema.name, field.name) ? null : values[written]), { name, path: [written], tail: [] });
        }
    }
    /** Sets what was given of an input's `@accumulate` fields to zero in `values`: the game has it now. */
    clearAccumulated(type, values, fields) {
        for (const field of this.types[type].fields) {
            if (!field.accumulate)
                continue;
            const { kind, dim } = this.shapes[field.shape];
            const zero = kind === "bool" ? false : dim === 2 ? Vec2.zero : dim < 3 ? 0 : kind === "int" ? Int3.zero : Vec3.zero;
            for (const written in fields)
                if (fields[written] === field.name)
                    values[written] = zero;
        }
    }
    /** What the page takes for `shape`, as a sentence says it. */
    label(shape) {
        const like = shape.dim < 4 ? `, like a THREE.Vector${shape.dim}` : "";
        switch (shape.kind) {
            case "bool": return "a boolean";
            case "char": return "a string of one character";
            case "byte":
            case "int": return shape.dim > 1 ? `an object of whole numbers ${VECTOR.slice(0, shape.dim).join(", ")}${like}` : "a whole number";
            case "float":
            case "double": return shape.dim > 1 ? `an object with ${VECTOR.slice(0, shape.dim).join(", ")}${like}` : "a finite number";
            case "long":
            case "object": return "a bigint";
            case "quaternion": return "an object with x, y, z, w, like a THREE.Quaternion";
            case "color": return "an object with r, g, b, like a THREE.Color";
            case "rect": return "an object with x, y, width, height";
            case "matrix":
            case "doubleMatrix": return `an array of ${shape.dim * shape.dim} finite numbers${shape.dim > 2 ? `, or a THREE.Matrix${shape.dim}` : ""}`;
            case "player": return "a player's number";
            case "prefab": return "a prefab's number";
            case "text": return "a string";
            case "list": return `an array (\`${shape.type}\`)`;
            case "array": return `an array of ${shape.count} (\`${shape.type}\`)`;
            case "map": return `a Map (\`${shape.type}\`)`;
            case "set": return `a Set (\`${shape.type}\`)`;
            case "struct": return `an object (\`${shape.type}\`)`;
            case "optional": return `${this.label(this.shapes[shape.item])}, or null`;
            case "entity": return "an entity from sim.entities or sim.get, or null";
            case "enum": {
                const e = this.enums[shape.ref];
                if (this.flags.has(shape.type))
                    return `a number, as \`${shape.type}\` is a flags enum,`;
                if (!e || this.typescriptEnum(shape.type))
                    return `a member of \`${shape.type}\``;
                return `one of ${e.members.map(m => JSON.stringify(m)).join(", ")}`;
            }
            default: return `a \`${shape.type}\``;
        }
    }
    unlike(shape, given, to, words = described(given)) {
        const path = to.path.join("");
        if (shape.kind === "grid" || shape.kind === "other" || shape.kind === "localEntity") {
            return new PurrError("PWB0013", `${to.name} takes ${this.label(shape)} for \`${path}\`, which can't be given from here. Take ${shape.kind === "grid"
                ? "a list, and fill the grid from it," : "numbers, vectors, text, entities, or structs and lists of those"} in its place`);
        }
        return new PurrError("PWB0013", `${to.name} takes ${this.label(shape)} for \`${path}\`, not ${words}`);
    }
    /** A number for `shape`, or the refusal: a finite one, and a whole one its bytes have room for where it isn't a float. */
    number(shape, given, to, part) {
        const float = shape.kind === "float" || shape.kind === "double" || shape.dim === 0 && scalarOf(shape) === SCALAR_F32 || shape.kind.endsWith("atrix");
        if (typeof given === "number" && (float ? Number.isFinite(given) : Number.isInteger(given))) {
            if (float)
                return given;
            const bits = shape.size / Math.max(1, shape.dim) * 8, signed = shape.kind === "int" || shape.kind === "enum" && bits === 32;
            const least = signed ? -(2 ** 31) : 0, most = signed ? 2 ** 31 - 1 : 2 ** bits - 1;
            if (given >= least && given <= most)
                return given;
            if (part)
                to.path.push(part);
            const takes = shape.kind === "byte" || shape.kind === "int" ? "a whole number" : this.label(shape).replace(/,$/, "");
            throw new PurrError("PWB0013", `${to.name} takes ${takes} from ${least} to ${most} for \`${to.path.join("")}\`, not ${given}`);
        }
        if (part === undefined)
            throw this.unlike(shape, given, to);
        to.path.push(part);
        throw new PurrError("PWB0013", `${to.name} takes ${float ? "a finite number" : "a whole number"} for \`${to.path.join("")}\`, not ${described(given)}`);
    }
    writeShape(view, which, at, given, to) {
        const shape = this.shapes[which], { path, tail } = to;
        switch (shape.kind) {
            case "struct": {
                const { name, fields } = this.types[shape.ref], family = this.family(name);
                const kind = family && given && typeof given === "object" ? family.kinds.findIndex(([k]) => plainClasses.get(`${name}.${k}`) === Object.getPrototypeOf(given)) : -1;
                if (family) {
                    new Uint8Array(view.buffer, view.byteOffset + at, shape.size).fill(0); // Over its default: a field its class has none of is zero
                    if (given === null)
                        return;
                    if (kind < 0)
                        throw this.unlike(shape, given, to);
                }
                if (!given || typeof given !== "object")
                    throw this.unlike(shape, given, to);
                for (const f of fields) {
                    if (family) {
                        if (f.name === family.tag)
                            view.setInt32(at + f.offset, kind + 1, true);
                        if (!family.kinds[kind][1].includes(f.name))
                            continue;
                    }
                    let value = given[f.name];
                    if (value === undefined && this.isUnset(name, f.name))
                        value = null;
                    path.push(`.${f.name}`);
                    if (value === undefined) {
                        throw new PurrError("PWB0013", `${to.name} was given no \`${path.join("")}\`: a \`${shape.type}\` needs each of its fields`);
                    }
                    this.writeShape(view, f.shape, at + f.offset, value, to);
                    path.pop();
                }
                return;
            }
            case "optional": {
                const [value, ok] = this.types[shape.ref].fields;
                new Uint8Array(view.buffer, view.byteOffset + at, shape.size).fill(0); // Over its default
                if (given === null)
                    return;
                view.setUint8(at + ok.offset, 1);
                this.writeShape(view, value.shape, at + value.offset, given, to);
                return;
            }
            case "text": {
                if (typeof given !== "string")
                    throw this.unlike(shape, given, to);
                if (given.length) {
                    tail.push(encoder.encode(given));
                    view.setUint32(at, tail.length, true);
                }
                return;
            }
            case "array": {
                if (!Array.isArray(given))
                    throw this.unlike(shape, given, to);
                if (given.length !== shape.count)
                    throw this.unlike(shape, given, to, `${given.length} value${given.length === 1 ? "" : "s"}`);
                const { size } = this.shapes[shape.item];
                for (let i = 0; i < given.length; i++)
                    this.writeItem(view, shape.item, at + i * size, given[i], to, i);
                return;
            }
            case "list": {
                if (!Array.isArray(given))
                    throw this.unlike(shape, given, to);
                if (!given.length)
                    return;
                const item = this.shapes[shape.item];
                const bytes = new Uint8Array(given.length * item.size);
                // Numbers and vectors go as one array; where one of them is wrong, each is written alone to say which
                if (!plainListInto(bytes, given, item)) {
                    const items = new DataView(bytes.buffer);
                    for (let i = 0; i < given.length; i++)
                        this.writeItem(items, shape.item, i * item.size, given[i], to, i);
                }
                tail.push(bytes);
                view.setUint32(at, tail.length, true);
                return;
            }
            case "set":
            case "map": {
                // Its count, 0, its keys side by side (to 8 bytes), then its values; a Set its keys alone (a worker's inputs)
                if (!(shape.kind === "set" ? given instanceof Set : given instanceof Map))
                    throw this.unlike(shape, given, to);
                const entries = given;
                if (!entries.size)
                    return;
                const keySize = this.shapes[shape.item].size, valueSize = shape.kind === "map" ? this.shapes[shape.value].size : 0;
                const keys = (entries.size * keySize + 7) & ~7;
                const bytes = new Uint8Array(8 + keys + entries.size * valueSize);
                const items = new DataView(bytes.buffer);
                items.setUint32(0, entries.size, true);
                let i = 0;
                for (const [key, value] of entries.entries()) {
                    if (valueSize) {
                        this.writeItem(items, shape.item, 8 + i * keySize, key, to, i, "'s key");
                        this.writeItem(items, shape.value, 8 + keys + i * valueSize, value, to, i, "'s value");
                    }
                    else {
                        this.writeItem(items, shape.item, 8 + i * keySize, key, to, i);
                    }
                    i++;
                }
                tail.push(bytes);
                view.setUint32(at, tail.length, true);
                return;
            }
            case "entity": {
                if (given === null)
                    return;
                const resolved = entityOfObject(given) ?? given;
                const words = resolved?.words;
                if (!words || resolved.local)
                    throw this.unlike(shape, given, to);
                words.forEach((word, i) => view.setUint32(at + i * 4, word, true));
                return;
            }
            case "enum": {
                const scalar = scalarOf(shape);
                if (this.flags.has(shape.type) || this.typescriptEnum(shape.type)) {
                    scalar.set(view, at, this.number(shape, given, to));
                    return;
                }
                const e = this.enums[shape.ref], i = e ? e.members.indexOf(given) : -1;
                if (i < 0)
                    throw this.unlike(shape, given, to);
                scalar.set(view, at, e.values[i]);
                return;
            }
            case "bool":
                if (typeof given !== "boolean")
                    throw this.unlike(shape, given, to);
                view.setUint8(at, given ? 1 : 0);
                return;
            case "char": {
                const code = typeof given === "string" ? given.codePointAt(0) : undefined;
                if (code === undefined || String.fromCodePoint(code) !== given)
                    throw this.unlike(shape, given, to);
                view.setUint32(at, code, true);
                return;
            }
            case "long":
            case "object":
                if (typeof given !== "bigint")
                    throw this.unlike(shape, given, to);
                if (BigInt.asIntN(64, given) !== given) {
                    throw new PurrError("PWB0013", `${to.name} takes a bigint from ${-(2n ** 63n)} to ${2n ** 63n - 1n} for \`${path.join("")}\`, not ${given}`);
                }
                view.setBigInt64(at, given, true);
                return;
            case "matrix":
            case "doubleMatrix": {
                const columns = given?.elements ?? given;
                const scalar = scalarOf(shape), count = shape.dim * shape.dim;
                if (!Array.isArray(columns) || columns.length !== count)
                    throw this.unlike(shape, given, to);
                for (let i = 0; i < count; i++)
                    scalar.set(view, at + i * scalar.size, this.number(shape, columns[i], to, `[${i}]`));
                return;
            }
            case "other":
            case "grid":
            case "localEntity": throw this.unlike(shape, given, to);
            default: {
                const scalar = scalarOf(shape);
                const parts = shape.kind === "color" ? COLOR : shape.kind === "rect" ? RECT : shape.kind === "quaternion" ? VECTOR : null;
                const lanes = parts ? 4 : Math.max(1, shape.dim);
                if (lanes === 1) {
                    scalar.set(view, at, this.number(shape, given, to));
                    return;
                }
                if (!given || typeof given !== "object")
                    throw this.unlike(shape, given, to);
                for (let i = 0; i < lanes; i++) {
                    const part = (parts ?? VECTOR)[i];
                    let value = given[part];
                    if (value === undefined && part === "a")
                        value = 1; // A THREE.Color has none
                    scalar.set(view, at + i * scalar.size, this.number(shape, value, to, `.${part}`));
                }
            }
        }
    }
    /** One of a container's: the `i`th, or of a map its key or its value. */
    writeItem(view, which, at, given, to, i, part = "") {
        to.path.push(`[${i}]${part}`);
        this.writeShape(view, which, at, given, to);
        to.path.pop();
    }
}
//# sourceMappingURL=values.js.map