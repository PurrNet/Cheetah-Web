import type { FramePacket } from "./packet.js";
import { type SchemaShape, type SchemaType } from "./values.js";
type Numbers = Float32Array | Float64Array | Int8Array | Int16Array | Int32Array | Uint8Array | Uint16Array | Uint32Array;
type Name<V> = unknown extends V ? string : keyof V & string;
/** A batch of blended values. No entity array, models or per-row records. */
export declare class ComponentRows<V> {
    private readonly packet;
    private readonly type;
    private readonly layout;
    private readonly shapes;
    private readonly refresh;
    private readonly frame;
    /** @internal */
    constructor(packet: FramePacket, type: number, layout: SchemaType, shapes: readonly SchemaShape[], refresh: () => void);
    private section;
    /** How many rows there are. */
    get count(): number;
    /** Pack one scalar or vector per row into the start of destination. Returns the row count. */
    copyTo(destination: Numbers, name: Name<V>): number;
    /** Resolve fields once per batch. A field reader takes a row and an optional zero-based vector axis.
     * The readers never expose writable WASM memory and expire when the callback returns. */
    read(visit: (rows: {
        count: number;
        field(name: Name<V>): (row: number, axis?: number) => number;
    }) => void): void;
}
export {};
//# sourceMappingURL=rows.d.ts.map