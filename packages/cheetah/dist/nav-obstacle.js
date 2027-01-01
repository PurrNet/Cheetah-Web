// What's in the way on the match's ground (`packages/navigation`, `Navigation.Obstacle`), by the names and with the defaults of
// Unity's NavMeshObstacle. Attach one to an entity with `defineEntity({ obstacle: new PurrNavMeshObstacle({ ... }), ... })` and
// ask for it in a simulated method (`@simulate block(obstacle: PurrNavMeshObstacle)`), or give any entity one with
// `Navigation.setObstacle`.
import { PHYSICS_COMPONENT } from "./authoring.js";
import { Vec3 } from "./math.js";
/** What a `PurrNavMeshObstacle` is like, by the names of Unity's. */
export var NavMeshObstacleShape;
(function (NavMeshObstacleShape) {
    /** A box of a `size`. */
    NavMeshObstacleShape[NavMeshObstacleShape["Box"] = 0] = "Box";
    /** Round, of a `radius` and a `height`. */
    NavMeshObstacleShape[NavMeshObstacleShape["Capsule"] = 1] = "Capsule";
})(NavMeshObstacleShape || (NavMeshObstacleShape = {}));
/** Something in the way on the match's ground, which agents go around: a crate, or a door, with `carving` on, whose hole every path goes around. */
export class PurrNavMeshObstacle {
    [PHYSICS_COMPONENT] = "Navigation.Obstacle";
    /** A box or a round one. Set, it stays as large as it was. */
    shape;
    /** Its middle, in the entity's own space: it moves, turns and is sized with that. */
    center;
    /** How large it is, in meters: a round one is twice its `radius` wide. */
    size;
    /** How far a round one reaches from its middle, in meters: half the width of a box. */
    radius;
    /** How high it is, in meters. */
    height;
    /** Whether it cuts a hole in the ground, which every path goes around. */
    carving;
    /** Whether it cuts its hole once it stands still, and none while it moves. */
    carveOnlyStationary;
    /** It has moved once it's this far from where it stood or was cut, in meters. */
    carvingMoveThreshold;
    /** It stands still once it hasn't moved for this many seconds. */
    carvingTimeToStationary;
    /** Whether it's in the way. */
    enabled;
    /** How fast it moves and where to, which the match works out from where its entity goes. */
    velocity = Vec3.zero;
    constructor(options = {}) {
        const { size, radius, height } = options;
        this.shape = options.shape ?? (size === undefined && radius !== undefined ? NavMeshObstacleShape.Capsule : NavMeshObstacleShape.Box);
        this.center = options.center ?? Vec3.zero;
        this.size = size ?? new Vec3((radius ?? 0.5) * 2, height ?? 1, (radius ?? 0.5) * 2);
        this.radius = radius ?? this.size.x / 2;
        this.height = height ?? this.size.y;
        this.carving = options.carving ?? false;
        this.carveOnlyStationary = options.carveOnlyStationary ?? true;
        this.carvingMoveThreshold = options.carvingMoveThreshold ?? 0.1;
        this.carvingTimeToStationary = options.carvingTimeToStationary ?? 0.5;
        this.enabled = options.enabled ?? true;
    }
}
//# sourceMappingURL=nav-obstacle.js.map