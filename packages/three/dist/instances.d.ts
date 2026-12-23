import { InstancedMesh, type BufferGeometry, type Material, type Object3D } from "three";
import { type InstanceBounds, type ModelInstances } from "@purrnet/cheetah/binding";
export declare class InstancedModels implements ModelInstances<Object3D> {
    readonly object: InstancedMesh;
    private readonly sphere;
    /** The object's `instanceColor`. */
    private colors;
    constructor(name: string, geometry: BufferGeometry, material: Material | Material[]);
    get matrices(): Float32Array;
    show(count: number): void;
    private grow;
    /** The renderers let go of what they made of the object, and make it again as they next draw it. */
    private release;
    moved(first: number, end: number, { min, max, scale }: InstanceBounds): void;
    settle(): void;
    dispose(): void;
}
//# sourceMappingURL=instances.d.ts.map