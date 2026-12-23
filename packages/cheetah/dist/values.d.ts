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
/** @internal Only numeric storage, never a string, collection handle or entity masquerading as an integer. */
export declare function numericField(type: SchemaType, name: string): {
    offset: number;
    width: number;
    scalar: Scalar;
};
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
declare const enum Plain {
    None = 0,
    F32 = 1,
    I32 = 2,
    U32 = 3,
    Bool = 4,
    F64 = 5
}
/** @internal One field of a type, found once and read many times: a simulated class's field on the page. */
export declare class FieldAt {
    readonly type: number;
    private readonly offset;
    private readonly plain;
    private readonly read;
    /** A Map (1) or a Set (2): the page gets a copy each time, which it may change. */
    private readonly copies;
    /** Made again at each read, where the page may change what it's given (`sim.get`). */
    private readonly fresh;
    /** What the field was read as where it isn't plain, by its value's place among its type's: the same object while the section's bytes are the same. */
    private made;
    /** The section's `version` each of `made` is of. */
    private versions;
    constructor(type: number, offset: number, plain: Plain, read: FieldReader, 
    /** A Map (1) or a Set (2): the page gets a copy each time, which it may change. */
    copies: 0 | 1 | 2, 
    /** Made again at each read, where the page may change what it's given (`sim.get`). */
    fresh: boolean);
    /** The field of value `i` of `section`, the packet's section of its type. */
    of(packet: FramePacket, section: Section, i: number): unknown;
}
/** @internal The game's values, read and written by the schema. */
export declare class Values {
    private readonly types;
    private readonly enums;
    private readonly flags;
    private readonly simulated;
    private readonly freeze;
    private readonly cloneMaps;
    private readonly resolveEntity;
    private readonly recordReaders;
    private readonly structReaders;
    private readonly compilingStructs;
    constructor(types: readonly SchemaType[], enums: readonly SchemaEnum[], flags: readonly string[], options?: boolean | ValuesOptions);
    /** User enums are top-level. Package types such as Box3D.BodyType keep their names. */
    private typescriptEnum;
    /** The value of type `type` at `at` of the packet's view: an object of its fields. */
    read(packet: FramePacket, type: number, at: number): Record<string, unknown>;
    /** The names of `type`'s fields that are read on the page: a grid isn't. */
    fieldNames(type: number): string[];
    /** Type `type`'s field `name`, or null for one it hasn't or that isn't decoded. */
    field(type: number, name: string): FieldAt | null;
    /** Reads type `type`'s field `name` of the value at `at`, or null for one it hasn't or that isn't decoded. */
    reader(type: number, name: string): FieldReader | null;
    private structReader;
    private compileRecord;
    private compileField;
    /** A list's element of a number, vector, text, reference or container type, as a field of its own. */
    private elementField;
    /** A Purr type name (inside a Map or Set) as a synthetic SchemaField with its C byte size. */
    private typeField;
    /**
     * The bytes `values` are sent as for the command `type` (`name` in messages): its value, its declared defaults
     * where `values` leaves a field out, then its text and lists, as purr_embed_command takes them. `written` has
     * the name a message says for a field the game names otherwise than the developer did (a worker's `input`, `input_` there).
     */
    write(type: number, name: string, values: Record<string, unknown>, texts: Readonly<Record<string, string>>, written?: Readonly<Record<string, string>>): Uint8Array;
    /**
     * An input's value over `view`, which is its size: each field of `fields` (TypeScript's name to the game's) from
     * `values`, and the rest zero.
     */
    writeInput(type: number, name: string, values: Readonly<Record<string, unknown>>, fields: Readonly<Record<string, string>>, view: DataView): void;
    private writeField;
}
export {};
//# sourceMappingURL=values.d.ts.map