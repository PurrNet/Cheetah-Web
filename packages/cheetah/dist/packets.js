// Packets one player's page sends others' beside the match (Session.sendPacket, Session.onPacket). A class's name and its
// fields make its type, so two add-ons' never meet, and neither do two versions of one. @purrnet/vite reads both from the
// TypeScript (lower/packets.ts) and hands them to bindPacket. The bytes that come are another player's, so nothing in them
// is believed: a packet is read whole or dropped.
import { boundClasses, entityOfObject } from "./authoring.js";
import { Int3 } from "./chunks.js";
import { described, PurrError } from "./errors.js";
import { Quat, Vec2, Vec3 } from "./math.js";
import { PacketEntity } from "./packet.js";
import { u32, utf8 } from "./page.js";
/**
 * A packet that goes from one player's page to others' outside the match, as soon as it can and with no promise that it
 * arrives: voice, a cursor, a ping on a map. Extend it and add fields. Each needs a type or a value to start with, and a
 * `#` field isn't sent. All of it together is 512 bytes at most.
 *
 *     export class VoiceFrame extends MatchPacket {
 *         sequence: i32 = 0;
 *         data = new Uint8Array();
 *     }
 *
 * Send one with `Session.sendPacket(frame)` and hear it with `Session.onPacket(VoiceFrame, (sender, frame) => { ... })`.
 */
