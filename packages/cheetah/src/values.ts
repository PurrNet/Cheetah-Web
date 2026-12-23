// The game's values as JavaScript: read out of the frame's packet (a component's, a singleton's), and written into the
// bytes a command is sent with. The schema says each type's fields: their kind, place and size (purr_schema_json,
// engine/src/embed_game.c); the packet's STRINGS hold text and lists (purr/embed_game.h).

import { entityOfObject } from "./authoring.js";
import { described, PurrError } from "./errors.js";
import { Quat, Vec2, Vec3 } from "./math.js";
import type { FramePacket, PacketEntity, Section } from "./packet.js";

/** @internal A field as the schema says it. */
export interface SchemaField {
    readonly name: string;
    /** As the game writes it: "float3", "List<int>", "Team". */
    readonly type: string;
    /** int, float, long, double, byte, bool, enum, struct, text, list, entity, map, grid or plain. */
    readonly kind: string;
    /** A vector's numbers (float3: 3). */
    readonly dim: number;
    /** A struct's type, or a list's element type (-1: a number or vector of its own). */
    readonly ref: number;
    readonly offset: number;
    readonly size: number;
    /** A list's element size. */
    readonly element: number;
}

/** @internal A type as the schema says it. */
export interface SchemaType {
    readonly name: string;
    readonly kind: string;
    readonly size: number;
    readonly local?: number;
    readonly fields: readonly SchemaField[];
    /** Its declared defaults' bytes, as hex (a component's, a command's). */
    readonly defaults?: string;
}

/** @internal An enum as the schema says it. */
export interface SchemaEnum {
    readonly name: string;
    /** A value's bytes: 1, 2 or 4. */
    readonly size: number;
    readonly members: readonly string[];
    readonly values: readonly number[];
}

const VECTOR = ["x", "y", "z", "w"] as const;
const EMPTY_FROZEN_ARRAY: readonly unknown[] = Object.freeze([]);
const EMPTY_FROZEN_OBJECT: Readonly<Record<string, unknown>> = Object.freeze({});
const decoder = new TextDecoder();
const encoder = new TextEncoder();
const textScratch = new Uint8Array(4096);

