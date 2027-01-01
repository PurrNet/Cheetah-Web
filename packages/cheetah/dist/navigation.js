// Deterministic navigation meshes (`Navigation.NavMesh`, `PathStatus`) in simulated TypeScript, and the ground of the match,
// which entities are given (`Navigation.setGround`), agents walk (nav-agent.ts), obstacles are in the way on (nav-obstacle.ts) and
// links lead over (nav-link.ts).
// Lowers to packages/navigation (`Navigation.NavMesh`, `Navigation.SetGround`, `Navigation.SetObstacle`, `Navigation.SetLinks`).
import { ObstacleAvoidanceType as AvoidanceType } from "./avoidance.js";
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
/** Finds ways over the ground of the match, the same on every machine. */
export var Navigation;
(function (Navigation) {
    /** Whether a path leads all the way. */
    Navigation.PathStatus = NavPathStatus;
    /** How well an agent goes around the others and what's in the way. */
    Navigation.ObstacleAvoidanceType = AvoidanceType;
    /** Result of `Navigation.findPath(from, to, mask?)` and `NavMesh.findPath`. */
    class Path {
        /** Whether it leads all the way. */
        status = Navigation.PathStatus.Invalid;
        /** The points to walk through in straight lines, both ends included. */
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
     * one replaces it, and an empty one (`new Navigation.NavMesh()`) takes it away. `radius` is that of those who walk it
     * (default `0.5`): by so much the hole of an obstacle is wider than the obstacle, and so far beside the ground a link may
     * end. `step` is how high they step up (default `0.4`), and how far above or below the ground a link may end. Only in
     * simulated code.
     */
    function setGround(_entity, _navMesh, _radius, _step) {
        throw simulatedOnly("Navigation.setGround(...)");
    }
    Navigation.setGround = setGround;
    /**
     * Puts an obstacle on an entity: `Navigation.setObstacle(this, { size, carving: true })`, with the settings of a
     * `PurrNavMeshObstacle`. One it had is replaced. It moves and turns with the entity and goes when the entity does, and a
     * method that asks for the entity's `PurrNavMeshObstacle` has it. Only in simulated code.
     */
    function setObstacle(_entity, _obstacle) {
        throw simulatedOnly("Navigation.setObstacle(...)");
    }
    Navigation.setObstacle = setObstacle;
    /** Takes an entity's obstacle away, and its hole with it. Only in simulated code. */
    function removeObstacle(_entity) {
        throw simulatedOnly("Navigation.removeObstacle(...)");
    }
    Navigation.removeObstacle = removeObstacle;
    /**
     * Gives an entity its links: `Navigation.setLinks(this, [{ startPoint, endPoint }, ...])`, each with the settings of a
     * `PurrNavMeshLink`. They replace those it was given before, so an empty list takes them away, and they leave a
     * `PurrNavMeshLink` it has as it is. They move and turn with the entity and go when the entity does. Only in simulated code.
     */
    function setLinks(_entity, _links) {
        throw simulatedOnly("Navigation.setLinks(...)");
    }
    Navigation.setLinks = setLinks;
    /** Shortest path over the ground of the match and its links, from the ground nearest `from`. Only in simulated code. */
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
        /** The points of the ground. */
        vertices = [];
        /** The triangles, as three indices into `vertices` each. */
        indices = [];
        /** The area of each triangle, 0 to 31, or empty: then they are all area 0. */
        areas = [];
        /** What a meter costs in each area, 1 or more, or empty: then it is 1. */
        costs = [];
        /** Whether it is ready to be asked: `build()` or `fromMesh` made it so. */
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