import type { EntityTarget } from "./authoring.js";
import type { f32, i32 } from "./math.js";
import { Quat, Vec2, Vec3 } from "./math.js";
export declare namespace Geometry {
    /** Axis-aligned bounding box of a Geometry.Mesh. */
    class Bounds {
        readonly min: Vec3;
        readonly max: Vec3;
        readonly empty: boolean;
        center(): Vec3;
        extents(): Vec3;
    }
    /** Procedural mesh built deterministically in simulated code. */
    class Mesh {
        vertices: Vec3[];
        normals: Vec3[];
        uvs: Vec2[];
        indices: i32[];
        clear(): void;
        addBox(_center: Vec3, _size: Vec3): void;
        addGrid(_cellsX: i32, _cellsZ: i32, _size: Vec2, _heights?: f32[] | null): void;
        addGrid(_center: Vec3, _size: Vec2, _cellsX: i32, _cellsZ: i32, _heights?: f32[] | null): void;
        addSphere(_center: Vec3, _radius: f32, _segments: i32, _rings: i32): void;
        addCylinder(_center: Vec3, _radius: f32, _height: f32, _segments: i32): void;
        append(_other: Mesh): void;
        weld(_tolerance?: f32): void;
        recalculateNormals(): void;
        recalculateTangents(): void;
        transform(_offset: Vec3, _rotation: Quat, _scale: Vec3): void;
        flipWinding(): void;
        triangleCount(): i32;
        getBounds(): Bounds;
        valid(): boolean;
    }
}
/** Runtime procedural 3D triangle mesh collider (Box3D.MeshCollider) in simulated code. */
export declare const PurrMeshCollider: {
    readonly set: (_target: EntityTarget, _meshOrVertices: Geometry.Mesh | Vec3[], _indices?: i32[]) => void;
    readonly clear: (_target: EntityTarget) => void;
};
//# sourceMappingURL=geometry.d.ts.map