function decodeText(view: DataView, start: number, length: number): string {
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

/** How a number of `size` bytes, named `type` in the game, is read and written. */
interface Scalar {
    readonly size: number;
    /** Whether `get` returns a JS `number` (false for `bool` and `bigint`). */
    readonly isNumber: boolean;
    /** A 4-byte number's array type: a list of them is read and written as one, where its bytes are aligned. */
    readonly typed?: Float32ArrayConstructor | Int32ArrayConstructor | Uint32ArrayConstructor;
    get(view: DataView, at: number): number | bigint | boolean;
    set(view: DataView, at: number, value: number | bigint | boolean): void;
}

const SCALAR_BOOL: Scalar = { size: 1, isNumber: false, get: (v, at) => v.getUint8(at) !== 0, set: (v, at, x) => v.setUint8(at, x ? 1 : 0) };
const SCALAR_I64: Scalar = { size: 8, isNumber: false, get: (v, at) => v.getBigInt64(at, true), set: (v, at, x) => v.setBigInt64(at, BigInt(x as bigint), true) };
const SCALAR_U64: Scalar = { size: 8, isNumber: false, get: (v, at) => v.getBigUint64(at, true), set: (v, at, x) => v.setBigUint64(at, BigInt(x as bigint), true) };
const SCALAR_F64: Scalar = { size: 8, isNumber: true, get: (v, at) => v.getFloat64(at, true), set: (v, at, x) => v.setFloat64(at, Number(x), true) };
const SCALAR_F32: Scalar = { size: 4, isNumber: true, typed: Float32Array, get: (v, at) => v.getFloat32(at, true), set: (v, at, x) => v.setFloat32(at, Number(x), true) };
const SCALAR_I8: Scalar = { size: 1, isNumber: true, get: (v, at) => v.getInt8(at), set: (v, at, x) => v.setInt8(at, Number(x)) };
const SCALAR_U8: Scalar = { size: 1, isNumber: true, get: (v, at) => v.getUint8(at), set: (v, at, x) => v.setUint8(at, Number(x)) };
const SCALAR_I16: Scalar = { size: 2, isNumber: true, get: (v, at) => v.getInt16(at, true), set: (v, at, x) => v.setInt16(at, Number(x), true) };
const SCALAR_U16: Scalar = { size: 2, isNumber: true, get: (v, at) => v.getUint16(at, true), set: (v, at, x) => v.setUint16(at, Number(x), true) };
const SCALAR_I32: Scalar = { size: 4, isNumber: true, typed: Int32Array, get: (v, at) => v.getInt32(at, true), set: (v, at, x) => v.setInt32(at, Number(x), true) };
const SCALAR_U32: Scalar = { size: 4, isNumber: true, typed: Uint32Array, get: (v, at) => v.getUint32(at, true), set: (v, at, x) => v.setUint32(at, Number(x), true) };

const READ_BOOL: FieldReader = (_p, v, at) => v.getUint8(at) !== 0;
const READ_I64: FieldReader = (_p, v, at) => v.getBigInt64(at, true);
const READ_U64: FieldReader = (_p, v, at) => v.getBigUint64(at, true);
const READ_F64: FieldReader = (_p, v, at) => v.getFloat64(at, true);
const READ_F32: FieldReader = (_p, v, at) => v.getFloat32(at, true);
const READ_I8: FieldReader = (_p, v, at) => v.getInt8(at);
const READ_U8: FieldReader = (_p, v, at) => v.getUint8(at);
const READ_I16: FieldReader = (_p, v, at) => v.getInt16(at, true);
const READ_U16: FieldReader = (_p, v, at) => v.getUint16(at, true);
const READ_I32: FieldReader = (_p, v, at) => v.getInt32(at, true);
const READ_U32: FieldReader = (_p, v, at) => v.getUint32(at, true);
const READ_VEC2_F32: FieldReader = (_p, v, at) => new Vec2(v.getFloat32(at, true), v.getFloat32(at + 4, true));
const READ_VEC3_F32: FieldReader = (_p, v, at) => new Vec3(v.getFloat32(at, true), v.getFloat32(at + 4, true), v.getFloat32(at + 8, true));
const READ_QUAT_F32: FieldReader = (_p, v, at) => new Quat(
    v.getFloat32(at, true), v.getFloat32(at + 4, true), v.getFloat32(at + 8, true), v.getFloat32(at + 12, true),
);
const READ_TEXT: FieldReader = (packet, view, at) => {
    const handle = view.getUint32(at, true);
    if (!handle || packet.strings < 0 || handle > packet.stringsCount) return "";
    const entryAt = packet.stringsEntries + (handle - 1) * 8;
    const length = view.getUint32(entryAt + 4, true);
    if (!length) return "";
    const offset = view.getUint32(entryAt, true);
    return decodeText(view, view.byteOffset + packet.stringsData + offset, length);
};
const READ_ENTITY_RAW: FieldReader = (packet, view, at) => packet.entityOf(
    view.getUint32(at, true), view.getUint32(at + 4, true), view.getUint32(at + 8, true), view.getUint32(at + 12, true),
);

function scalarFieldReader(scalar: Scalar): FieldReader {
    if (scalar === SCALAR_I32) return READ_I32;
    if (scalar === SCALAR_F32) return READ_F32;
    if (scalar === SCALAR_U32) return READ_U32;
    if (scalar === SCALAR_BOOL) return READ_BOOL;
    if (scalar === SCALAR_F64) return READ_F64;
    if (scalar === SCALAR_I64) return READ_I64;
    if (scalar === SCALAR_U64) return READ_U64;
    if (scalar === SCALAR_U8) return READ_U8;
    if (scalar === SCALAR_I8) return READ_I8;
    if (scalar === SCALAR_I16) return READ_I16;
    if (scalar === SCALAR_U16) return READ_U16;
    const get = scalar.get;
    return (_p, v, at) => get(v, at);
}

function scalarOf(kind: string, type: string, size: number): Scalar | null {
    const base = type.replace(/[0-9]+$/, ""); // float3's numbers are floats
    if (kind === "bool" || base === "bool") return SCALAR_BOOL;
    if (kind === "long" || base === "long" || base === "ulong") return base === "ulong" ? SCALAR_U64 : SCALAR_I64;
    if (kind === "double" || base === "double" || (kind === "float" && size === 8)) return SCALAR_F64;
    if (kind === "float" || base === "float") return SCALAR_F32;
    if (kind === "byte" || base === "byte" || size === 1) return base === "sbyte" ? SCALAR_I8 : SCALAR_U8;
    if (size === 2) return kind === "enum" || base === "ushort" ? SCALAR_U16 : SCALAR_I16; // (`enum Reach : ushort`)
    if (size === 4) return base === "uint" || base === "PlayerID" ? SCALAR_U32 : SCALAR_I32;
    return null;
}

/** @internal Only numeric storage, never a string, collection handle or entity masquerading as an integer. */
export function numericField(type: SchemaType, name: string) {
    const field = type.fields.find(f => f.name === name);
    if (field && /^(float|double|int|uint|byte|enum)$/.test(field.kind)) {
        const width = Math.max(1, field.dim);
        const scalar = scalarOf(field.kind, field.type, field.size / width);
        if (scalar?.isNumber && width * scalar.size === field.size && field.offset >= 0 && field.offset + field.size <= type.size)
            return { offset: field.offset, width, scalar };
    }
    throw new PurrError("PWB0006", `Choose a numeric field or vector of ${type.name} instead of '${name}'. Use sim.get for other values.`);
}

/** Drops layout-version tags (e.g. "Map<string, int>#map-order-2" -> "Map<string, int>"). */
function baseType(type: string): string {
    const hash = type.indexOf("#");
    return hash >= 0 ? type.slice(0, hash) : type;
}

/** The element type of a list's name ("List<int>": "int"). */
function inner(type: string): string {
    const t = baseType(type);
    const open = t.indexOf("<");
    return open >= 0 && t.endsWith(">") ? t.slice(open + 1, -1).trim() : t;
}

/** Splits a Map's inner "K, V" at its top-level comma. */
function splitMapTypes(text: string): [string, string] | null {
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === "<") depth++;
        else if (ch === ">") depth--;
        else if (ch === "," && depth === 0) return [text.slice(0, i).trim(), text.slice(i + 1).trim()];
    }
    return null;
}

/** Whether a list's element is a number, a bool or a vector of them: read and written with one reader for the whole list. */
function plainScalar(element: SchemaField): Scalar | null {
    if (element.kind === "enum" || element.kind === "text" || element.kind === "entity" || element.type === "quaternion") return null;
    const dim = Math.max(1, element.dim);
    return dim > 3 ? null : scalarOf(element.kind, element.type, element.size / dim);
}