export class MatchPacket {
}
const MOST_TYPES = 32; // PURR_PACKET_TYPES
const SAID_MS = 5000; // As the program says its own (packet_refused): code that sends each frame would fill the console
const DEEPEST = 16;
const NOT_FINITE = "is NaN or infinite";
/** Why a value can't be sent, after its place in the packet. */
class Unsent {
    why;
    at = "";
    constructor(why) {
        this.why = why;
    }
}
class Out {
    bytes = new Uint8Array(1024);
    view = new DataView(this.bytes.buffer);
    size = 0;
    depth = 0;
    start() {
        this.size = this.depth = 0;
    }
    /** What was written, there until the next one is. */
    whole() {
        return this.bytes.subarray(0, this.size);
    }
    /** Room for `size` bytes more: where they begin. */
    room(size) {
        const at = this.size;
        if (at + size > this.bytes.length) {
            const more = new Uint8Array(Math.max(this.bytes.length * 2, at + size));
            more.set(this.whole());
            this.bytes = more;
            this.view = new DataView(more.buffer);
        }
        this.size += size;
        return at;
    }
    byte(value) {
        const at = this.room(1); // (before `bytes`, which it may change)
        this.bytes[at] = value;
    }
    /** A number from 0 to 2^32 - 1 in few bytes: 7 bits in each, the last without its top bit. */
    count(value) {
        for (value >>>= 0; value > 0x7f; value >>>= 7)
            this.byte(value & 0x7f | 0x80);
        this.byte(value);
    }
    word(value) {
        const at = this.room(4);
        this.view.setUint32(at, value, true);
    }
    f32(value) {
        const at = this.room(4);
        this.view.setFloat32(at, finite(value), true);
    }
    f64(value) {
        const at = this.room(8);
        this.view.setFloat64(at, finite(value), true);
    }
    i64(value) {
        const at = this.room(8);
        this.view.setBigInt64(at, value, true);
    }
    raw(bytes) {
        const at = this.room(bytes.length);
        this.bytes.set(bytes, at);
    }
    text(value) {
        const bytes = new TextEncoder().encode(value);
        this.count(bytes.length);
        this.raw(bytes);
    }
    /** Another level into a list or an object: one that holds itself has no end. */
    deeper(write) {
        if (++this.depth > DEEPEST)
            throw new Unsent(`is nested more than ${DEEPEST} levels deep`);
        write();
        this.depth--;
    }
}
function finite(value) {
    if (typeof value !== "number")
        throw unlike("a number", value);
    if (!Number.isFinite(value))
        throw new Unsent(NOT_FINITE);
    return value;
}
const unlike = (takes, given) => new Unsent(`takes ${takes}, not ${described(given)}`);
/** Reads what came. Past its end, or at a value no page writes, the packet isn't `whole`, and every read gives a zero. */
class In {
    bytes;
    entityAt;
    view;
    at = 0;
    broken = false;
    depth = 0;
    constructor(bytes, entityAt) {
        this.bytes = bytes;
        this.entityAt = entityAt;
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    }
    /** All of it was read, and nothing in it was wrong. */
    whole() {
        return !this.broken && this.at === this.bytes.length;
    }
    wrong() {
        this.broken = true;
    }
    /** Whether so many bytes are left, and where they begin. */
    take(size) {
        const { at } = this;
        if (this.broken || size > this.bytes.length - at) {
            this.broken = true;
            return -1;
        }
        this.at += size;
        return at;
    }
    byte() {
        const at = this.take(1);
        return at < 0 ? 0 : this.bytes[at];
    }
    count() {
        let value = 0;
        for (let shift = 0; shift < 35; shift += 7) {
            const byte = this.byte();
            value += (byte & 0x7f) * 2 ** shift;
            if (byte < 0x80) {
                if (value > 0xffffffff)
                    break;
                return value;
            }
        }
        this.broken = true;
        return 0;
    }
    /** How many there are of what takes a byte each at least: no list is made longer than what came could fill. */
    many() {
        const count = this.count();
        if (count > this.bytes.length - this.at)
            this.broken = true;
        return this.broken ? 0 : count;
    }
    word() {
        const at = this.take(4);
        return at < 0 ? 0 : this.view.getUint32(at, true);
    }
    f32() {
        const at = this.take(4);
        return at < 0 ? 0 : this.finite(this.view.getFloat32(at, true));
    }
    f64() {
        const at = this.take(8);
        return at < 0 ? 0 : this.finite(this.view.getFloat64(at, true));
    }
    finite(value) {
        if (Number.isFinite(value))
            return value;
        this.broken = true;
        return 0;
    }
    i64() {
        const at = this.take(8);
        return at < 0 ? 0n : this.view.getBigInt64(at, true);
    }
    /** A copy of its own, which the page may keep or give away. */
    raw(size) {
        const at = this.take(size);
        return at < 0 ? new Uint8Array() : new Uint8Array(this.bytes.subarray(at, at + size));
    }
    text() {
        const bytes = this.raw(this.count());
        try {
            return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
        }
        catch {
            this.broken = true;
            return "";
        }
    }
    deeper(read, none) {
        if (++this.depth > DEEPEST)
            this.broken = true;
        const value = this.broken ? none : read();
        this.depth--;
        return value;
    }
}
const codec = (write, read) => ({ write: write, read });
/** Writes a value that is at `place` in another, for why it wasn't sent to say. */
function writeAt(it, out, value, place) {
    try {
        it.write(out, value);
    }
    catch (error) {
        if (error instanceof Unsent)
            error.at = place + error.at;
        throw error;
    }
}
function whole(value, takes = "a whole number from -2147483648 to 2147483647") {
    if (typeof value !== "number" || (value | 0) !== value)
        throw typeof value === "number" ? new Unsent(`is ${value}, and it takes ${takes}`) : unlike(takes, value);
    return value;
}
/** Few bytes for a number near 0, below it as well. */
const I32 = codec((out, value) => out.count(whole(value) << 1 ^ value >> 31), from => {
    const value = from.count();
    return value >>> 1 ^ -(value & 1);
});
const TEXT = codec((out, value) => {
    if (typeof value !== "string")
        throw unlike("a string", value);
    out.text(value);
}, from => from.text());
const F32 = codec((out, value) => {
    // (one past what a float holds would come as infinite)
    if (typeof value === "number" && Number.isFinite(value) && !Number.isFinite(Math.fround(value)))
        throw new Unsent(`is ${value}, which is too large for an f32`);
    out.f32(value);
}, from => from.f32());
const vector = (name, lanes, read) => ({ write(out, value) {
        if (!value || typeof value !== "object")
            throw unlike(name, value);
        for (const lane of lanes)
            writeAt(name === "an Int3" ? I32 : F32, out, value[lane], `.${lane}`);
    }, read });
