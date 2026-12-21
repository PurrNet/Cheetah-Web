// The frame's view packet (engine/include/purr/embed_game.h says its bytes): the entities, then a section a type,
// read where the program wrote it, in its memory, until the next frame. Its values are blended between ticks already.

import { PurrError } from "./errors.js";
import type { SimulatedHost } from "./authoring.js";
import { Quat, Vec3 } from "./math.js";
import type { Entity } from "./types.js";

const MAGIC = 0x56444954; // "TIDV"
const VERSION = 6;
const HEADER = 48;
const ROW = 32;
const SECTION_HEADER = 24;
const NONE = 0xffffffff;
/** The header's flag (purr/embed_view.h, PURR_VIEW_PACKET_IN_MATCH). */
export const IN_MATCH = 1;
const LOCAL = 4; // An entity row's flag: this machine's own
const MINE = 1; // ...its Owner is this machine's player

export const SectionKind = {
    Component: 1,
    Singleton: 2,
    ComponentLocal: 3,
    SingletonLocal: 4,
    Strings: 5,
    Events: 6,
} as const;
export type SectionKind = (typeof SectionKind)[keyof typeof SectionKind];

/** One of the match's entities, as the packets show it: the same object for as long as it lives. */
export class PacketEntity implements Entity {
    /** Its row in this frame's packet. */
    row = 0;
    isOwner = false;
    alive = true;
    /** The frame it was last in. */
    seen = 0;
    /** When it was born, as the packet says it (0 for unknown): another number at the same identity is another entity. */
    born = 0;
    /** Its parent this frame, or null for a root. */
    parent: PacketEntity | null = null;
    /** @internal Cached default Simulated object for this entity, valid while `pageGen` matches `Simulation.classGen`. */
    pageGen = 0;
    /** @internal */
    pageObj: unknown = undefined;