/**
 * Writes a list of 4-byte numbers, or of vectors of them, into `bytes` (new, so aligned) as one array. False, with
 * nothing decided, where an element isn't a finite number or a vector of them: writing each alone says which.
 */
function plainListInto(bytes: Uint8Array, given: readonly unknown[], element: SchemaField): boolean {
    const scalar = plainScalar(element);
    const dim = Math.max(1, element.dim);
    if (!scalar?.typed || element.size !== dim * 4) return false;
    const typed = new (scalar.typed as Float32ArrayConstructor)(bytes.buffer as ArrayBuffer);
    if (dim === 1) {
        for (let i = 0; i < given.length; i++) {
            const value = given[i];
            if (typeof value !== "number" || !Number.isFinite(value)) return false;
            typed[i] = value;
        }
        return true;
    }
    for (let i = 0; i < given.length; i++) {
        const vector = given[i] as Record<string, unknown> | null;
        if (!vector || typeof vector !== "object") return false;
        for (let part = 0; part < dim; part++) {
            const value = vector[VECTOR[part]!];
            if (typeof value !== "number" || !Number.isFinite(value)) return false;
            typed[i * dim + part] = value;
        }
    }
    return true;
}

/** @internal Options for `Values` decoding behavior. */
export interface ValuesOptions {
    /** Simulated TypeScript uses numeric enums for user-defined enums. */
    readonly simulated?: boolean;
    /** Freeze decoded structs and lists so match values read on the page stay read-only. */
    readonly freeze?: boolean;
    /** Wrap top-level Map/Set fields in cloning getters so mutating a read Map/Set can't corrupt cached frame records. */
    readonly cloneMaps?: boolean;
    /** Converts a decoded match `PacketEntity` into its page object (e.g. a `Simulated` instance). */
    readonly resolveEntity?: (entity: PacketEntity) => unknown;
}

type FieldReader = (packet: FramePacket, view: DataView, at: number) => unknown;

/** How a field that is one number or bool is read, with nothing made or called for it. */
const enum Plain { None, F32, I32, U32, Bool, F64 }

/** @internal One field of a type, found once and read many times: a simulated class's field on the page. */
export class FieldAt {
    /** What the field was read as where it isn't plain, by its value's place among its type's: the same object while the section's bytes are the same. */
    private made: unknown[] = [];
    /** The section's `version` each of `made` is of. */
    private versions = new Uint32Array(0);

    constructor(
        readonly type: number,
        private readonly offset: number,
        private readonly plain: Plain,
        private readonly read: FieldReader,
        /** A Map (1) or a Set (2): the page gets a copy each time, which it may change. */
        private readonly copies: 0 | 1 | 2,
        /** Made again at each read, where the page may change what it's given (`sim.get`). */
        private readonly fresh: boolean,
    ) {}

    /** The field of value `i` of `section`, the packet's section of its type. */
    of(packet: FramePacket, section: Section, i: number): unknown {
        const view = packet.view!, at = section.values + i * section.stride + this.offset;
        switch (this.plain) {
        case Plain.F32: return view.getFloat32(at, true);
        case Plain.I32: return view.getInt32(at, true);
        case Plain.U32: return view.getUint32(at, true);
        case Plain.Bool: return view.getUint8(at) !== 0;
        case Plain.F64: return view.getFloat64(at, true);
        }
        if (this.fresh) return this.read(packet, view, at);
        if (i >= this.versions.length) {
            const room = Math.max(section.count, this.versions.length * 2);
            this.versions = new Uint32Array(room);
            this.made = new Array<unknown>(room);
        }
        if (this.versions[i] !== section.version) {
            this.made[i] = this.read(packet, view, at);
            this.versions[i] = section.version;
        }
        const value = this.made[i];
        return this.copies === 0 ? value : this.copies === 1 ? new Map(value as Map<unknown, unknown>) : new Set(value as Set<unknown>);
    }
}

function plainOf(read: FieldReader): Plain {
    return read === READ_F32 ? Plain.F32 : read === READ_I32 ? Plain.I32 : read === READ_U32 ? Plain.U32
        : read === READ_BOOL ? Plain.Bool : read === READ_F64 ? Plain.F64 : Plain.None;
}
type RecordReader = (packet: FramePacket, view: DataView, at: number) => Record<string, unknown>;

/** @internal The game's values, read and written by the schema. */
export class Values {
    private readonly enums = new Map<string, SchemaEnum>();
    private readonly flags: ReadonlySet<string>;
    private readonly simulated: boolean;
    private readonly freeze: boolean;
    private readonly cloneMaps: boolean;
    private readonly resolveEntity: ((entity: PacketEntity) => unknown) | undefined;
    private readonly recordReaders: (RecordReader | undefined)[];
    private readonly structReaders: (RecordReader | undefined)[];
    private readonly compilingStructs = new Set<number>();

    constructor(
        private readonly types: readonly SchemaType[],
        enums: readonly SchemaEnum[],
        flags: readonly string[],
        options: boolean | ValuesOptions = false,
    ) {
        for (const e of enums) this.enums.set(e.name, e);
        this.flags = new Set(flags);
        if (typeof options === "boolean") {
            this.simulated = options;
            this.freeze = false;
            this.cloneMaps = false;
            this.resolveEntity = undefined;
        } else {
            this.simulated = options.simulated ?? false;
            this.freeze = options.freeze ?? false;
            this.cloneMaps = options.cloneMaps ?? false;
            this.resolveEntity = options.resolveEntity;
        }
        this.recordReaders = new Array(types.length);
        this.structReaders = new Array(types.length);
    }