const VEC2 = vector("a Vec2", "xy", from => new Vec2(from.f32(), from.f32()));
const VEC3 = vector("a Vec3", "xyz", from => new Vec3(from.f32(), from.f32(), from.f32()));
const QUAT = vector("a Quat", "xyzw", from => new Quat(from.f32(), from.f32(), from.f32(), from.f32()));
const INT3 = vector("an Int3", "xyz", from => new Int3(I32.read(from), I32.read(from), I32.read(from)));
function numbers(type) {
    const each = type.BYTES_PER_ELEMENT, floats = type.name.startsWith("Float");
    return codec((out, value) => {
        if (!(value instanceof type))
            throw unlike(`a ${type.name}`, value);
        if (floats && !value.every(Number.isFinite))
            throw new Unsent("has a number that is NaN or infinite");
        out.count(value.length);
        out.raw(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
    }, from => {
        const array = new type(from.raw(from.count() * each).buffer);
        if (floats && !array.every(Number.isFinite))
            from.wrong();
        return array;
    });
}
const BYTES = codec((out, value) => {
    if (!(value instanceof ArrayBuffer))
        throw unlike("an ArrayBuffer", value);
    out.count(value.byteLength);
    out.raw(new Uint8Array(value));
}, from => from.raw(from.count()).buffer);
/** One of the match's, null for none and for one that isn't on this machine: gone, or hidden from it. */
function entity(type) {
    return codec((out, value) => {
        const given = value == null ? null : entityOfObject(value) ?? value;
        if (given !== null && !(given instanceof PacketEntity))
            throw unlike(`${type ? `${/^[AEIOU]/.test(type) ? "an" : "a"} ${type}` : "an entity"} of the match`, value);
        if (given?.local)
            throw new Unsent("is an entity only this machine has, which no other could find");
        out.byte(given ? 1 : 0);
        if (given)
            for (const word of given.words)
                out.word(word);
    }, from => {
        const has = from.byte();
        if (has > 1)
            from.wrong();
        if (has !== 1)
            return null;
        return from.entityAt(from.word(), from.word(), from.word(), from.word(), boundClasses.find(c => c.info.name === type)?.type) ?? null;
    });
}
const PLAYER = codec((out, value) => {
    if (!Number.isInteger(value) || value < 0 || value > 0xffffffff)
        throw unlike("a player's number", value);
    out.count(value);
}, from => from.count());
const PLAIN = {
    bool: codec((out, value) => {
        if (typeof value !== "boolean")
            throw unlike("true or false", value);
        out.byte(value ? 1 : 0);
    }, from => {
        const byte = from.byte();
        if (byte > 1)
            from.wrong();
        return byte === 1;
    }),
    i32: I32,
    f32: F32,
    f64: codec((out, value) => out.f64(value), from => from.f64()),
    i64: codec((out, value) => {
        if (typeof value !== "bigint")
            throw unlike("a bigint", value);
        if (BigInt.asIntN(64, value) !== value)
            throw new Unsent(`is ${value}, and it takes a bigint of 64 bits`);
        out.i64(value);
    }, from => from.i64()),
    text: TEXT,
    player: PLAYER,
    entity: entity(),
    vec2: VEC2,
    vec3: VEC3,
    quat: QUAT,
    int3: INT3,
    ArrayBuffer: BYTES,
    Date: codec((out, value) => {
        if (!(value instanceof Date))
            throw unlike("a Date", value);
        out.f64(value.getTime());
    }, from => new Date(from.f64())),
    ...Object.fromEntries([Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, BigUint64Array, BigInt64Array,
        Float32Array, Float64Array, Uint8ClampedArray].map(type => [type.name, numbers(type)])),
};
function many(out, items, count, write) {
    out.count(count);
    out.deeper(() => {
        let i = 0;
        for (const item of items)
            write(item, i++);
    });
}
/** Each of so many, for as long as they're there. */
function each(from, read) {
    from.deeper(() => {
        for (let left = from.many(); left > 0; left--)
            read();
    }, undefined);
}
const list = (item) => codec((out, value) => {
    if (!Array.isArray(value))
        throw unlike("an array", value);
    many(out, value, value.length, (one, i) => writeAt(item, out, one, `[${i}]`));
}, from => {
    const made = [];
    each(from, () => made.push(item.read(from)));
    return made;
});
const set = (item) => codec((out, value) => {
    if (!(value instanceof Set))
        throw unlike("a Set", value);
    many(out, value, value.size, (one, i) => writeAt(item, out, one, `[${i}]`));
}, from => {
    const made = new Set();
    each(from, () => made.add(item.read(from)));
    return made;
});
const map = (key, item) => codec((out, value) => {
    if (!(value instanceof Map))
        throw unlike("a Map", value);
    many(out, value, value.size, (one, i) => {
        const [k, v] = one;
        writeAt(key, out, k, `[${i}]'s key`);
        writeAt(item, out, v, `[${i}]'s value`);
    });
}, from => {
    const made = new Map();
    each(from, () => {
        const k = key.read(from); // Its key comes first
        made.set(k, item.read(from));
    });
    return made;
});
const record = (item) => codec((out, value) => {
    if (!value || typeof value !== "object")
        throw unlike("an object", value);
    const entries = Object.entries(value);
    many(out, entries, entries.length, one => {
        const [k, v] = one;
        out.text(k);
        writeAt(item, out, v, `.${k}`);
    });
}, from => {
    const made = [];
    each(from, () => {
        const k = from.text();
        made.push([k, item.read(from)]);
    });
    return Object.fromEntries(made); // (which makes a name like __proto__ a field as any other)
});
const tuple = (items) => codec((out, value) => {
    if (!Array.isArray(value) || value.length !== items.length)
        throw unlike(`an array of ${items.length}`, value);
    items.forEach((item, i) => writeAt(item, out, value[i], `[${i}]`));
}, from => items.map(item => item.read(from)));
const orNone = (none, item) => codec((out, value) => {
    // (an optional field holds null where the page has it so)
    const has = none === undefined ? value !== undefined : value !== null;
    out.byte(has ? 1 : 0);
    if (has)
        item.write(out, value);
}, from => {
    const has = from.byte();
    if (has > 1)
        from.wrong();
    return has === 1 ? item.read(from) : none;
});
const oneOf = (names) => codec((out, value) => {
    const i = names.indexOf(value);
    if (i < 0)
        throw unlike(`one of ${names.map(name => JSON.stringify(name)).join(", ")}`, value);
    out.count(i);
}, from => {
    const name = names[from.count()];
    if (name === undefined)
        from.wrong();
    return name ?? names[0];
});
/** An object's fields, in the order of their names. `type`: its class, for one that isn't a plain object. */
class Fields {
    type;
    names = [];
    codecs = [];
    constructor(type) {
        this.type = type;
    }
    write(out, value) {
        const type = this.type();
        if (!value || typeof value !== "object")
            throw unlike(type ? `${/^[AEIOU]/.test(type.name) ? "an" : "a"} ${type.name}` : "an object", value);
        // One of a class under it: the machine that hears it makes the class the packet names, without what this one adds
        if (type && value instanceof type && value.constructor !== type)
            throw new Unsent(`is ${described(value)}, and only a ${type.name} itself can be sent there`);
        out.deeper(() => this.names.forEach((name, i) => writeAt(this.codecs[i], out, value[name], `.${name}`)));
    }
    read(from) {
        const type = this.type();
        // By its constructor, which gives what isn't sent its start; one that needs values has none here
        return this.into(from, !type ? {} : type.length === 0 ? new type() : Object.create(type.prototype));
    }
    into(from, made) {
        return from.deeper(() => {
            this.names.forEach((name, i) => {
                const value = this.codecs[i].read(from);
                if (value !== undefined || name in made)
                    made[name] = value; // One left out stays so
            });
            return made;
        }, made);
    }
}
// What says its own kind, a byte before it: a field whose type isn't one, or isn't known (a compiled package's)
const ANY = codec((out, value) => {
    const kind = kindOf(value);
    if (kind < 0) {
        throw new Unsent(`is ${described(value)}, whose class a packet can't say here. Send its values, in a field of that class's type or as a plain object`);
    }
    out.byte(kind);
    KINDS[kind][1]?.write(out, value);
}, from => {
    const kind = KINDS[from.byte()];
    if (!kind)
        from.wrong();
    return kind?.[1] ? kind[1].read(from) : kind?.[2];
});
/** The kinds of ANY, by their bytes: whether a value is one, and its codec, or the value it is. */
const KINDS = [
    [value => value === null, null, null],
    [value => value === undefined, null, undefined],
    [value => value === false, null, false],
    [value => value === true, null, true],
    [value => typeof value === "number" && (value | 0) === value && !Object.is(value, -0), I32],
    [value => typeof value === "number" && Math.fround(value) === value, F32],
    [value => typeof value === "number", PLAIN["f64"]],
    [value => typeof value === "string", TEXT],
    [value => typeof value === "bigint", PLAIN["i64"]],
    [value => Array.isArray(value), list(ANY)],
    [value => value instanceof Uint8Array, PLAIN["Uint8Array"]],
    [value => value instanceof PacketEntity || entityOfObject(value) !== undefined, PLAIN["entity"]],
    [value => value instanceof Vec2, VEC2],
    [value => value instanceof Vec3, VEC3],
    [value => value instanceof Quat, QUAT],
    [value => value instanceof Int3, INT3],
    [value => value instanceof Map, map(ANY, ANY)],
    [value => value instanceof Set, set(ANY)],
    ...[Float32Array, Int16Array, Uint16Array, Int8Array, Uint32Array, Int32Array, Float64Array, BigInt64Array, BigUint64Array, Uint8ClampedArray, ArrayBuffer, Date]
        .map(type => [(value) => value instanceof type, PLAIN[type.name]]),
    [value => typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value)), record(ANY)],
];
function kindOf(value) {
    return KINDS.findIndex(([is]) => is(value));
}
/** What writes and reads a shape. `classes`: those its fields hold, by their numbers. `open`: the objects it is in. */
function codecOf(shape, classes, open) {
    if (typeof shape === "string")
        return shape === "any" ? ANY : PLAIN[shape];
    if (!Array.isArray(shape))
        return fieldsOf(shape, () => null, classes, open);
    const [word, ...of] = shape;
    const item = (i) => codecOf(of[i], classes, open);
    switch (word) {
        case "list": return list(item(0));
        case "set": return set(item(0));
        case "map": return map(item(0), item(1));
        case "record": return record(item(0));
        case "tuple": return tuple(of.map((_, i) => item(i)));
        case "maybe": return orNone(null, item(0));
        case "optional": return orNone(undefined, item(0));
        case "one": return oneOf(of);
        case "entity": return entity(of[0]);
        case "again": return open[of[0]];
        default: return fieldsOf(of[1], () => classes()[of[0]], classes, open); // "class"
    }
}
function fieldsOf(shape, type, classes, open) {
    const made = new Fields(type);
    made.names = Object.keys(shape).sort();
    open.push(made);
    made.codecs = made.names.map(name => codecOf(shape[name], classes, open));
    open.pop();
    return made;
}
/** One class of packet. */
class Kind {
    name;
    shape;
    hearers = new Set();
    fields;
    /** The program that gave it `type`, its number there: 0 for one it refused. */
    numberedBy = null;
    type = 0;
    said = new Map();
    constructor(type, name, shape, classes) {
        this.name = name;
        this.shape = shape;
        this.fields = fieldsOf(shape, () => type, classes, []);
    }
    numberIn(host) {
        if (this.numberedBy !== host) {
            this.numberedBy = host;
            this.type = host.packetType(this.name, JSON.stringify(this.shape));
            if (!this.type)
                console.error(`Purr: ${this.name} can't be sent or heard: ${utf8(host.refused())}`);
        }
        return this.type;
    }
    /** Says why one wasn't sent, each reason once in a while. */
    refused(reason, why) {
        const now = performance.now();
        if (now - (this.said.get(reason) ?? -SAID_MS) >= SAID_MS) {
            this.said.set(reason, now);
            console.warn(`Purr: Session.sendPacket: ${why}`);
        }
        return false;
    }
}
const kinds = new WeakMap();
const heard = new Set();
/** What `heard` was last told of, and the kinds by their numbers there. */
let toldTo = null;
/** The one that hears some now, as it was told to. */
let hearsOf = null;
const byNumber = new Map();
const out = new Out();
/** @internal What the build says of a class of packet: its name to other machines, and its fields. `classes`: those they hold. */
export function bindPacket(type, name, shape, classes = () => []) {
    kinds.set(type, new Kind(type, name, shape, classes));
}
function kindFor(member, type, given = type) {
    const kind = typeof type === "function" ? kinds.get(type) : undefined;
    if (kind)
        return kind;
    if (typeof type !== "function" || !(type.prototype instanceof MatchPacket)) {
        throw new PurrError("PWB0010", `Session.${member} needs ${member === "onPacket" ? "a class that extends MatchPacket, like Session.onPacket(VoiceFrame, (sender, frame) => { ... })"
            : "an object of a class that extends MatchPacket, like Session.sendPacket(new VoiceFrame())"}, not ${described(given)}`);
    }
    throw new PurrError("PWB0016", `Session.${member}: the build read no fields for ${type.name}. @purrnet/vite does for each class of the page's that extends ` +
        "MatchPacket, or another class that does: it can't be abstract or have type parameters. In an installed package it extends MatchPacket itself, " +
        "imported from @purrnet/cheetah. Restart the dev server if the class is new.");
}
/** @internal Session's `onPacket`. A page may hear before its game loads. */
export function hearPacket(type, listener) {
    const kind = kindFor("onPacket", type);
    if (typeof listener !== "function") {
        throw new PurrError("PWB0010", `Session.onPacket needs a function that takes who sent the packet and the packet, not ${described(listener)}`);
    }
    // One listener given twice hears twice, and each stops by itself
    const hearer = (sender, packet) => listener(sender, packet);
    if (!kind.hearers.size && heard.size === MOST_TYPES) {
        throw new PurrError("PWB0010", `Session.onPacket: a page hears ${MOST_TYPES} classes of packet at most. Stop hearing one first, or make several ` +
            "one class with a field that says which it is.");
    }
    kind.hearers.add(hearer);
    if (!heard.has(kind)) {
        heard.add(kind);
        toldTo = null;
    }
    return () => {
        if (!kind.hearers.delete(hearer) || kind.hearers.size)
            return;
        heard.delete(kind);
        toldTo = null;
    };
}
/** @internal Session's `sendPacket`. `host`: the running program, null for none. `to`: what the page gave after the packet. */
export function sendPacket(host, packet, to) {
    const kind = kindFor("sendPacket", packet?.constructor, packet);
    let players = null;
    if (to.length) {
        const [given] = to;
        // Nothing given by mistake is everyone: a team with nobody in it, or a player that isn't known yet
        if (given == null || typeof given !== "number" && typeof given[Symbol.iterator] !== "function" || typeof given === "string") {
            return kind.refused("players", `${kind.name} was sent to ${described(given)}, which is no player. Give one of Session.players, a list of them, or nothing for everyone else.`);
        }
        const list = typeof given === "number" ? [given] : [...given];
        const wrong = list.find(player => !Number.isInteger(player) || player < 1 || player > 0xffffffff);
        if (wrong !== undefined || list.includes(undefined)) {
            return kind.refused("players", `${described(wrong)} is no player, so ${kind.name} wasn't sent. Give players from Session.players.`);
        }
        const bytes = new DataView(new ArrayBuffer(list.length * 4));
        list.forEach((player, i) => bytes.setUint32(i * 4, player, true));
        players = new Uint8Array(bytes.buffer);
    }
    if (!host?.ready())
        return kind.refused("no match", `this page is in no match, so ${kind.name} wasn't sent. Send it after Session.onConnected.`);
    const type = kind.numberIn(host);
    if (!type)
        return false;
    out.start();
    try {
        kind.fields.write(out, packet);
    }
    catch (error) {
        if (!(error instanceof Unsent))
            throw error;
        return kind.refused("value", `${kind.name}${error.at} ${error.why}, so it wasn't sent.`);
    }
    return host.sendPacket(type, players, out.whole()) !== 0; // Why not is said by the program
}
/**
 * @internal Once a frame, after what became of the session was told: hands each packet that came to who hears it. A
 * listener may stop hearing, send, or close the simulation.
 */
