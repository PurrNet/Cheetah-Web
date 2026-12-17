import type { FramePacket } from "./packet.js";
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
/** @internal The game's values, read and written by the schema. */
export declare class Values {
    private readonly types;
    private readonly simulated;
    private readonly enums;
    private readonly flags;
    constructor(types: readonly SchemaType[], enums: readonly SchemaEnum[], flags: readonly string[], simulated?: boolean);
    /** User enums are top-level. Package types such as Box3D.BodyType keep their names. */
    private typescriptEnum;
    /** The value of type `type` at `at` of the packet's view: an object of its fields. */
    read(packet: FramePacket, type: number, at: number): Record<string, unknown>;
    private readField;
    /** A list's element of a number, vector, text or reference type, as a field of its own. */
    private elementField;
    /** A Purr type name (inside a Map or Set) as a synthetic SchemaField with its C byte size. */
    private typeField;
    /**
     * The bytes `values` are sent as for the command `type` (`name` in messages): its value, its declared defaults
     * where `values` leaves a field out, then its text and lists, as purr_embed_command takes them.
     */
    write(type: number, name: string, values: Record<string, unknown>, texts: Readonly<Record<string, string>>): Uint8Array;
    private writeField;
}
//# sourceMappingURL=values.d.ts.map