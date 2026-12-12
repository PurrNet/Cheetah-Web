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
export interface GlbRig {
    readonly sources: readonly string[];
    readonly bones: readonly GlbBone[];
    readonly clips: ReadonlyMap<string, GlbClipData>;
}
export interface SampledClip {
    readonly length: number;
    readonly rate: number;
    readonly frames: number;
    readonly tracks: number;
    readonly trackOf: readonly number[];
    readonly bytes: Uint8Array;
}
export declare function loadGlbRig(filePath: string): GlbRig | {
    error: string;
};
export declare function sampleGlbClip(rig: GlbRig, clipName: string, rate?: number): SampledClip | null;
export {};
//# sourceMappingURL=glb_anim.d.ts.map