export function hearPackets(host, entityAt) {
    if (toldTo !== host) {
        toldTo = host;
        byNumber.clear();
        for (const kind of heard) {
            const type = kind.numberIn(host), same = byNumber.get(type);
            if (same)
                same.push(kind); // One class twice on the page, as a module loaded again has it: both hear
            else if (type)
                byNumber.set(type, [kind]);
        }
        // (a program hears none until it's told to, and most pages never tell it)
        if ((byNumber.size || hearsOf === host) && !host.hearPackets(new Uint8Array(new Uint32Array(byNumber.keys()).buffer))) {
            console.error(`Purr: this page hears no packets: ${utf8(host.refused())}`);
        }
        hearsOf = byNumber.size ? host : null;
    }
    if (!byNumber.size)
        return;
    for (let next = host.packetNext(); next; next = host.packetNext()) {
        const came = next.slice(); // The program's memory may move, and be its next packet's, as a listener sends
        const sender = u32(came, 0);
        for (const kind of byNumber.get(u32(came, 4)) ?? []) {
            for (const hearer of [...kind.hearers]) {
                const from = new In(came.subarray(8), entityAt); // One of its own for each: what one changes the next doesn't see
                try {
                    const packet = kind.fields.read(from);
                    if (from.whole() && kind.hearers.has(hearer))
                        hearer(sender, packet); // Only a changed page sends one that isn't whole
                }
                catch (error) {
                    failed(error);
                }
            }
        }
        if (toldTo !== host)
            return; // What the page hears changed: the rest waits for the next frame, which says so
    }
}
/** A listener's mistake is its own: the page's error handlers have it, and the others hear on. */
function failed(error) {
    if (typeof reportError === "function")
        reportError(error);
    else
        console.error(error);
}
//# sourceMappingURL=packets.js.map