    readonly #host: SimulatedHost | undefined;
    get localPosition(): Vec3 { return this.#host?.localPlaceOf(this)?.localPosition ?? Vec3.zero; }
    get localRotation(): Quat { return this.#host?.localPlaceOf(this)?.localRotation ?? Quat.identity; }
    get localScale(): Vec3 { return this.#host?.localPlaceOf(this)?.localScale ?? Vec3.one; }
    setParent(): never { throw new PurrError("PWB0015", "setParent only works in simulated code. Send a @command from the page instead."); }

    constructor(
        readonly key: string,
        readonly local: boolean,
        /** Its identity's words: birth low and high, lineage low and high, as the program says them. */
        readonly words: readonly [number, number, number, number],
        host?: SimulatedHost,
    ) { this.#host = host; }
}

/** An entity's key in `byKey`, from its identity's words. */
function keyOf(local: boolean, b0: number, b1: number, l0: number, l1: number): string {
    return `${local ? "l" : "m"}${b0.toString(16)}.${b1.toString(16)}.${l0.toString(16)}.${l1.toString(16)}`;
}

/** A section's place in the packet: its rows (entity row numbers) and values. */
export interface Section {
    readonly kind: SectionKind;
    readonly type: number;
    readonly count: number;
    readonly stride: number;
    /** Where its row numbers are (Component, ComponentLocal): `count` u32s. */
    readonly rows: number;
    /** Where its values are: `count` values `stride` bytes apart. */
    readonly values: number;
    /** Which of its values each entity row has (-1: none), worked out when first asked. */
    indexOfRow: Int32Array | null;
    /** @internal Dense per-entry cache (`0..count-1`) of decoded page component records for this frame. */
    cached: (Record<string, unknown> | undefined)[] | null;
}

/** An event the packet holds (EVENTS): heard on this machine since the last packet, in the order it was heard. */
export interface HeardEvent {
    /** The schema's type. */
    readonly type: number;
    /** Heard as predicted (false: once the server confirmed its tick). */
    readonly predicted: boolean;
    readonly verified: boolean;
    readonly tick: number;
    /** The entity it was sent to: its identity's words (all zero for the world). */
    readonly target: readonly [number, number, number, number];
    /** Where its value is (a byte offset of `view`), and its bytes. */
    readonly value: number;
    readonly size: number;
}

const EVENT_HEADER = 40;

/** What a packet's header says. */
export interface PacketHeader {
    readonly gameHash: bigint;
    readonly inMatch: boolean;
    readonly tick: number;
    readonly alpha: number;
}

/**
 * The frame's packet, read in place. `parse` is called once a frame with where the program put it; the entities keep
 * their objects from frame to frame.
 */
export class FramePacket {
    constructor(private readonly host?: SimulatedHost) {}
    frame = 0;
    view: DataView | null = null;
    /** What is here is the last build's, until a packet of the one in its place is read (hold). */
    held = false;
    header: PacketHeader | null = null;
    /** This frame's entities, in row order. */
    entities: PacketEntity[] = [];
    /** This frame's sections by their schema type, a component's own and its local fields' apart. */
    readonly sections = new Map<number, Section>();
    /** @internal Fast array mirror of `sections` indexed by schema type number. */
    sectionByType: (Section | undefined)[] = [];
    readonly localSections = new Map<number, Section>();
    /** Where this frame's STRINGS are (a byte offset of `view`): its entry count, then entries, then bytes; -1 for none. */
    strings = -1;
    /** @internal Cached STRINGS section layout for zero-allocation reads (`strings < 0` means none). */
    stringsCount = 0;
    /** @internal */
    stringsEntries = 0;
    /** @internal */
    stringsData = 0;
    /** The events this machine heard since the last packet, in order. */
    readonly heard: HeardEvent[] = [];
    /** Every live entity by its identity. */
    private readonly byKey = new Map<string, PacketEntity>();
    /** Live match entities by `birthLow` (`words[0]`) for zero-allocation `entityOf` lookups. */
    private readonly matchByB0 = new Map<number, PacketEntity | PacketEntity[]>();
    /** Identity, flags, parent and birth tick in row order. The WASM buffer itself is overwritten each frame. */
    private ids = new Uint32Array(0);
    /** The entities the last parse found gone. */
    gone: PacketEntity[] = [];
    /** The entities the last parse found that no packet before had. */
    readonly fresh: PacketEntity[] = [];

    /**
     * The program this is of is going, and another build takes its place. With the same `layout` what the last frame
     * showed stays here to be read, and its entities stay the same objects; of another, nothing does.
     */
    hold(layout: boolean): void {
        this.gone.length = 0;
        this.fresh.length = 0;
        this.heard.length = 0;
        this.held = layout && this.view !== null;
        if (this.held) {
            const { buffer, byteOffset, byteLength } = this.view!;
            this.view = new DataView(new Uint8Array(buffer, byteOffset, byteLength).slice().buffer);
            return;
        }
        this.view = null;
        this.sections.clear();
        this.sectionByType.length = 0;
        this.localSections.clear();
        this.strings = -1;
        this.stringsCount = 0;
        this.stringsEntries = 0;
        this.stringsData = 0;
    }

    /** Reads the packet at `at` (`size` bytes) of `buffer`. False, saying why in `problem`, for one that isn't one. */
    parse(buffer: ArrayBufferLike, at: number, size: number): string | null {
        this.frame++;
        this.held = false;
        this.gone.length = 0;
        this.fresh.length = 0;
        this.sections.clear();
        this.sectionByType.length = 0;
        this.localSections.clear();
        this.strings = -1;
        this.stringsCount = 0;
        this.stringsEntries = 0;
        this.stringsData = 0;
        this.heard.length = 0;
        this.unseen.clear();
        if (!at || size < HEADER) {
            this.view = null;
            this.header = null;
            this.entities.length = 0;
            this.retire();
            return null; // No packet yet (before the first frame): nothing to show
        }
        const view = new DataView(buffer, at, size);
        if (view.getUint32(0, true) !== MAGIC || view.getUint32(4, true) !== VERSION) {
            return `game.js and the game program are from different builds (view packet version ${view.getUint32(4, true)}, ` +
                `expected ${VERSION}). Build the game again with the purr this package came with.`;
        }
        this.view = view;
        this.header = {
            gameHash: view.getBigUint64(8, true),
            inMatch: (view.getUint32(20, true) & IN_MATCH) !== 0,
            tick: view.getUint32(24, true),
            alpha: view.getFloat32(32, true),
        };
        const count = view.getUint32(36, true);
        const sectionCount = view.getUint32(40, true);
        this.readEntities(view, count);
        this.readSections(view, HEADER + count * ROW, sectionCount, size);
        return null;
    }

    /**
     * Re-reads the same frame's packet after `purr_page_view_again`: entities stay in the same rows, so `fresh`,
     * `gone`, `unseen` and `frame` stay intact while sections, strings and event offsets refresh from the rewritten
     * buffer. Falls back to a full `parse` if the entity count or game layout changed.
     */
    reread(buffer: ArrayBufferLike, at: number, size: number): string | null {
        if (!at || size < HEADER || !this.view) return this.parse(buffer, at, size);
        const view = new DataView(buffer, at, size);
        if (view.getUint32(0, true) !== MAGIC || view.getUint32(4, true) !== VERSION) {
            return `game.js and the game program are from different builds (view packet version ${view.getUint32(4, true)}, ` +
                `expected ${VERSION}). Build the game again with the purr this package came with.`;
        }
        const count = view.getUint32(36, true);
        const sectionCount = view.getUint32(40, true);
        const gameHash = view.getBigUint64(8, true);
        if (count !== this.entities.length || (this.header && this.header.gameHash !== gameHash)) {
            return this.parse(buffer, at, size);
        }
        this.view = view;
        this.header = {
            gameHash,
            inMatch: (view.getUint32(20, true) & IN_MATCH) !== 0,
            tick: view.getUint32(24, true),
            alpha: view.getFloat32(32, true),
        };
        this.sections.clear();
        this.sectionByType.length = 0;
        this.localSections.clear();
        this.strings = -1;
        this.stringsCount = 0;
        this.stringsEntries = 0;
        this.stringsData = 0;
        this.heard.length = 0;
        this.readSections(view, HEADER + count * ROW, sectionCount, size);
        return null;
    }

    private readSections(view: DataView, start: number, sectionCount: number, size: number): void {
        // The sections, each from an 8-byte boundary
        let place = start;
        for (let s = 0; s < sectionCount && place + SECTION_HEADER <= size; s++) {
            place = (place + 7) & ~7;
            const kind = view.getUint32(place, true) as SectionKind;
            const type = view.getUint32(place + 4, true);
            const n = view.getUint32(place + 8, true);
            const stride = view.getUint32(place + 12, true);
            const bytes = view.getUint32(place + 16, true);
            const body = place + SECTION_HEADER;
            if (kind === SectionKind.Component || kind === SectionKind.ComponentLocal) {
                const values = (body + n * 4 + 7) & ~7;
                const section: Section = { kind, type, count: n, stride, rows: body, values, indexOfRow: null, cached: null };
                if (kind === SectionKind.Component) {
                    this.sections.set(type, section);
                    this.sectionByType[type] = section;
                } else {
                    this.localSections.set(type, section);
                }
            } else if (kind === SectionKind.Singleton || kind === SectionKind.SingletonLocal) {
                const section: Section = { kind, type, count: 1, stride, rows: 0, values: body, indexOfRow: null, cached: null };
                if (kind === SectionKind.Singleton) {
                    this.sections.set(type, section);
                    this.sectionByType[type] = section;
                } else {
                    this.localSections.set(type, section);
                }
            } else if (kind === SectionKind.Strings) {
                this.strings = place; // Its count is the section's
                this.stringsCount = n;
                this.stringsEntries = body;
                this.stringsData = body + n * 8;
            } else if (kind === SectionKind.Events) {
                this.readHeard(view, body, n, bytes);
            }
            place = body + bytes;
        }
    }

    /** EVENTS' records, each a 40-byte header and its value; a record that isn't whole ends them. */
    private readHeard(view: DataView, body: number, count: number, bytes: number): void {
        let at = 0;
        for (let i = 0; i < count && at + EVENT_HEADER <= bytes; i++) {
            const record = view.getUint32(body + at, true);
            if (record < EVENT_HEADER || (record & 7) !== 0 || at + record > bytes) return;
            const p = body + at;
            const flags = view.getUint32(p + 8, true);
            this.heard.push({
                type: view.getUint32(p + 4, true),
                predicted: (flags & 1) !== 0,
                verified: (flags & 2) !== 0,
                tick: view.getUint32(p + 12, true),
                target: [view.getUint32(p + 16, true), view.getUint32(p + 20, true), view.getUint32(p + 24, true),
                         view.getUint32(p + 28, true)],
                value: p + EVENT_HEADER,
                size: record - EVENT_HEADER,
            });
            at += record;
        }
    }

    private readEntities(view: DataView, count: number): void {
        if (this.ids.length < count * 7) {
            const larger = new Uint32Array(Math.max(count * 7, this.ids.length * 2));
            larger.set(this.ids);
            this.ids = larger;
        }
        const ids = this.ids;
        const priorCount = this.entities.length;
        const entities = this.entities;
        entities.length = count;
        const frame = this.frame;
        let changed = count !== priorCount;
        let parents = false;
        for (let row = 0; row < count; row++) {
            const at = HEADER + row * ROW;
            const b0 = view.getUint32(at, true), b1 = view.getUint32(at + 4, true);
            const l0 = view.getUint32(at + 8, true), l1 = view.getUint32(at + 12, true);
            const flags = view.getUint32(at + 16, true);
            const parent = view.getUint32(at + 24, true);
            const born = view.getUint32(at + 28, true);
            if (parent !== NONE) parents = true;
            const w = row * 7;
            // Only this row needs its old identity. A moved entity still resolves through byKey.
            let entity = row < priorCount && ids[w] === b0 && ids[w + 1] === b1 && ids[w + 2] === l0
                && ids[w + 3] === l1 && ((ids[w + 4]! ^ flags) & LOCAL) === 0 ? entities[row] : undefined;
            if (entity && ids[w + 4] === flags && ids[w + 5] === parent && ids[w + 6] === born) {
                entity.seen = frame;
                continue;
            }
            changed = true;
            ids[w] = b0; ids[w + 1] = b1; ids[w + 2] = l0; ids[w + 3] = l1;
            ids[w + 4] = flags; ids[w + 5] = parent; ids[w + 6] = born;
            const local = (flags & LOCAL) !== 0 ? 1 : 0;
            if (!entity) {
                const key = keyOf(local === 1, b0, b1, l0, l1);
                entity = this.byKey.get(key);
                if (!entity) {
                    entity = new PacketEntity(key, local === 1, [b0, b1, l0, l1], this.host);
                    this.byKey.set(key, entity);
                    this.indexMatch(entity);
                    this.fresh.push(entity);
                }
            }
            if (entity.born && born && entity.born !== born) { // Another entity at the identity of one destroyed
                entity.alive = false;
                entity.parent = null;
                this.unindexMatch(entity);
                this.gone.push(entity);
                entity = new PacketEntity(entity.key, local === 1, entity.words, this.host);
                this.byKey.set(entity.key, entity);
                this.indexMatch(entity);
                this.fresh.push(entity);
            }
            entity.born = born || entity.born;
            entity.row = row;
            entity.isOwner = (flags & MINE) !== 0;
            entity.seen = frame;
            if (parent === NONE) entity.parent = null;
            entities[row] = entity;
        }
        // A replaced parent may still have the same row number. Resolve links after all moves.
        if (changed && parents) {
            for (let row = 0; row < count; row++) {
                const parent = ids[row * 7 + 5]!;
                if (parent !== NONE) entities[row]!.parent = parent < count ? entities[parent]! : null;
            }
        }
        if (this.byKey.size > count) this.retire();
    }

    /** Those no longer in the packet: gone, said in `gone` until the next parse. */
    private retire(): void {
        const frame = this.frame;
        const gone = this.gone;
        for (const entity of this.byKey.values()) {
            if (entity.seen !== frame) {
                entity.alive = false;
                entity.parent = null;
                gone.push(entity);
                this.byKey.delete(entity.key);
                this.unindexMatch(entity);
            }
        }
    }

    private indexMatch(entity: PacketEntity): void {
        if (entity.local) return;
        const b0 = entity.words[0];
        const existing = this.matchByB0.get(b0);
        if (existing === undefined) {
            this.matchByB0.set(b0, entity);
        } else if (Array.isArray(existing)) {
            existing.push(entity);
        } else {
            this.matchByB0.set(b0, [existing, entity]);
        }
    }

    private unindexMatch(entity: PacketEntity): void {
        if (entity.local) return;
        const b0 = entity.words[0];
        const existing = this.matchByB0.get(b0);
        if (existing === entity) {
            this.matchByB0.delete(b0);
        } else if (Array.isArray(existing)) {
            const i = existing.indexOf(entity);
            if (i >= 0) {
                if (existing.length === 1) this.matchByB0.delete(b0);
                else if (existing.length === 2) this.matchByB0.set(b0, existing[1 - i]!);
                else existing.splice(i, 1);
            }
        }
    }

    /** The match's entity of this identity, when it's in this frame's packet; null for none (all zeros) or one gone. */
    entityOf(b0: number, b1: number, l0: number, l1: number): PacketEntity | null {
        if (!b0 && !b1 && !l0 && !l1) return null;
        const hit = this.matchByB0.get(b0);
        if (hit === undefined) return null;
        if (!Array.isArray(hit)) {
            const w = hit.words;
            return w[1] === b1 && w[2] === l0 && w[3] === l1 ? hit : null;
        }
        for (let i = 0; i < hit.length; i++) {
            const e = hit[i]!;
            const w = e.words;
            if (w[1] === b1 && w[2] === l0 && w[3] === l1) return e;
        }
        return null;
    }

    /**
     * The match's entity an event of this frame names: in the packet, gone in this frame, or (made and gone between two
     * frames) one the page never saw, gone already. null for none (all zeros).
     */
    heardEntity(b0: number, b1: number, l0: number, l1: number): PacketEntity | null {
        if (!b0 && !b1 && !l0 && !l1) return null;
        const key = keyOf(false, b0, b1, l0, l1);
        let entity = this.byKey.get(key) ?? this.gone.find(e => e.key === key) ?? this.unseen.get(key);
        if (!entity) {
            entity = new PacketEntity(key, false, [b0, b1, l0, l1], this.host);
            entity.alive = false;
            this.unseen.set(key, entity);
        }
        return entity;
    }

    /** The entities this frame's events named that no packet had: one object each, for this frame. */
    private readonly unseen = new Map<string, PacketEntity>();

    /** STRINGS' entry `handle` (its place + 1, as a field holds it): where its bytes are and how many; null for none. */
    entry(handle: number): { at: number; length: number } | null {
        const view = this.view;
        if (!handle || !view || this.strings < 0) return null;
        const count = view.getUint32(this.strings + 8, true);
        if (handle > count) return null;
        const entries = this.strings + SECTION_HEADER;
        const offset = view.getUint32(entries + (handle - 1) * 8, true);
        const length = view.getUint32(entries + (handle - 1) * 8 + 4, true);
        return { at: entries + count * 8 + offset, length };
    }

    /** @internal Dense index (`0..section.count-1`) of `entity` in `section`, or `-1` if absent. */
    entryIndexOf(section: Section, entity: PacketEntity): number {
        let index = section.indexOfRow;
        if (index === null) {
            index = new Int32Array(this.entities.length).fill(-1);
            const view = this.view!;
            for (let i = 0; i < section.count; i++) {
                const row = view.getUint32(section.rows + i * 4, true);
                if (row < index.length) index[row] = i;
            }
            section.indexOfRow = index;
        }
        return index[entity.row] ?? -1;
    }

    /** Where `entity`'s value of `type` is in this frame's packet (a byte offset of `view`), or -1 if it has none. */
    valueOf(type: number, entity: PacketEntity, local = false): number {
        const section = local ? this.localSections.get(type) : this.sectionByType[type];
        if (!section || !this.view || entity.seen !== this.frame) return -1;
        const i = this.entryIndexOf(section, entity);
        return i < 0 ? -1 : section.values + i * section.stride;
    }

    /** The entities that have `type` this frame, in the packet's order. */
    entitiesWith(type: number, into: PacketEntity[]): PacketEntity[] {
        let count = 0;
        const section = this.sections.get(type);
        if (!section || !this.view) {
            into.length = 0;
            return into;
        }
        for (let i = 0; i < section.count; i++) {
            const row = this.view.getUint32(section.rows + i * 4, true);
            const entity = this.entities[row];
            if (entity) into[count++] = entity;
        }
        into.length = count;
        return into;
    }
}
