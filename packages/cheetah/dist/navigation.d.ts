import type { EntityHandle, Simulated } from "./authoring.js";
import { ObstacleAvoidanceType as AvoidanceType } from "./avoidance.js";
import type { Geometry } from "./geometry.js";
import type { f32, i32 } from "./math.js";
import { Vec3 } from "./math.js";
import type { PurrNavMeshLinkOptions } from "./nav-link.js";
import type { PurrNavMeshObstacleOptions } from "./nav-obstacle.js";
/** Result status of a navigation pathfinding query. */
declare enum NavPathStatus {
    Complete = 0,
    Partial = 1,
    Invalid = 2
}
export { NavPathStatus as PathStatus };
/** Finds ways over the ground of the match, the same on every machine. */
export declare namespace Navigation {
    /** Whether a path leads all the way. */
    export import PathStatus = NavPathStatus;
    /** How well an agent goes around the others and what's in the way. */
    export import ObstacleAvoidanceType = AvoidanceType;
    /** Result of `Navigation.findPath(from, to, mask?)` and `NavMesh.findPath`. */
    class Path {
        /** Whether it leads all the way. */
        readonly status: PathStatus;
        /** The points to walk through in straight lines, both ends included. */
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
     * one replaces it, and an empty one (`new Navigation.NavMesh()`) takes it away. `radius` is that of those who walk it
     * (default `0.5`): by so much the hole of an obstacle is wider than the obstacle, and so far beside the ground a link may
     * end. `step` is how high they step up (default `0.4`), and how far above or below the ground a link may end. Only in
     * simulated code.
     */
    function setGround(_entity: Simulated | EntityHandle, _navMesh: NavMesh, _radius?: f32, _step?: f32): void;
    /**
     * Puts an obstacle on an entity: `Navigation.setObstacle(this, { size, carving: true })`, with the settings of a
     * `PurrNavMeshObstacle`. One it had is replaced. It moves and turns with the entity and goes when the entity does, and a
     * method that asks for the entity's `PurrNavMeshObstacle` has it. Only in simulated code.
     */
    function setObstacle(_entity: Simulated | EntityHandle, _obstacle: PurrNavMeshObstacleOptions): void;
    /** Takes an entity's obstacle away, and its hole with it. Only in simulated code. */
    function removeObstacle(_entity: Simulated | EntityHandle): void;
    /**
     * Gives an entity its links: `Navigation.setLinks(this, [{ startPoint, endPoint }, ...])`, each with the settings of a
     * `PurrNavMeshLink`. They replace those it was given before, so an empty list takes them away, and they leave a
     * `PurrNavMeshLink` it has as it is. They move and turn with the entity and go when the entity does. Only in simulated code.
     */
    function setLinks(_entity: Simulated | EntityHandle, _links: readonly PurrNavMeshLinkOptions[]): void;
    /** Shortest path over the ground of the match and its links, from the ground nearest `from`. Only in simulated code. */
    function findPath(_from: Vec3, _to: Vec3, _mask?: i32): Path;
    /** Nearest point of the ground of the match matching `mask` (default -1 = all areas). Only in simulated code. */
    function nearest(_point: Vec3, _mask?: i32): GroundPoint;
    /** Casts a ray along the ground nearest `from`, toward `to`. Only in simulated code. */
    function raycast(_from: Vec3, _to: Vec3, _mask?: i32): Hit;
    /** Deterministic triangle navigation mesh (up is +Y, triangles face up). */
    class NavMesh {
        /** The points of the ground. */
        vertices: Vec3[];
        /** The triangles, as three indices into `vertices` each. */
        indices: i32[];
        /** The area of each triangle, 0 to 31, or empty: then they are all area 0. */
        areas: i32[];
        /** What a meter costs in each area, 1 or more, or empty: then it is 1. */
        costs: f32[];
        /** Whether it is ready to be asked: `build()` or `fromMesh` made it so. */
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