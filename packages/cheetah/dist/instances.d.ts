import type { Simulated } from "./authoring.js";
import type { FramePacket, PacketEntity } from "./packet.js";
/** The one object a binding draws every entity of a kind with (`ModelSimulation.instanced`). */
export interface ModelInstances<Model> {
    /** What goes in the root. The match says where each instance is, so the object itself stays at the root's own place. */
    readonly object: Model;
    /** Each one's place in the root, 16 numbers by columns, in the order `sim.entities` gives them. */
    readonly matrices: Float32Array;
    /** Shows the first `count` of `matrices`, with room made for them and what was there kept. */
    show(count: number): void;
    /** Hears that those from `first` to before `end` were written (none, where some only left), and where all of them are. */
    moved(first: number, end: number, bounds: InstanceBounds): void;
    /** Puts the object back at the root's own place, whatever the page did with it. */
    settle(): void;
    /** Lets go of what it holds: the match closes. */
    dispose(): void;
}
/** The box the instances' places are in, and the most one of them is scaled by. With none drawn, `min` is above `max`. */
export interface InstanceBounds {
    readonly min: Float64Array;
    readonly max: Float64Array;
    scale: number;
}
/** What the match keeps places in, by the running build's types (-1 for one it hasn't), and a reading of any entity's. */
export interface Places {
    readonly transform: number;
    readonly body3d: number;
    readonly body2d: number;
    /** Where `entity` is in its parent: its position, rotation and scale, ten numbers of `into`. */
    read(packet: FramePacket, entity: PacketEntity, floats: Float32Array, into: Float64Array): void;
}
/** One kind of entity shown by instances, and what was read of it last. */
export declare class Instances<Model> {
    readonly model: ModelInstances<Model>;
    /** Those of the kind, in the packet's order. */
    readonly entities: PacketEntity[];
    /** Whether each is drawn. One another model shows is an instance of no size, so that the rest keep their numbers. */
    drawn: Uint8Array<ArrayBuffer>;
    /** Their `@view` methods, which are called with no model. */
    readonly views: {
        readonly of: Simulated;
        readonly names: readonly string[];
    }[];
    /** Each one's place as its matrix was last worked out from it, or NaN where it wasn't from its Transform alone. */
    private last;
    /** The square of the most each one's matrix scales by, as it was last written. */
    private sizes;
    /** The versions of what the matrices were last worked out from. */
    private readonly read;
    private readonly bounds;
    private readonly place;
    private readonly world;
    private readonly above;
    constructor(model: ModelInstances<Model>);
    /** `entities` was filled again: makes room for each, all of them drawn. */
    arrange(): void;
    /** What was read before says nothing of the next packet: other entities, or another build's types. */
    forget(): void;
    /** Works out where the match has each this frame, writing the matrices of those it moved. */
    put(packet: FramePacket, floats: Float32Array, places: Places): void;
    /** `world`: where `entity` is in the root, through every entity it's under. */
    private placeUnder;
}
//# sourceMappingURL=instances.d.ts.map