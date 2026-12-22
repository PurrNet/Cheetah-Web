import { Object3D, Quaternion } from "three";
import { type FramePacket, type ModelParts, type ModelPartsHost, type PacketEntity, type Schema } from "@purrnet/cheetah/binding";
/** A wheel that a defineEntity names a mesh for. */
interface Wheel {
    readonly car: string;
    readonly key: string;
    readonly mesh: string;
    /** The packet's number of the car's component that keeps which entity the wheel is, and where in it: -1 for a build with none. */
    readonly kept: number;
    readonly of: number;
}
/** A wheel of one car's model. */
export interface ModelWheel {
    readonly wheel: Wheel;
    entity: PacketEntity | null;
    /** What it moves: null while the model hasn't it, as one that is still being loaded. */
    child: Object3D | null;
    /** The objects between the model and `child`, the outermost first. */
    readonly between: Object3D[];
    /** How `child` was turned on what holds it, before the wheel moved it. */
    turn: Quaternion;
    /** How many children the model had as it was last searched in vain, and the frames until it is again. */
    searched: number;
    wait: number;
}
/** Visits what is in `model`, and in none of the other models under it: a trailer's on its car, a rider's on its horse. */
export declare function visitModel(model: Object3D, isModel: (object: Object3D) => boolean, visit: (object: Object3D) => void): void;
export declare class ModelWheels implements ModelParts<Object3D> {
    private readonly host;
    /** Counts what the shown cars' wheels were worked out of: the game's build and the entities defined. */
    version: number;
    private bound;
    private schema;
    private wheelType;
    private center;
    private rotation;
    private distance;
    private target;
    private steer;
    private compression;
    private angle;
    private cars;
    /** How each object a wheel moves was turned before it did: a model shown again has it moved already. */
    private readonly turns;
    /** The wheels whose missing mesh was said, once each however many cars there are. */
    private readonly said;
    private readonly at;
    private readonly turned;
    private readonly by;
    constructor(host: ModelPartsHost<Object3D>);
    /** Hears the types of the running build: as it starts, and as another takes its place. */
    layout(schema: Schema): void;
    private typeOf;
    private offset;
    /** Finds the cars that have wheels to move, and has the packet hold them. Nothing once it has, until more are defined. */
    ready(): void;
    /** The wheels of the car `entity` is that move something in its model, or null for what has none. */
    of(packet: FramePacket, entity: PacketEntity): ModelWheel[] | null;
    /** Moves what the wheels of `model` move in it. Allocates nothing once they have been found. */
    place(packet: FramePacket, car: PacketEntity, model: Object3D, wheels: readonly ModelWheel[]): void;
    private entityOf;
    /** Looks for what `wheel` moves. A model is searched again as it's given something, and now and then for what is deeper. */
    private find;
}
export {};
//# sourceMappingURL=wheels.d.ts.map