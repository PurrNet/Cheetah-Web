export interface GlbBone {
    readonly parent: number;
    readonly name: string;
    readonly pos: readonly [number, number, number];
    readonly rot: readonly [number, number, number, number];
    readonly scale: readonly [number, number, number];
}
interface ChannelData {
    readonly times: Float32Array;
    readonly values: Float32Array;
    readonly stride: number;
    readonly interpolation: "LINEAR" | "STEP" | "CUBICSPLINE";
}
interface GlbClipData {
    readonly name: string;
    readonly length: number;
    readonly pos: Map<number, ChannelData>;
    readonly rot: Map<number, ChannelData>;
    readonly scale: Map<number, ChannelData>;
}
type Vec3 = readonly [number, number, number];
type Quat = readonly [number, number, number, number];
export interface GlbRig {
    readonly sources: readonly string[];
    /** Where what's above its first bone puts it in the model: the bone's parents aren't bones. */
    readonly above: {
        readonly pos: Vec3;
        readonly rot: Quat;
        readonly scale: Vec3;
    };
    readonly bones: readonly GlbBone[];
    readonly clips: ReadonlyMap<string, GlbClipData>;
}
/** A clip's samples, the first at its start and the last at its end. */
export interface SampledClip {
    readonly length: number;
    readonly frames: number;
    readonly tracks: number;
    readonly trackOf: readonly number[];
    /** Whether how far the object goes follows the poses: its root motion. */
    readonly rooted: boolean;
    readonly bytes: Uint8Array;
}
export declare function loadGlbRig(filePath: string): GlbRig | {
    error: string;
};
/**
 * An animation's poses, `rate` a second or more: evenly from its start to its end, which the last is at however long it
 * is. `length` seconds of it where given: past its own end it stays in its last pose.
 *
 * With `moves`, how the first bone goes along the ground and turns about up is the object's root motion, and is taken out
 * of its pose: the bone stays over its object, which goes as the bone did. How it bobs and leans stays the pose's.
 */
export declare function sampleGlbClip(rig: GlbRig, clipName: string, rate?: number, length?: number, moves?: boolean): SampledClip | null;
export {};
//# sourceMappingURL=glb_anim.d.ts.map