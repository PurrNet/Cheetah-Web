import type { SimulatedHost } from "./authoring.js";
import { Quat, Vec3 } from "./math.js";
import type { Entity } from "./types.js";
/** The header's flag (purr/embed_view.h, PURR_VIEW_PACKET_IN_MATCH). */
export declare const IN_MATCH = 1;
export declare const SectionKind: {
    readonly Component: 1;
    readonly Singleton: 2;
    readonly ComponentLocal: 3;
    readonly SingletonLocal: 4;
    readonly Strings: 5;
    readonly Events: 6;
};
export type SectionKind = (typeof SectionKind)[keyof typeof SectionKind];
/** One of the match's entities, as the packets show it: the same object for as long as it lives. */
export declare class PacketEntity implements Entity {
    #private;
    readonly key: string;
    readonly local: boolean;
    /** Its identity's words: birth low and high, lineage low and high, as the program says them. */
    readonly words: readonly [number, number, number, number];
    /** Its row in this frame's packet. */
    row: number;
    isOwner: boolean;
    alive: boolean;
    /** The frame it was last in. */
    seen: number;
    /** When it was born, as the packet says it (0 for unknown): another number at the same identity is another entity. */
    born: number;
    /** Its parent this frame, or null for a root. */
    parent: PacketEntity | null;
    /** @internal Cached default Simulated object for this entity, valid while `pageGen` matches `Simulation.classGen`. */
    pageGen: number;
    /** @internal */
    pageObj: unknown;
    get localPosition(): Vec3;
    get localRotation(): Quat;
    get localScale(): Vec3;
    setParent(): never;
    constructor(key: string, local: boolean, 
    /** Its identity's words: birth low and high, lineage low and high, as the program says them. */
    words: readonly [number, number, number, number], host?: SimulatedHost);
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
    /** Every live entity by its identity. */
    private readonly byKey;
    /** Live match entities by `birthLow` (`words[0]`) for zero-allocation `entityOf` lookups. */
    private readonly matchByB0;
    /** The last frame's identities in row order (5 words a row), so a row that's the same entity needs no lookup. */
    private ids;
    /** The entities the last parse found gone. */
    gone: PacketEntity[];
    /** The entities the last parse found that no packet before had. */
    readonly fresh: PacketEntity[];
    /**
     * The program this is of is going, and another build takes its place. With the same `layout` what the last frame
     * showed stays here to be read, and its entities stay the same objects; of another, nothing does.
     */
    hold(layout: boolean): void;
    /** Reads the packet at `at` (`size` bytes) of `buffer`. False, saying why in `problem`, for one that isn't one. */
    parse(buffer: ArrayBufferLike, at: number, size: number): string | null;
    /**
     * Re-reads the same frame's packet after `purr_page_view_again`: entities stay in the same rows, so `fresh`,
     * `gone`, `unseen` and `frame` stay intact while sections, strings and event offsets refresh from the rewritten
     * buffer. Falls back to a full `parse` if the entity count or game layout changed.
     */
    reread(buffer: ArrayBufferLike, at: number, size: number): string | null;
    private readSections;
    /** EVENTS' records, each a 40-byte header and its value; a record that isn't whole ends them. */
    private readHeard;
    private readEntities;
    /** Those no longer in the packet: gone, said in `gone` until the next parse. */
    private retire;
    private indexMatch;
    private unindexMatch;
    /** The match's entity of this identity, when it's in this frame's packet; null for none (all zeros) or one gone. */
    entityOf(b0: number, b1: number, l0: number, l1: number): PacketEntity | null;
    /**
     * The match's entity an event of this frame names: in the packet, gone in this frame, or (made and gone between two
     * frames) one the page never saw, gone already. null for none (all zeros).
     */
    heardEntity(b0: number, b1: number, l0: number, l1: number): PacketEntity | null;
    /** The entities this frame's events named that no packet had: one object each, for this frame. */
    private readonly unseen;
    /** STRINGS' entry `handle` (its place + 1, as a field holds it): where its bytes are and how many; null for none. */
    entry(handle: number): {
        at: number;
        length: number;
    } | null;
    /** @internal Dense index (`0..section.count-1`) of `entity` in `section`, or `-1` if absent. */
    entryIndexOf(section: Section, entity: PacketEntity): number;
    /** Where `entity`'s value of `type` is in this frame's packet (a byte offset of `view`), or -1 if it has none. */
    valueOf(type: number, entity: PacketEntity, local?: boolean): number;
    /** The entities that have `type` this frame, in the packet's order. */
    entitiesWith(type: number, into: PacketEntity[]): PacketEntity[];
}
//# sourceMappingURL=packet.d.ts.map