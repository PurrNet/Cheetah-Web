import { PHYSICS_COMPONENT, type PhysicsComponent } from "./authoring.js";
import { ObstacleAvoidanceType } from "./avoidance.js";
import type { f32, i32 } from "./math.js";
import { Vec3 } from "./math.js";
import { type OffMeshLinkData } from "./nav-link.js";
import { PathStatus } from "./navigation.js";
/** What `new PurrNavMeshAgent()` takes. */
export interface PurrNavMeshAgentOptions {
    /** The fastest it walks, in meters per second (default `3.5`). */
    readonly speed?: f32;
    /** The fastest it turns, in degrees per second (default `120`). */
    readonly angularSpeed?: f32;
    /** How fast it gains and loses speed, in meters per second each second (default `8`). */
    readonly acceleration?: f32;
    /** With this much of its path left it begins to stop, so it comes to stand within it (default `0`). */
    readonly stoppingDistance?: f32;
    /** Whether it slows down as it comes to the destination (default `true`). */
    readonly autoBraking?: boolean;
    /** Whether it looks for another path by itself where an obstacle is on the one it has (default `true`). */
    readonly autoRepath?: boolean;
    /** Whether it crosses links by itself (default `true`). Off, it stops where one begins, and simulated code takes it over: `isOnOffMeshLink`. */
    readonly autoTraverseOffMeshLink?: boolean;
    /** How far above the ground the entity's own place is (default `0`). */
    readonly baseOffset?: f32;
    /** How near a corner of its path it comes before it turns to the next (default `0.5`). */
    readonly radius?: f32;
    /** How tall it is. It's put on ground up to four times as far off as this, and 8 meters at least (default `2`). */
    readonly height?: f32;
    /** The areas it walks, a bit each: `1 << 3` is area 3 (default `-1`, all of them). */
    readonly areaMask?: i32;
    /** How well it goes around other agents and obstacles (default `ObstacleAvoidanceType.HighQualityObstacleAvoidance`). */
    readonly obstacleAvoidanceType?: ObstacleAvoidanceType;
    /** Who steps aside: from `0`, which the others make way for, to `99`, which makes way for them (default `50`). */
    readonly avoidancePriority?: i32;
    /** Whether it moves the entity (default `true`). Off, simulated code moves it, by `nextPosition`. */
    readonly updatePosition?: boolean;
    /** Whether it turns the entity the way it walks (default `true`). */
    readonly updateRotation?: boolean;
    /** Whether it walks (default `true`). */
    readonly enabled?: boolean;
    /** Whether it stays where it is and keeps its path (default `false`). */
    readonly isStopped?: boolean;
    /** Where it goes as it's spawned, as `setDestination` sends it (default: nowhere). */
    readonly destination?: Vec3;
}
/** Walks its entity over the ground of the match, which `Navigation.setGround` lays, to where a simulated method sends it, and around the other agents and what's in the way. */
export declare class PurrNavMeshAgent implements PhysicsComponent<PurrNavMeshAgentOptions> {
    readonly [PHYSICS_COMPONENT] = "Navigation.Agent";
    readonly __override?: PurrNavMeshAgentOptions;
    /** The fastest it walks, in meters per second. */
    speed: f32;
    /** The fastest it turns, in degrees per second. */
    angularSpeed: f32;
    /** How fast it gains and loses speed, in meters per second each second. */
    acceleration: f32;
    /** With this much of its path left it begins to stop, so it comes to stand within it. */
    stoppingDistance: f32;
    /** Whether it slows down as it comes to the destination. */
    autoBraking: boolean;
    /** Whether it looks for another path by itself where an obstacle is on the one it has. Off, `isPathStale` says when to. */
    autoRepath: boolean;
    /**
     * Whether it crosses links by itself, at its `speed`. Off, it stops where one begins with `isOnOffMeshLink` true: simulated code moves its
     * entity to `currentOffMeshLinkData.endPos`, and then calls `completeOffMeshLink()`.
     */
    autoTraverseOffMeshLink: boolean;
    /** How far above the ground the entity's own place is. */
    baseOffset: f32;
    /** How near a corner of its path it comes before it turns to the next. */
    radius: f32;
    /** How tall it is. It's put on ground up to four times as far off as this, and 8 meters at least. */
    height: f32;
    /** The areas it walks, a bit each: `1 << 3` is area 3. */
    areaMask: i32;
    /** How well it goes around other agents and obstacles. */
    obstacleAvoidanceType: ObstacleAvoidanceType;
    /** Who steps aside: from `0`, which the others make way for, to `99`, which makes way for them. Set beyond these, it's kept at the nearest. */
    avoidancePriority: i32;
    /** Whether it moves the entity. Off, simulated code moves it, by `nextPosition`. */
    updatePosition: boolean;
    /** Whether it turns the entity the way it walks. */
    updateRotation: boolean;
    /** Whether it walks. Turned off, it forgets where it was going. */
    enabled: boolean;
    /** Whether it stays where it is and keeps its path. */
    isStopped: boolean;
    /** How fast it walks and where to. */
    velocity: Vec3;
    /** Where it's going: the point of the ground nearest what it was given, or as near that as its path comes. Where it stands with nowhere to go. */
    destination: Vec3;
    /** Where it moves the entity: on the ground, and `baseOffset` above it. Set, it's put on the ground nearest that and goes on from there. */
    nextPosition: Vec3;
    /** How fast it would walk, around the others, if it could gain speed at once. */
    readonly desiredVelocity: Vec3;
    /** Whether it has a path to walk. */
    readonly hasPath: boolean;
    /** Whether its path is still to be found. One it's asked for is found at once: this is true where an obstacle is on its path until it has another, a few ticks at most where many look for one, and of one that `spawn` gives a destination until the tick ends. */
    readonly pathPending: boolean;
    /** Whether obstacles have changed the ground since its path was found, so that the path is blocked or there may be a better one. */
    readonly isPathStale: boolean;
    /** Whether its path leads all the way, as near as can be walked, or nowhere. */
    readonly pathStatus: PathStatus;
    /** How far it has to go along its path. The largest `f32` (3.4e38) where no way leads there, or there's no ground under it. */
    readonly remainingDistance: f32;
    /** What's left of its path: where it stands, then each corner up to the end. Without a path, only where it stands. */
    readonly corners: Vec3[];
    /** Whether it stands on the match's ground. */
    readonly isOnNavMesh: boolean;
    /** The corner of its path it walks to now. */
    readonly steeringTarget: Vec3;
    /** Where its path ends. */
    readonly pathEndPosition: Vec3;
    /** Whether it's on a link. */
    readonly isOnOffMeshLink: boolean;
    /** The link it's on: `valid` is false where it's on none. */
    readonly currentOffMeshLinkData: OffMeshLinkData;
    /** The next link on its way: `valid` is false where there's none. */
    readonly nextOffMeshLinkData: OffMeshLinkData;
    constructor(options?: PurrNavMeshAgentOptions);
    /** Sends it to the point of the ground nearest `target`. False where no way leads there. Asked for the same place again, it goes on. */
    setDestination(_target: Vec3): boolean;
    /** Takes its path away, so it stops. */
    resetPath(): void;
    /** Puts it on the ground nearest `newPosition` at once, with no path. False where there's none. */
    warp(_newPosition: Vec3): boolean;
    /** Moves it by `offset` along the ground, as far as that goes. */
    move(_offset: Vec3): void;
    /** Says that it's over the link it's on: it stands at the other end and goes on from there. */
    completeOffMeshLink(): void;
    /** Lets others go into the link it's on, or not: that link's `activated`. */
    activateCurrentOffMeshLink(_activated: boolean): void;
}
//# sourceMappingURL=nav-agent.d.ts.map