// Deterministic navigation meshes (`Navigation.NavMesh`, `PathStatus`) in simulated TypeScript, and the ground of the match,
// which entities are given (`Navigation.setGround`) and agents walk (nav-agent.ts).
// Lowers to packages/navigation (`Navigation.NavMesh`, `Navigation.SetGround`).
import { Vec3 } from "./math.js";
import { simulatedOnly } from "./simulated-only.js";
/** Result status of a navigation pathfinding query. */
var NavPathStatus;
(function (NavPathStatus) {
    NavPathStatus[NavPathStatus["Complete"] = 0] = "Complete";
    NavPathStatus[NavPathStatus["Partial"] = 1] = "Partial";
    NavPathStatus[NavPathStatus["Invalid"] = 2] = "Invalid";
})(NavPathStatus || (NavPathStatus = {}));
export { NavPathStatus as PathStatus };
export var Navigation;
(function (Navigation) {
    Navigation.PathStatus = NavPathStatus;
    /** Result of `Navigation.findPath(from, to, mask?)` and `NavMesh.findPath`. */
    class Path {
        status = Navigation.PathStatus.Invalid;
        corners = [];
    }
    Navigation.Path = Path;
    /** Result of `Navigation.raycast(from, to, mask?)` and `NavMesh.raycast`. */
    class Hit {
        /** True when the ray left the walkable surface before reaching `to`. */
        hit = false;
        /** Where the ray hit the walkable boundary (or `to` if clear). */
        point = Vec3.zero;
    }
    Navigation.Hit = Hit;
    /** Result of `Navigation.nearest(point, mask?)`. */
    class GroundPoint {
        /** True when the match has ground that `mask` walks. */
        found = false;
        /** Closest point on it, or the point asked about if there's none. */
        point = Vec3.zero;
    }
    Navigation.GroundPoint = GroundPoint;
    /** Result of `NavMesh.nearest(point, mask?)`. */
    class NearestPoint {
        /** True when a walkable triangle was found. */
        found = false;
        /** Triangle index on the NavMesh, or -1 if none. */
        triangle = -1;
        /** Closest point on the walkable surface. */
        point = Vec3.zero;
    }
    Navigation.NearestPoint = NearestPoint;
    /**
     * Gives an entity the ground that's walked on it, from the next tick on: `navMesh`, in the entity's own space. It moves
     * and turns with the entity and goes when the entity does. Agents (`PurrNavMeshAgent`) and the queries below walk it. A new
     * one replaces it, and an empty one (`new Navigation.NavMesh()`) takes it away. Only in simulated code.
     */
    function setGround(_entity, _navMesh) {
        throw simulatedOnly("Navigation.setGround(...)");
    }
    Navigation.setGround = setGround;
    /** Shortest path over the ground of the match, from the ground nearest `from`. Only in simulated code. */
    function findPath(_from, _to, _mask) {
        throw simulatedOnly("Navigation.findPath(...)");
    }
    Navigation.findPath = findPath;
    /** Nearest point of the ground of the match matching `mask` (default -1 = all areas). Only in simulated code. */
    function nearest(_point, _mask) {
        throw simulatedOnly("Navigation.nearest(...)");
    }
    Navigation.nearest = nearest;
    /** Casts a ray along the ground nearest `from`, toward `to`. Only in simulated code. */
    function raycast(_from, _to, _mask) {
        throw simulatedOnly("Navigation.raycast(...)");
    }
    Navigation.raycast = raycast;
    /** Deterministic triangle navigation mesh (up is +Y, triangles face up). */
    class NavMesh {
        vertices = [];
        indices = [];
        areas = [];
        costs = [];
        built = false;
        /** Builds a ready-to-query NavMesh from a `Geometry.Mesh` surface. */
        static fromMesh(_mesh) {
            throw simulatedOnly("Navigation.NavMesh.fromMesh");
        }
        /** Number of triangles in the mesh. */
        triangleCount() {
            return Math.floor(this.indices.length / 3);
        }
        /** Builds triangle adjacency and spatial buckets. Returns false if invalid. */
        build() {
            throw simulatedOnly("Navigation.NavMesh.build");
        }
        /** Nearest point on a walkable triangle matching `mask` (default -1 = all areas). */
        nearest(_point, _mask) {
            throw simulatedOnly("Navigation.NavMesh.nearest");
        }
        /** Shortest funneled path from `from` to `to` through walkable areas matching `mask`. */
        findPath(_from, _to, _mask) {
            throw simulatedOnly("Navigation.NavMesh.findPath");
        }
        /** Casts a ray along the walkable surface from `from` to `to`. */
        raycast(_from, _to, _mask) {
            throw simulatedOnly("Navigation.NavMesh.raycast");
        }
    }
    Navigation.NavMesh = NavMesh;
})(Navigation || (Navigation = {}));
//# sourceMappingURL=navigation.js.map