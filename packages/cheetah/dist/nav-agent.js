// What walks the match's ground to a goal by itself (`packages/navigation`, `Navigation.Agent`), by the names and with the
// defaults of Unity's NavMeshAgent. Attach one to an entity with `defineEntity({ agent: new PurrNavMeshAgent(), ... })` and
// ask for it in a simulated method (`@simulate chase(agent: PurrNavMeshAgent)`).
import { PHYSICS_COMPONENT } from "./authoring.js";
import { ObstacleAvoidanceType } from "./avoidance.js";
import { Vec3 } from "./math.js";
import { NO_LINK } from "./nav-link.js";
import { PathStatus } from "./navigation.js";
import { simulatedOnly } from "./simulated-only.js";
/** Walks its entity over the ground of the match, which `Navigation.setGround` lays, to where a simulated method sends it, and around the other agents and what's in the way. */
export class PurrNavMeshAgent {
    [PHYSICS_COMPONENT] = "Navigation.Agent";
    /** The fastest it walks, in meters per second. */
    speed;
    /** The fastest it turns, in degrees per second. */
    angularSpeed;
    /** How fast it gains and loses speed, in meters per second each second. */
    acceleration;
    /** With this much of its path left it begins to stop, so it comes to stand within it. */
    stoppingDistance;
    /** Whether it slows down as it comes to the destination. */
    autoBraking;
    /** Whether it looks for another path by itself where an obstacle is on the one it has. Off, `isPathStale` says when to. */
    autoRepath;
    /**
     * Whether it crosses links by itself, at its `speed`. Off, it stops where one begins with `isOnOffMeshLink` true: simulated code moves its
     * entity to `currentOffMeshLinkData.endPos`, and then calls `completeOffMeshLink()`.
     */
    autoTraverseOffMeshLink;
    /** How far above the ground the entity's own place is. */
    baseOffset;
    /** How near a corner of its path it comes before it turns to the next. */
    radius;
    /** How tall it is. It's put on ground up to four times as far off as this, and 8 meters at least. */
    height;
    /** The areas it walks, a bit each: `1 << 3` is area 3. */
    areaMask;
    /** How well it goes around other agents and obstacles. */
    obstacleAvoidanceType;
    /** Who steps aside: from `0`, which the others make way for, to `99`, which makes way for them. Set beyond these, it's kept at the nearest. */
    avoidancePriority;
    /** Whether it moves the entity. Off, simulated code moves it, by `nextPosition`. */
    updatePosition;
    /** Whether it turns the entity the way it walks. */
    updateRotation;
    /** Whether it walks. Turned off, it forgets where it was going. */
    enabled;
    /** Whether it stays where it is and keeps its path. */
    isStopped;
    /** How fast it walks and where to. */
    velocity = Vec3.zero;
    /** Where it's going: the point of the ground nearest what it was given, or as near that as its path comes. Where it stands with nowhere to go. */
    destination;
    /** Where it moves the entity: on the ground, and `baseOffset` above it. Set, it's put on the ground nearest that and goes on from there. */
    nextPosition = Vec3.zero;
    /** How fast it would walk, around the others, if it could gain speed at once. */
    desiredVelocity = Vec3.zero;
    /** Whether it has a path to walk. */
    hasPath = false;
    /** Whether its path is still to be found. One it's asked for is found at once: this is true where an obstacle is on its path until it has another, a few ticks at most where many look for one, and of one that `spawn` gives a destination until the tick ends. */
    pathPending = false;
    /** Whether obstacles have changed the ground since its path was found, so that the path is blocked or there may be a better one. */
    isPathStale = false;
    /** Whether its path leads all the way, as near as can be walked, or nowhere. */
    pathStatus = PathStatus.Complete;
    /** How far it has to go along its path. The largest `f32` (3.4e38) where no way leads there, or there's no ground under it. */
    remainingDistance = 0;
    /** What's left of its path: where it stands, then each corner up to the end. Without a path, only where it stands. */
    corners = [];
    /** Whether it stands on the match's ground. */
    isOnNavMesh = false;
    /** The corner of its path it walks to now. */
    steeringTarget = Vec3.zero;
    /** Where its path ends. */
    pathEndPosition = Vec3.zero;
    /** Whether it's on a link. */
    isOnOffMeshLink = false;
    /** The link it's on: `valid` is false where it's on none. */
    currentOffMeshLinkData = NO_LINK;
    /** The next link on its way: `valid` is false where there's none. */
    nextOffMeshLinkData = NO_LINK;
    constructor(options = {}) {
        this.speed = options.speed ?? 3.5;
        this.angularSpeed = options.angularSpeed ?? 120;
        this.acceleration = options.acceleration ?? 8;
        this.stoppingDistance = options.stoppingDistance ?? 0;
        this.autoBraking = options.autoBraking ?? true;
        this.autoRepath = options.autoRepath ?? true;
        this.autoTraverseOffMeshLink = options.autoTraverseOffMeshLink ?? true;
        this.baseOffset = options.baseOffset ?? 0;
        this.radius = options.radius ?? 0.5;
        this.height = options.height ?? 2;
        this.areaMask = options.areaMask ?? -1;
        this.obstacleAvoidanceType = options.obstacleAvoidanceType ?? ObstacleAvoidanceType.HighQualityObstacleAvoidance;
        this.avoidancePriority = options.avoidancePriority ?? 50;
        this.updatePosition = options.updatePosition ?? true;
        this.updateRotation = options.updateRotation ?? true;
        this.enabled = options.enabled ?? true;
        this.isStopped = options.isStopped ?? false;
        this.destination = options.destination ?? Vec3.zero;
    }
    /** Sends it to the point of the ground nearest `target`. False where no way leads there. Asked for the same place again, it goes on. */
    setDestination(_target) { throw simulatedOnly("PurrNavMeshAgent.setDestination(...)"); }
    /** Takes its path away, so it stops. */
    resetPath() { throw simulatedOnly("PurrNavMeshAgent.resetPath()"); }
    /** Puts it on the ground nearest `newPosition` at once, with no path. False where there's none. */
    warp(_newPosition) { throw simulatedOnly("PurrNavMeshAgent.warp(...)"); }
    /** Moves it by `offset` along the ground, as far as that goes. */
    move(_offset) { throw simulatedOnly("PurrNavMeshAgent.move(...)"); }
    /** Says that it's over the link it's on: it stands at the other end and goes on from there. */
    completeOffMeshLink() { throw simulatedOnly("PurrNavMeshAgent.completeOffMeshLink()"); }
    /** Lets others go into the link it's on, or not: that link's `activated`. */
    activateCurrentOffMeshLink(_activated) { throw simulatedOnly("PurrNavMeshAgent.activateCurrentOffMeshLink(...)"); }
}
//# sourceMappingURL=nav-agent.js.map