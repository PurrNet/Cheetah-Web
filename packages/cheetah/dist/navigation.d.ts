import type { Geometry } from "./geometry.js";
import type { f32, i32 } from "./math.js";
import { Vec3 } from "./math.js";
/** Result status of a navigation pathfinding query. */
declare enum NavPathStatus {
    Complete = 0,
    Partial = 1,
    Invalid = 2
}
export { NavPathStatus as PathStatus };
export declare namespace Navigation {
    export import PathStatus = NavPathStatus;
    /** Result of `NavMesh.findPath(from, to, mask?)`. */
    class Path {
        readonly status: PathStatus;
        readonly corners: Vec3[];
    }
    /** Result of `NavMesh.raycast(from, to, mask?)`. */
    class Hit {
        /** True when the ray left the walkable surface before reaching `to`. */
        readonly hit: boolean;
        /** Where the ray hit the walkable boundary (or `to` if clear). */
        readonly point: Vec3;
    }
    /** Result of `NavMesh.nearest(point, mask?)`. */
    class NearestPoint {
        /** True when a walkable triangle was found. */
        readonly found: boolean;
        /** Triangle index on the NavMesh, or -1 if none. */
        readonly triangle: i32;
        /** Closest point on the walkable surface. */
        readonly point: Vec3;
    }
    /** Deterministic triangle navigation mesh (up is +Y, triangles face up). */
    class NavMesh {
        vertices: Vec3[];
        indices: i32[];
        areas: i32[];
        costs: f32[];
        readonly built: boolean;
        /** Builds a ready-to-query NavMesh from a `Geometry.Mesh` surface. */
        static fromMesh(_mesh: Geometry.Mesh): NavMesh;
        /** Number of triangles in the mesh. */
        triangleCount(): i32;
        /** Builds triangle adjacency and spatial buckets. Returns false if invalid. */
        build(): boolean;
        /** Nearest point on a walkable triangle matching `mask` (default -1 = all areas). */
        nearest(_point: Vec3, _mask?: i32): NearestPoint;
        /** Shortest funneled path from `from` to `to` through walkable areas matching `mask`. */
        findPath(_from: Vec3, _to: Vec3, _mask?: i32): Path;
        /** Casts a ray along the walkable surface from `from` to `to`. */
        raycast(_from: Vec3, _to: Vec3, _mask?: i32): Hit;
    }
}
//# sourceMappingURL=navigation.d.ts.map