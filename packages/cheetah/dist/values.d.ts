import type { FramePacket, PacketEntity } from "./packet.js";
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
    private structReader;
    private compileRecord;
    private compileField;
    /** A list's element of a number, vector, text or reference type, as a field of its own. */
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