    /** User enums are top-level. Package types such as Box3D.BodyType keep their names. */
    private typescriptEnum(type: string): boolean {
        return this.simulated && !type.includes(".");
    }

    /** The value of type `type` at `at` of the packet's view: an object of its fields. */
    read(packet: FramePacket, type: number, at: number): Record<string, unknown> {
        let reader = this.recordReaders[type];
        if (reader === undefined) {
            reader = this.compileRecord(type, false, this.cloneMaps);
            if (type >= 0 && type < this.recordReaders.length) this.recordReaders[type] = reader;
        }
        return reader(packet, packet.view!, at);
    }

    /** The names of `type`'s fields that are read on the page: a grid isn't. */
    fieldNames(type: number): string[] {
        return (this.types[type]?.fields ?? []).filter(f => f.kind !== "grid").map(f => f.name);
    }

    /** Type `type`'s field `name`, or null for one it hasn't or that isn't decoded. */
    field(type: number, name: string): FieldAt | null {
        const field = this.types[type]?.fields.find(f => f.name === name);
        if (!field || field.kind === "grid") return null;
        const read = this.compileField(field);
        const copies = !this.cloneMaps || field.kind !== "map" ? 0 : baseType(field.type).startsWith("Set<") ? 2 : 1;
        return new FieldAt(type, field.offset, plainOf(read), read, copies, !this.freeze);
    }

    /** Reads type `type`'s field `name` of the value at `at`, or null for one it hasn't or that isn't decoded. */
    reader(type: number, name: string): FieldReader | null {
        const field = this.types[type]?.fields.find(f => f.name === name);
        if (!field || field.kind === "grid") return null;
        const read = this.compileField(field), offset = field.offset;
        return offset ? (packet, view, at) => read(packet, view, at + offset) : read;
    }

    private structReader(type: number): RecordReader {
        let reader = this.structReaders[type];
        if (reader !== undefined) return reader;
        if (this.compilingStructs.has(type)) {
            return (p, v, at) => this.structReaders[type]!(p, v, at);
        }
        this.compilingStructs.add(type);
        try {
            reader = this.compileRecord(type, this.freeze, false);
            if (type >= 0 && type < this.structReaders.length) this.structReaders[type] = reader;
            return reader;
        } finally {
            this.compilingStructs.delete(type);
        }
    }

    private compileRecord(type: number, freeze: boolean, cloneMaps: boolean): RecordReader {
        const rawFields = this.types[type]?.fields;
        if (!rawFields || rawFields.length === 0) {
            return freeze ? () => EMPTY_FROZEN_OBJECT : () => ({});
        }
        const names: string[] = [];
        const offsets: number[] = [];
        const readers: FieldReader[] = [];
        const mapKinds: (0 | 1 | 2)[] = []; // 0 = normal, 1 = Map, 2 = Set
        let hasClonedMap = false;
        for (const field of rawFields) {
            if (field.kind === "grid") continue; // Not decoded on the page yet
            names.push(field.name);
            offsets.push(field.offset);
            readers.push(this.compileField(field));
            if (cloneMaps && field.kind === "map") {
                const isSet = baseType(field.type).startsWith("Set<");
                mapKinds.push(isSet ? 2 : 1);
                hasClonedMap = true;
            } else {
                mapKinds.push(0);
            }
        }
        const n = names.length;
        if (n === 0) return freeze ? () => EMPTY_FROZEN_OBJECT : () => ({});
        if (!hasClonedMap) {
            if (n === 1) {
                const k0 = names[0]!, o0 = offsets[0]!, r0 = readers[0]!;
                return freeze
                    ? (p, v, at) => {
                        const out: Record<string, unknown> = {};
                        out[k0] = r0(p, v, at + o0);
                        return Object.freeze(out);
                    }
                    : (p, v, at) => {
                        const out: Record<string, unknown> = {};
                        out[k0] = r0(p, v, at + o0);
                        return out;
                    };
            }
            if (n === 2) {
                const k0 = names[0]!, o0 = offsets[0]!, r0 = readers[0]!;
                const k1 = names[1]!, o1 = offsets[1]!, r1 = readers[1]!;
                return freeze
                    ? (p, v, at) => {
                        const out: Record<string, unknown> = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        return Object.freeze(out);
                    }
                    : (p, v, at) => {
                        const out: Record<string, unknown> = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        return out;
                    };
            }
            if (n === 3) {
                const k0 = names[0]!, o0 = offsets[0]!, r0 = readers[0]!;
                const k1 = names[1]!, o1 = offsets[1]!, r1 = readers[1]!;
                const k2 = names[2]!, o2 = offsets[2]!, r2 = readers[2]!;
                return freeze
                    ? (p, v, at) => {
                        const out: Record<string, unknown> = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        out[k2] = r2(p, v, at + o2);
                        return Object.freeze(out);
                    }
                    : (p, v, at) => {
                        const out: Record<string, unknown> = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        out[k2] = r2(p, v, at + o2);
                        return out;
                    };
            }
            if (n === 4) {
                const k0 = names[0]!, o0 = offsets[0]!, r0 = readers[0]!;
                const k1 = names[1]!, o1 = offsets[1]!, r1 = readers[1]!;
                const k2 = names[2]!, o2 = offsets[2]!, r2 = readers[2]!;
                const k3 = names[3]!, o3 = offsets[3]!, r3 = readers[3]!;
                return freeze
                    ? (p, v, at) => {
                        const out: Record<string, unknown> = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        out[k2] = r2(p, v, at + o2);
                        out[k3] = r3(p, v, at + o3);
                        return Object.freeze(out);
                    }
                    : (p, v, at) => {
                        const out: Record<string, unknown> = {};
                        out[k0] = r0(p, v, at + o0);
                        out[k1] = r1(p, v, at + o1);
                        out[k2] = r2(p, v, at + o2);
                        out[k3] = r3(p, v, at + o3);
                        return out;
                    };
            }
            return freeze
                ? (p, v, at) => {
                    const out: Record<string, unknown> = {};
                    for (let i = 0; i < n; i++) out[names[i]!] = readers[i]!(p, v, at + offsets[i]!);
                    return Object.freeze(out);
                }
                : (p, v, at) => {
                    const out: Record<string, unknown> = {};
                    for (let i = 0; i < n; i++) out[names[i]!] = readers[i]!(p, v, at + offsets[i]!);
                    return out;
                };
        }
        return (p, v, at) => {
            const out: Record<string, unknown> = {};
            for (let i = 0; i < n; i++) {
                const val = readers[i]!(p, v, at + offsets[i]!);
                const kind = mapKinds[i]!;
                if (kind === 1) {
                    const src = val as Map<unknown, unknown>;
                    Object.defineProperty(out, names[i]!, { enumerable: true, get: () => new Map(src) });
                } else if (kind === 2) {
                    const src = val as Set<unknown>;
                    Object.defineProperty(out, names[i]!, { enumerable: true, get: () => new Set(src) });
                } else {
                    out[names[i]!] = val;
                }
            }
            return freeze ? Object.freeze(out) : out;
        };
    }

