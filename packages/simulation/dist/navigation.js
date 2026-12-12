// Deterministic navigation mesh (`Navigation.NavMesh`, `PathStatus`) in simulated TypeScript.
// Lowers to packages/navigation (`Navigation.NavMesh`, `Navigation.PathStatus`).
import { Vec3 } from "./math.js";
function simulatedOnly(what) {
    return new Error(`${what} runs inside the match (compiled by @purrnet/vite)`);
}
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
    /** Result of `NavMesh.findPath(from, to, mask?)`. */
    class Path {
        status = Navigation.PathStatus.Invalid;
        corners = [];
    }
    Navigation.Path = Path;
    /** Result of `NavMesh.raycast(from, to, mask?)`. */
    class Hit {
        /** True when the ray left the walkable surface before reaching `to`. */
        hit = false;
        /** Where the ray hit the walkable boundary (or `to` if clear). */
        point = Vec3.zero;
    }
    Navigation.Hit = Hit;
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
            throw simulatedOnly("Navigation.NavMesh.triangleCount");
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