import type { EntityHandle, Simulated } from "./authoring.js";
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
    /** Result of `Navigation.findPath(from, to, mask?)` and `NavMesh.findPath`. */
    class Path {
        readonly status: PathStatus;
        readonly corners: Vec3[];
    }
    /** Result of `Navigation.raycast(from, to, mask?)` and `NavMesh.raycast`. */
    class Hit {
        /** True when the ray left the walkable surface before reaching `to`. */
        readonly hit: boolean;
        /** Where the ray hit the walkable boundary (or `to` if clear). */
        readonly point: Vec3;
    }
    /** Result of `Navigation.nearest(point, mask?)`. */
    class GroundPoint {
        /** True when the match has ground that `mask` walks. */
        readonly found: boolean;
        /** Closest point on it, or the point asked about if there's none. */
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
    /**
     * Gives an entity the ground that's walked on it, from the next tick on: `navMesh`, in the entity's own space. It moves
     * and turns with the entity and goes when the entity does. Agents (`PurrNavMeshAgent`) and the queries below walk it. A new
     * one replaces it, and an empty one (`new Navigation.NavMesh()`) takes it away. Only in simulated code.
     */
    function setGround(_entity: Simulated | EntityHandle, _navMesh: NavMesh): void;
    /** Shortest path over the ground of the match, from the ground nearest `from`. Only in simulated code. */
    function findPath(_from: Vec3, _to: Vec3, _mask?: i32): Path;
    /** Nearest point of the ground of the match matching `mask` (default -1 = all areas). Only in simulated code. */
    function nearest(_point: Vec3, _mask?: i32): GroundPoint;
    /** Casts a ray along the ground nearest `from`, toward `to`. Only in simulated code. */
    function raycast(_from: Vec3, _to: Vec3, _mask?: i32): Hit;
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