    private compileField(field: SchemaField): FieldReader {
        const freeze = this.freeze;
        switch (field.kind) {
        case "struct":
            return this.structReader(field.ref);
        case "text":
            return READ_TEXT;
        case "list": {
            const stride = field.element;
            if (!stride) return freeze ? () => EMPTY_FROZEN_ARRAY : () => [];
            const ref = field.ref;
            if (ref >= 0) {
                let elemRead: RecordReader | undefined;
                return (packet, view, at) => {
                    const handle = view.getUint32(at, true);
                    if (!handle || packet.strings < 0 || handle > packet.stringsCount) {
                        return freeze ? EMPTY_FROZEN_ARRAY : [];
                    }
                    const entryAt = packet.stringsEntries + (handle - 1) * 8;
                    const length = view.getUint32(entryAt + 4, true);
                    const count = Math.floor(length / stride);
                    if (!count) return freeze ? EMPTY_FROZEN_ARRAY : [];
                    const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                    const read = elemRead ?? (elemRead = this.structReader(ref));
                    const items = new Array<unknown>(count);
                    for (let i = 0, p = dataAt; i < count; i++, p += stride) items[i] = read(packet, view, p);
                    return freeze ? Object.freeze(items) : items;
                };
            }
            const element = this.elementField(inner(field.type), stride);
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
                        if (!count) return freeze ? EMPTY_FROZEN_ARRAY : [];
                        const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                        const items = new Array<unknown>(count);
                        const from = view.byteOffset + dataAt;
                        if (aligned && (from & 3) === 0) {
                            const typed = new (typedCtor as Float32ArrayConstructor)(view.buffer as ArrayBuffer, from, count);
                            for (let i = 0; i < count; i++) items[i] = typed[i];
                        } else {
                            for (let i = 0, p = dataAt; i < count; i++, p += stride) items[i] = get(view, p);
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
                        if (!count) return freeze ? EMPTY_FROZEN_ARRAY : [];
                        const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                        const items = new Array<unknown>(count);
                        const from = view.byteOffset + dataAt;
                        if (aligned && (from & 3) === 0) {
                            const typed = new (typedCtor as Float32ArrayConstructor)(view.buffer as ArrayBuffer, from, count * dim);
                            if (dim === 2) {
                                for (let i = 0, j = 0; i < count; i++, j += 2) items[i] = new Vec2(typed[j]!, typed[j + 1]!);
                            } else {
                                for (let i = 0, j = 0; i < count; i++, j += 3) items[i] = new Vec3(typed[j]!, typed[j + 1]!, typed[j + 2]!);
                            }
                        } else if (dim === 2) {
                            for (let i = 0, p = dataAt; i < count; i++, p += stride) {
                                items[i] = new Vec2(get(view, p) as number, get(view, p + part) as number);
                            }
                        } else {
                            for (let i = 0, p = dataAt; i < count; i++, p += stride) {
                                items[i] = new Vec3(get(view, p) as number, get(view, p + part) as number, get(view, p + 2 * part) as number);
                            }
                        }
                        return freeze ? Object.freeze(items) : items;
                    };
                }
            }
            const elemRead = this.compileField(element);
            return (packet, view, at) => {
                const handle = view.getUint32(at, true);
                if (!handle || packet.strings < 0 || handle > packet.stringsCount) {
                    return freeze ? EMPTY_FROZEN_ARRAY : [];
                }
                const entryAt = packet.stringsEntries + (handle - 1) * 8;
                const length = view.getUint32(entryAt + 4, true);
                const count = Math.floor(length / stride);
                if (!count) return freeze ? EMPTY_FROZEN_ARRAY : [];
                const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                const items = new Array<unknown>(count);
                for (let i = 0, p = dataAt; i < count; i++, p += stride) items[i] = elemRead(packet, view, p);
                return freeze ? Object.freeze(items) : items;
            };
        }
        case "map": {
            const type = baseType(field.type);
            const isSet = type.startsWith("Set<") && type.endsWith(">");
            if (isSet) {
                const keyField = this.typeField(inner(type));
                const keySize = keyField.size;
                if (!keySize) return () => new Set<unknown>();
                let keyRead: FieldReader | undefined;
                return (packet, view, at) => {
                    const out = new Set<unknown>();
                    const handle = view.getUint32(at, true);
                    if (!handle || packet.strings < 0 || handle > packet.stringsCount) return out;
                    const entryAt = packet.stringsEntries + (handle - 1) * 8;
                    const length = view.getUint32(entryAt + 4, true);
                    if (length < 8) return out;
                    const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                    const count = view.getUint32(dataAt, true);
                    if (!count) return out;
                    const readKey = keyRead ?? (keyRead = this.compileField(keyField));
                    const limit = Math.min(count, Math.floor((length - 8) / keySize));
                    for (let i = 0, p = dataAt + 8; i < limit; i++, p += keySize) out.add(readKey(packet, view, p));
                    return out;
                };
            }
            const pair = splitMapTypes(inner(type));
            if (!pair) return () => new Map<unknown, unknown>();
            const keyField = this.typeField(pair[0]);
            const valField = this.typeField(pair[1]);
            const keySize = keyField.size, valSize = valField.size;
            if (!keySize || !valSize) return () => new Map<unknown, unknown>();
            let keyRead: FieldReader | undefined;
            let valRead: FieldReader | undefined;
            return (packet, view, at) => {
                const out = new Map<unknown, unknown>();
                const handle = view.getUint32(at, true);
                if (!handle || packet.strings < 0 || handle > packet.stringsCount) return out;
                const entryAt = packet.stringsEntries + (handle - 1) * 8;
                const length = view.getUint32(entryAt + 4, true);
                if (length < 8) return out;
                const dataAt = packet.stringsData + view.getUint32(entryAt, true);
                const count = view.getUint32(dataAt, true);
                if (!count) return out;
                const readKey = keyRead ?? (keyRead = this.compileField(keyField));
                const readVal = valRead ?? (valRead = this.compileField(valField));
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
                    const e = packet.entityOf(view.getUint32(at, true), view.getUint32(at + 4, true),
                        view.getUint32(at + 8, true), view.getUint32(at + 12, true));
                    return e ? resolve(e) : null;
                };
            }
            return READ_ENTITY_RAW;
        }
        case "enum": {
            const scalar = scalarOf("enum", "enum", field.size)!;
            if (this.flags.has(field.type) || this.typescriptEnum(field.type)) {
                return scalarFieldReader(scalar);
            }
            const e = this.enums.get(field.type);
            if (!e) return scalarFieldReader(scalar);
            const get = scalar.get;
            const byValue = new Map<number, string>();
            for (let i = 0; i < e.values.length; i++) byValue.set(e.values[i]!, e.members[i]!);
            return (_p, view, at) => {
                const n = get(view, at) as number;
                return byValue.get(n) ?? n;
            };
        }
        default: {
            if (field.type === "quaternion" && field.size === 16) return READ_QUAT_F32;
            const dim = Math.max(1, field.dim);
            const scalar = scalarOf(field.kind, field.type, field.size / dim);
            if (!scalar) return () => undefined;
            if (dim === 1) return scalarFieldReader(scalar);
            const get = scalar.get;
            const step = scalar.size;
            if (scalar.isNumber) {
                if (field.type === "quaternion") {
                    return (_p, view, at) => new Quat(
                        get(view, at) as number, get(view, at + step) as number,
                        get(view, at + 2 * step) as number, get(view, at + 3 * step) as number,
                    );
                }
                if (dim === 2) {
                    if (scalar === SCALAR_F32) return READ_VEC2_F32;
                    return (_p, view, at) => new Vec2(get(view, at) as number, get(view, at + step) as number);
                }
                if (dim === 3) {
                    if (scalar === SCALAR_F32) return READ_VEC3_F32;
                    return (_p, view, at) => new Vec3(
                        get(view, at) as number, get(view, at + step) as number, get(view, at + 2 * step) as number,
                    );
                }
            }
            const count = Math.min(dim, 4);
            return (_p, view, at) => {
                const vector: Record<string, unknown> = {};
                for (let i = 0; i < count; i++) vector[VECTOR[i]!] = get(view, at + i * step);
                return Object.freeze(vector);
            };
        }
        }
    }

    /** A list's element of a number, vector, text, reference or container type, as a field of its own. */
    private elementField(type: string, size: number): SchemaField {
        if (/^(List|Map|Set)</.test(type)) return this.typeField(type);
        const dim = /[234]$/.test(type) && !/^u?(short|long)$/.test(type) ? Number(type.slice(-1)) : 1;
        const kind = this.enums.has(type) ? "enum" : type === "string" ? "text"
            : type === "Entity" || type.startsWith("Entity<") ? "entity" : type.replace(/[0-9]+$/, "");
        return { name: "", type, kind, dim, ref: -1, offset: 0, size, element: 0 };
    }

    /** A Purr type name (inside a Map or Set) as a synthetic SchemaField with its C byte size. */
    private typeField(rawType: string): SchemaField {
        const type = baseType(rawType);
        if (type === "string") return { name: "", type, kind: "text", dim: 1, ref: -1, offset: 0, size: 8, element: 0 };
        if (type === "Entity" || type.startsWith("Entity<")) {
            return { name: "", type, kind: "entity", dim: 1, ref: -1, offset: 0, size: 16, element: 0 };
        }
        if (type.startsWith("List<") && type.endsWith(">")) {
            const elem = this.typeField(inner(type));
            return { name: "", type, kind: "list", dim: 1, ref: elem.ref, offset: 0, size: 8, element: elem.size };
        }
        if ((type.startsWith("Map<") || type.startsWith("Set<")) && type.endsWith(">")) {
            return { name: "", type, kind: "map", dim: 1, ref: -1, offset: 0, size: 32, element: 0 };
        }
        const en = this.enums.get(type);
        if (en) return { name: "", type, kind: "enum", dim: 1, ref: -1, offset: 0, size: en.size, element: 0 };
        const structIdx = this.types.findIndex(t => t.name === type);
        if (structIdx >= 0) {
            return { name: "", type, kind: "struct", dim: 1, ref: structIdx, offset: 0, size: this.types[structIdx]!.size, element: 0 };
        }
        if (type === "quaternion") return { name: "", type, kind: "float", dim: 4, ref: -1, offset: 0, size: 16, element: 0 };
        const dim = /[234]$/.test(type) && !/^u?(short|long)$/.test(type) ? Number(type.slice(-1)) : 1;
        const base = type.replace(/[0-9]+$/, "");
        const scalarSize = (base === "bool" || base === "byte" || base === "sbyte") ? 1
            : (base === "short" || base === "ushort") ? 2
            : (base === "long" || base === "ulong" || base === "double") ? 8 : 4;
        const kind = base === "bool" ? "bool" : base === "byte" || base === "sbyte" ? "byte"
            : base === "long" || base === "ulong" ? "long" : base === "double" ? "double"
            : base === "float" ? "float" : "int";
        return { name: "", type, kind, dim, ref: -1, offset: 0, size: scalarSize * dim, element: 0 };
    }

    /**
     * The bytes `values` are sent as for the command `type` (`name` in messages): its value, its declared defaults
     * where `values` leaves a field out, then its text and lists, as purr_embed_command takes them. `written` has
     * the name a message says for a field the game names otherwise than the developer did (a worker's `input`, `input_` there).
     */
    write(type: number, name: string, values: Record<string, unknown>, texts: Readonly<Record<string, string>>,
        written?: Readonly<Record<string, string>>): Uint8Array {
        const schema = this.types[type]!;
        const value = new Uint8Array(schema.size);
        if (schema.defaults) {
            for (let i = 0; i < schema.size; i++) value[i] = parseInt(schema.defaults.slice(i * 2, i * 2 + 2), 16) || 0;
        }
        const tail: Uint8Array[] = [];
        const view = new DataView(value.buffer);
        const known = new Set(schema.fields.map(f => f.name));
        for (const key of Object.keys(values)) {
            if (!known.has(key)) {
                throw new PurrError("PWB0013", `${name} has no value "${key}". It takes ${[...known].join(", ") || "nothing"}.`);
            }
        }
        for (const field of schema.fields) {
            let given = values[field.name];
            if (given === undefined && field.kind === "text" && texts[field.name] !== undefined) given = texts[field.name];
            if (given === undefined) continue; // Its declared default, or zero
            this.writeField(view, field, field.offset, given, `${name}'s ${written?.[field.name] ?? field.name}`, tail);
        }
        // The tail: a count, its {offset, length} entries, then their bytes, each from a multiple of 8
        if (!tail.length) return value;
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
            o.setUint32(at + i * 8, offsets[i]!, true);
            o.setUint32(at + i * 8 + 4, t.length, true);
        });
        at += tail.length * 8;
        tail.forEach((t, i) => out.set(t, at + offsets[i]!));
        return out;
    }

    /**
     * An input's value over `view`, which is its size: each field of `fields` (TypeScript's name to the game's) from
     * `values`, and the rest zero.
     */
    writeInput(type: number, name: string, values: Readonly<Record<string, unknown>>, fields: Readonly<Record<string, string>>, view: DataView): void {
        new Uint8Array(view.buffer, view.byteOffset, view.byteLength).fill(0);
        const schema = this.types[type]!;
        for (const written in fields) {
            const field = schema.fields.find(f => f.name === fields[written]);
            if (!field) {
                throw new PurrError("PWB0007", `${name}.${written} isn't in the running game. Build the game again and reload the page.`);
            }
            this.writeField(view, field, field.offset, values[written], `${name}.${written}`, []);
        }
    }

    private writeField(view: DataView, field: SchemaField, at: number, given: unknown, what: string, tail: Uint8Array[]): void {
        const wrong = (expected: string) => new PurrError("PWB0013", `${what} must be ${expected}, not ${described(given)}`);
        switch (field.kind) {
        case "struct": {
            if (!given || typeof given !== "object") throw wrong(`an object with ${field.type}'s fields`);
            const struct = this.types[field.ref];
            for (const f of struct?.fields ?? []) {
                const v = (given as Record<string, unknown>)[f.name];
                if (v !== undefined) this.writeField(view, f, at + f.offset, v, `${what}.${f.name}`, tail);
            }
            return;
        }
        case "text": {
            if (typeof given !== "string") throw wrong("a string");
            if (given.length) {
                tail.push(encoder.encode(given));
                view.setUint32(at, tail.length, true);
            }
            return;
        }
        case "list": {
            if (!Array.isArray(given)) throw wrong(`an array (${field.type})`);
            if (!given.length) return;
            const bytes = new Uint8Array(given.length * field.element);
            const items = new DataView(bytes.buffer);
            const element: SchemaField = field.ref >= 0
                ? { ...field, kind: "struct", offset: 0, size: field.element }
                : this.elementField(inner(field.type), field.element);
            // Numbers and vectors go as one array; where one of them is wrong, each is written alone to say which
            if (field.ref >= 0 || !plainListInto(bytes, given, element)) {
                given.forEach((item, i) => this.writeField(items, element, i * field.element, item, `${what}[${i}]`, tail));
            }
            tail.push(bytes);
            view.setUint32(at, tail.length, true);
            return;
        }
        case "map": {
            // Its count, 0, its keys side by side (to 8 bytes), then its values; a Set its keys alone (a worker's inputs)
            const type = baseType(field.type);
            const isSet = type.startsWith("Set<");
            if (!(isSet ? given instanceof Set : given instanceof Map)) throw wrong(`a ${isSet ? "Set" : "Map"} (${type})`);
            const entries = given as Map<unknown, unknown> | Set<unknown>;
            if (!entries.size) return;
            const pair = isSet ? null : splitMapTypes(inner(type));
            const keyField = this.typeField(isSet ? inner(type) : pair?.[0] ?? "");
            const valueField = pair ? this.typeField(pair[1]) : null;
            if (!keyField.size || (!isSet && !valueField?.size)) throw new PurrError("PWB0013", `${what} is a ${type}, which the page can't send`);
            const keys = (entries.size * keyField.size + 7) & ~7;
            const bytes = new Uint8Array(8 + keys + (valueField ? entries.size * valueField.size : 0));
            const items = new DataView(bytes.buffer);
            items.setUint32(0, entries.size, true);
            let i = 0;
            for (const [key, value] of entries.entries()) {
                this.writeField(items, keyField, 8 + i * keyField.size, key, `a key of ${what} (${described(key)})`, tail);
                if (valueField) this.writeField(items, valueField, 8 + keys + i * valueField.size, value, `${what}.get(${described(key)})`, tail);
                i++;
            }
            tail.push(bytes);
            view.setUint32(at, tail.length, true);
            return;
        }
        case "entity": {
            if (given === null) return;
            const resolved = entityOfObject(given) ?? given;
            const words = (resolved as Partial<PacketEntity>).words;
            if (!words || (resolved as PacketEntity).local) {
                throw wrong("an entity from sim.entities or sim.get, or null");
            }
            words.forEach((word, i) => view.setUint32(at + i * 4, word, true));
            return;
        }
        case "enum": {
            const scalar = scalarOf("enum", "enum", field.size)!;
            if (this.flags.has(field.type)) {
                if (typeof given !== "number") throw wrong(`a number, because ${field.type} is a flags enum`);
                scalar.set(view, at, given);
                return;
            }
            if (this.typescriptEnum(field.type)) {
                if (typeof given !== "number" || !Number.isInteger(given) || given < -2147483648 || given > 2147483647) {
                    throw wrong(`a 32-bit integer for ${field.type}`);
                }
                scalar.set(view, at, given);
                return;
            }
            const e = this.enums.get(field.type);
            const i = e ? e.members.indexOf(given as string) : -1;
            if (!e || i < 0) throw wrong(`one of ${e ? e.members.map(m => JSON.stringify(m)).join(", ") : field.type}`);
            scalar.set(view, at, e.values[i]!);
            return;
        }
        default: {
            const isQuat = field.type === "quaternion" && field.size === 16;
            const dim = isQuat ? 4 : Math.max(1, field.dim);
            const scalar = isQuat ? scalarOf("float", "float", 4) : scalarOf(field.kind, field.type, field.size / dim);
            if (!scalar) throw new PurrError("PWB0013", `${what} is a ${field.type}, which the page can't send`);
            const one = (v: unknown, place: number, part: string) => {
                const expected = typeof scalar.get(view, place);
                if (typeof v !== expected || (expected === "number" && !Number.isFinite(v))) {
                    throw new PurrError("PWB0013", `${what}${part} must be a ${expected === "bigint" ? "bigint" : expected === "boolean" ? "boolean" : "finite number"}, not ${described(v)}`);
                }
                scalar.set(view, place, v as number);
            };
            if (dim === 1) {
                one(given, at, "");
                return;
            }
            if (!given || typeof given !== "object") {
                throw wrong(`an object with ${VECTOR.slice(0, dim).join(", ")}${dim > 3 ? "" : `, like a THREE.Vector${dim}`}`);
            }
            for (let i = 0; i < dim && i < 4; i++) {
                one((given as Record<string, unknown>)[VECTOR[i]!], at + i * scalar.size, `.${VECTOR[i]}`);
            }
        }
        }
    }
}
