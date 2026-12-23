import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { type InstanceBounds, type ModelInstances } from "@purrnet/cheetah/binding";
export declare class ThinInstances implements ModelInstances<TransformNode> {
    readonly object: Mesh;
    matrices: Float32Array<ArrayBuffer>;
    private count;
    /**
     * With no instance, Babylon.js draws the mesh itself, and a ray hits it. So the first is then one of no size, and this is
     * what the match had there. With any, this is the one of no size.
     */
    private readonly aside;
    private readonly min;
    private readonly max;
    private readonly stopHearing;
    constructor(name: string, object: Mesh);
    show(count: number): void;
    /** Puts the first matrix aside for the one there, as the last instance goes or the first one comes. */
    private swap;
    /** Gives the mesh the matrices, all of them, in a GPU buffer made for them. */
    private give;
    /** Sends the GPU the matrices from `first` to before `end`, which may be none where only how many there are changed. */
    private send;
    /** What the page gives each instance (`thinInstanceRegisterAttribute`) has room for them all: a draw past its end draws nothing. */
    private growOwn;
    moved(first: number, end: number, { min, max, scale }: InstanceBounds): void;
    settle(): void;
    /** The mesh goes with the match, as a model does. Its materials and textures stay: other models may have them too. */
    dispose(): void;
}
//# sourceMappingURL=instances.d.ts.map