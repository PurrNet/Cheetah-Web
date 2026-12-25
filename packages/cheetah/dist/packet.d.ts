import type { SimulatedHost } from "./authoring.js";
import { SectionKind } from "./embed.g.js";
import { Quat, Vec3 } from "./math.js";
import type { Entity } from "./types.js";
/** One of the match's entities, as the packets show it: the same object for as long as it lives. */
export declare class PacketEntity implements Entity {
    #private;
    readonly local: boolean;
    /** Its identity's words: birth low and high, lineage low and high, as the program says them. */
    readonly words: readonly [number, number, number, number];
    /** Its row in this frame's packet. */
    row: number;
    isOwner: boolean;
    /** Whether it's in the last packet read. */
    alive: boolean;
    /** Its parent this frame, or null for a root. */
    parent: PacketEntity | null;
    /** @internal The bound class, or a bundle's several, it was found to be of (`Simulation.classify`). */
    classes: Function | Function[] | undefined;
    /** @internal Cached default Simulated object for this entity, valid while `pageGen` matches `Simulation.classGen`. */
    pageGen: number;
    /** @internal */
    pageObj: unknown;
    /** @internal A binding's: what it shows the entity with (@purrnet/three's model). */
    shown: unknown;
    get localPosition(): Vec3;
    get localRotation(): Quat;
    get localScale(): Vec3;
    setParent(): never;
    constructor(local: boolean, 
    /** Its identity's words: birth low and high, lineage low and high, as the program says them. */
    words: readonly [number, number, number, number], host?: SimulatedHost);
}
/** Which entities have a type, kept from frame to frame: most frames have the same ones in the same places. */
export interface TypeRows {
    /** The entity rows that have it, in its values' order: the first `count`. */
    rows: Uint32Array<ArrayBuffer>;
    count: number;
    /** Which of its values each entity row has (-1: none). */
    index: Int32Array;
    /** Another number whenever `rows` changed. */
    version: number;
    /** The stamp of the section they were read from. */
    stamp: number;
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
    /** A component's stamp, which says whether it's the bytes of one read before; 0 for none. */
    readonly stamp: number;
    /** @internal Another number than any before unless its values are the ones read before, down to the entities they name. */
    version: number;
    /** @internal Its rows as `rowsOf` keeps them, worked out when first asked. */
    known: TypeRows | null;
    /** @internal Dense per-entry cache (`0..count-1`) of decoded page component records for this frame. */
    cached: (Record<string, unknown> | undefined)[] | null;
}
/** An event the packet holds (EVENTS): heard on this machine since the last packet, in the order it was heard. */
export declare class HeardEvent {
    /** The schema's type. */
    readonly type: number;
    /** Once the server confirmed its tick, and not as predicted. */
    readonly verified: boolean;
    /** Where its record is, a byte offset of the packet's view: the identity of who it was sent to and its value are in it. */
    private at;
    /** The entity it was sent to, once one of the page's methods asked: null for the world. */
    private entity;
    constructor(
    /** The schema's type. */
    type: number, 
    /** Once the server confirmed its tick, and not as predicted. */
    verified: boolean, 
    /** Where its record is, a byte offset of the packet's view: the identity of who it was sent to and its value are in it. */
    at: number);
    /** @internal The packet was written again, and the record of this same event is at `at` now. */
    moved(at: number): void;
    /** Where its value is (a byte offset of the packet's view). */
    get value(): number;
    /** The entity it was sent to, as heardEntity finds it, or null for one sent to the world. */
    target(packet: FramePacket): PacketEntity | null;
}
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
export declare class FramePacket {
    private readonly host?;
    constructor(host?: SimulatedHost | undefined);
    frame: number;
    /** The last `Section.version` given. */
    private versions;
    /** Each component's stamp and version, and the arrangement they were with, as its section was last read. */
    private readonly lastRead;
    view: DataView | null;
    /** What is here is the last build's, until a packet of the one in its place is read (hold). */
    held: boolean;
    header: PacketHeader | null;
    /** This frame's entities, in row order. */
    entities: PacketEntity[];
    /** This frame's sections by their schema type, a component's own and its local fields' apart. */
    readonly sections: Map<number, Section>;
    /** @internal Fast array mirror of `sections` indexed by schema type number. */
    sectionByType: (Section | undefined)[];
    readonly localSections: Map<number, Section>;
    /** Where this frame's STRINGS are (a byte offset of `view`): its entry count, then entries, then bytes; -1 for none. */
    strings: number;
    /** @internal Cached STRINGS section layout for zero-allocation reads (`strings < 0` means none). */
    stringsCount: number;
    /** @internal */
    stringsEntries: number;
    /** @internal */
    stringsData: number;
    /** The events this machine heard since the last packet, in order. */
    readonly heard: HeardEvent[];
    /** Every entity of the last packet by its identity: the match's, and this machine's own, a namespace apart. */
    private readonly match;
    private readonly own;
    /** The stamp of `rows`. */
    private entitiesStamp;
    /** The last packet's entity rows, ROW_WORDS words each. The program's memory itself is written again each frame. */
    private rows;
    /** The entities the last packet had from the first row that differs, while this one's are read. */
    private readonly before;
    /**
     * Another number whenever `entities` isn't what it was: one came or went, moved to another row, or has another
     * owner or parent. A binding that worked something out from them needn't again until this changes.
     */
    arrangement: number;
    /** Each type's rows, by its number: a component's own and its local fields' apart. */
    private readonly typeRows;
    private readonly localTypeRows;
    /** The entities the last parse found gone. */
    gone: PacketEntity[];
    /** The entities the last parse found that no packet before had. */
    readonly fresh: PacketEntity[];
    /**
     * The program this is of is going, and another build takes its place. With the same `layout` what the last frame
     * showed stays here to be read, and its entities stay the same objects; of another, nothing does.
     */
    hold(layout: boolean): void;
    /** What was read of the packets before says nothing of what is read from now on: another program's, or schema's. */
    forget(): void;
    /** Whether a packet is of a match, and not of a machine in none yet. */
    static inMatch(bytes: Uint8Array | null): boolean;
    /** Reads a packet, which stays where it is until the next frame. What's wrong with one that isn't one. */
    parse(bytes: Uint8Array | null): string | null;
    /**
     * Re-reads the same frame's packet after `purr_page_view_again`: entities stay in the same rows, so `fresh`,
     * `gone`, `past` and `frame` stay intact while sections, strings and event offsets refresh from the rewritten
     * buffer. Falls back to a full `parse` if the entity count or game layout changed.
     */
    reread(bytes: Uint8Array | null): string | null;
    private readSections;
    /** The `Section.version` of `type`'s, with `stamp`: the last one's where its bytes are, and the entities they may name. */
    private versionOf;
    /**
     * EVENTS' records, each a 40-byte header and its value; a record that isn't whole ends them. Returns how many. A
     * packet written again holds the same ones, which stay the same objects: a method that hears one may be what asked.
     */
    private readHeard;
    /**
     * The entity rows. A frame with the last one's rows ends at the comparison. In any other, the entities before the
     * first row that differs stay as they are, and the rest are found where the last packet had them, `shift` rows
     * further on: an entity that went moves every row after its own, and the one after it, looked up by its identity,
     * says how far. So a packet costs a look for each place where rows came or went, however many moved.
     */
    private readEntities;
    private linkParents;
    /**
     * @internal Each of `turned`, entities of this frame, is another one than the last packet's at its identity: those there
     * were are gone, and one that no packet had is at the row of each.
     */
    renew(turned: Iterable<PacketEntity>): void;
    /** An entity no packet before had. */
    private meet;
    /** One no longer in the packet: gone, said in `gone` until the next parse. */
    private retire;
    /** The match's entity of this identity, when it's in this frame's packet; null for none (all zeros) or one gone. */
    entityOf(b0: number, b1: number, l0: number, l1: number): PacketEntity | null;
    /** ...this machine's own entity of that identity (a `LocalEntity`). */
    localEntityOf(b0: number, b1: number, l0: number, l1: number): PacketEntity | null;
    /**
     * The match's entity an event of this frame names: in the packet, gone in this frame, or (made and gone between two
     * frames) one the page never saw, gone already. null for none (all zeros).
     */
    heardEntity(b0: number, b1: number, l0: number, l1: number): PacketEntity | null;
    /**
     * The match's entities gone in this frame, once an event names one that isn't in the packet, and those its events
     * named that no packet had: one object each, for this frame.
     */
    private readonly past;
    /** STRINGS' entry `handle` (its place + 1, as a field holds it): where its bytes are and how many; null for none. */
    entry(handle: number): {
        at: number;
        length: number;
    } | null;
    /** @internal The entities that have `type` this frame, by their rows. */
    rowsOf(type: number, local?: boolean): TypeRows;
    /** @internal Dense index (`0..section.count-1`) of `entity` in `section`, or `-1` if absent. */
    entryIndexOf(section: Section, entity: PacketEntity): number;
    /** Where `entity`'s value of `type` is in this frame's packet (a byte offset of `view`), or -1 if it has none. */
    valueOf(type: number, entity: PacketEntity, local?: boolean): number;
    /** The entities that have `type` this frame, in the packet's order. */
    entitiesWith(type: number, into: PacketEntity[]): PacketEntity[];
}
//# sourceMappingURL=packet.d.ts.map