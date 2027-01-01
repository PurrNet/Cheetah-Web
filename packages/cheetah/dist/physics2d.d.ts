import { PHYSICS_COMPONENT, type EntityHandle, type EntityTarget, type PhysicsComponent, type Simulated } from "./authoring.js";
import { Vec2, type f32, type i32 } from "./math.js";
import type { BodyType } from "./physics3d.js";
/**
 * 2D deterministic physics (Box2D). Lengths are meters, y up. With `purr({ pixels: true })` they are the page's pixels, y down:
 * 100 of them are a meter, and what you leave out is as large and as heavy as it is in meters.
 */
export declare namespace Physics2D {
    /** World gravity in meters/second² (default `(0, -10)`, and `(0, 1000)` in pixels). Read or write in simulated code. */
    let gravity: Vec2;
    /** Solver substeps per tick (default `4`). Read or write in simulated code. */
    let substeps: i32;
    /** Minimum closing speed (m/s) that emits `Physics2D.Hit` (default `1`, and `100` in pixels). Read or write in simulated code. */
    let hitSpeed: f32;
    /** Minimum closing speed (m/s) for restitution bounce (default `1`, and `100` in pixels). Read or write in simulated code. */
    let bounceSpeed: f32;
    /** Whether resting bodies fall asleep (default `true`). Read or write in simulated code. */
    let sleeping: boolean;
    /** The fastest any body spins, in radians/second. Below 0 for no limit (default `-1`). Read or write in simulated code. */
    let maxSpin: f32;
    /** What `new Physics2D.Body()` takes. */
    interface BodyOptions {
        /**
         * `"dynamic"` is moved by physics, `"kinematic"` only by code, and `"static"` never moves (default
         * `"dynamic"`).
         */
        readonly type?: BodyType;
        /** Where it is in the world (default `Vec2.zero`). */
        readonly position?: Vec2;
        /** How far it is turned, in radians (default `0`). */
        readonly angle?: f32;
        /** How fast it moves, in meters/second (default `Vec2.zero`). */
        readonly velocity?: Vec2;
        /** How fast it turns, in radians/second (default `0`). */
        readonly spin?: f32;
        /** How much of the gravity pulls it (default `1`): 0 is none, 2 is twice as much. */
        readonly gravityScale?: f32;
        /** How quickly it slows down by itself (default `0`): 0 is not at all. */
        readonly linearDamping?: f32;
        /** How quickly its turning slows down by itself (default `0`): 0 is not at all. */
        readonly angularDamping?: f32;
        /** It falls asleep once it's slower than this for a while, in meters/second (default `0.05`). */
        readonly sleepSpeed?: f32;
        /** Whether it never turns (default `false`). */
        readonly fixedRotation?: boolean;
        /** Keeps something small and fast from passing through a thin body between two ticks (default `false`). */
        readonly bullet?: boolean;
        /** Whether it is at rest, and left out of the physics until something wakes it (default `false`). */
        readonly asleep?: boolean;
        /**
         * Keeps where it was, so a query with `rewind` can hit it where a player saw it (default `false`). Needs
         * `purr({ maxRewind })`.
         */
        readonly rewind?: boolean;
        /** Whether it never moves along x (default `false`). */
        readonly lockPositionX?: boolean;
        /** Whether it never moves along y (default `false`). */
        readonly lockPositionY?: boolean;
        /**
         * Whether it is out of the physics (default `false`): nothing collides with it and nothing moves it. It keeps
         * its speed for when it is back.
         */
        readonly paused?: boolean;
        /** Collision layer bitmask this body belongs to (default `1`). */
        readonly layer?: i32;
        /** Layers this body collides with and can be found by queries from (default `-1`, all). `0` also hides it from raycasts and overlaps. */
        readonly mask?: i32;
        /**
         * Bodies of the same group above 0 always collide, and those of the same group below 0 never do, whatever their
         * layers (default `0`). 0 is no group.
         */
        readonly group?: i32;
    }
    /** A 2D rigid body (`Box2D.Body`). */
    class Body implements PhysicsComponent<BodyOptions> {
        readonly [PHYSICS_COMPONENT] = "Box2D.Body";
        readonly __override?: BodyOptions;
        /** `"dynamic"` is moved by physics, `"kinematic"` only by code, and `"static"` never moves. */
        type: BodyType;
        /** Where it is in the world. */
        position: Vec2;
        /** How far it is turned, in radians. */
        angle: f32;
        /** How fast it moves, in meters/second. */
        velocity: Vec2;
        /** How fast it turns, in radians/second. */
        spin: f32;
        /** A push given once, in the next step, in newton seconds. Add to it. */
        impulse: Vec2;
        /** A push that turns it, given once, in the next step. Add to it. */
        turn: f32;
        /** How much of the gravity pulls it: 0 is none, 2 is twice as much. */
        gravityScale: f32;
        /** How quickly it slows down by itself: 0 is not at all. */
        linearDamping: f32;
        /** How quickly its turning slows down by itself: 0 is not at all. */
        angularDamping: f32;
        /** It falls asleep once it's slower than this for a while, in meters/second. */
        sleepSpeed: f32;
        /** Whether it never turns. */
        fixedRotation: boolean;
        /** Keeps something small and fast from passing through a thin body between two ticks. */
        bullet: boolean;
        /** Whether it is at rest, and left out of the physics until something wakes it. */
        asleep: boolean;
        /**
         * Keeps where it was, so a query with `rewind` can hit it where a player saw it. Needs `purr({ maxRewind })`.
         */
        rewind: boolean;
        /** Whether it never moves along x. */
        lockPositionX: boolean;
        /** Whether it never moves along y. */
        lockPositionY: boolean;
        /**
         * Whether it is out of the physics: nothing collides with it and nothing moves it. It keeps its speed for when
         * it is back.
         */
        paused: boolean;
        /** The layers it's on, as bits. */
        layer: i32;
        /** The layers it collides with, as bits. `-1` is all of them. */
        mask: i32;
        /**
         * Bodies of the same group above 0 always collide, and those of the same group below 0 never do, whatever their
         * layers. 0 is no group.
         */
        group: i32;
        constructor(options?: BodyOptions);
    }
    /** What `new Physics2D.BoxCollider()` takes. */
    interface BoxColliderOptions {
        /** Full width and height in meters (not half-extents). */
        readonly size?: Vec2;
        /** Its center, from the entity's position (default `Vec2.zero`). */
        readonly offset?: Vec2;
        /** How heavy it is for its size, in kilograms per square meter (default `1`). */
        readonly density?: f32;
        /** How much it holds what slides on it (default `0.6`): 0 is ice. */
        readonly friction?: f32;
        /** How much it bounces (default `0`): 0 is not at all, 1 is as high as it fell from. */
        readonly bounce?: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it (default `false`). */
        readonly trigger?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 2D box collider (`Box2D.Box`). */
    class BoxCollider implements PhysicsComponent<BoxColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box2D.Box";
        readonly __override?: BoxColliderOptions;
        /** Full width and height in meters (not half-extents). */
        size: Vec2;
        /** Its center, from the entity's position. */
        offset: Vec2;
        /** How heavy it is for its size, in kilograms per square meter. */
        density: f32;
        /** How much it holds what slides on it: 0 is ice. */
        friction: f32;
        /** How much it bounces: 0 is not at all, 1 is as high as it fell from. */
        bounce: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it. */
        trigger: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight. */
        enabled: boolean;
        constructor(options?: BoxColliderOptions);
    }
    /** What `new Physics2D.CircleCollider()` takes. */
    interface CircleColliderOptions {
        /** Radius in meters (default `0.5`). */
        readonly radius?: f32;
        /** Its center, from the entity's position (default `Vec2.zero`). */
        readonly offset?: Vec2;
        /** How heavy it is for its size, in kilograms per square meter (default `1`). */
        readonly density?: f32;
        /** How much it holds what slides on it (default `0.6`): 0 is ice. */
        readonly friction?: f32;
        /** How much it bounces (default `0`): 0 is not at all, 1 is as high as it fell from. */
        readonly bounce?: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it (default `false`). */
        readonly trigger?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 2D circle collider (`Box2D.Circle`). */
    class CircleCollider implements PhysicsComponent<CircleColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box2D.Circle";
        readonly __override?: CircleColliderOptions;
        /** Radius in meters. */
        radius: f32;
        /** Its center, from the entity's position. */
        offset: Vec2;
        /** How heavy it is for its size, in kilograms per square meter. */
        density: f32;
        /** How much it holds what slides on it: 0 is ice. */
        friction: f32;
        /** How much it bounces: 0 is not at all, 1 is as high as it fell from. */
        bounce: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it. */
        trigger: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight. */
        enabled: boolean;
        constructor(options?: CircleColliderOptions);
    }
    /** What `new Physics2D.CapsuleCollider()` takes. */
    interface CapsuleColliderOptions {
        /** The middle of one round end, from the entity's position (default `new Vec2(0, -0.5)`). */
        readonly a?: Vec2;
        /** The middle of the other round end, from the entity's position (default `new Vec2(0, 0.5)`). */
        readonly b?: Vec2;
        /** Radius in meters (default `0.5`). */
        readonly radius?: f32;
        /** How heavy it is for its size, in kilograms per square meter (default `1`). */
        readonly density?: f32;
        /** How much it holds what slides on it (default `0.6`): 0 is ice. */
        readonly friction?: f32;
        /** How much it bounces (default `0`): 0 is not at all, 1 is as high as it fell from. */
        readonly bounce?: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it (default `false`). */
        readonly trigger?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 2D capsule collider (`Box2D.Capsule`). */
    class CapsuleCollider implements PhysicsComponent<CapsuleColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box2D.Capsule";
        readonly __override?: CapsuleColliderOptions;
        /** The middle of one round end, from the entity's position. */
        a: Vec2;
        /** The middle of the other round end, from the entity's position. */
        b: Vec2;
        /** Radius in meters. */
        radius: f32;
        /** How heavy it is for its size, in kilograms per square meter. */
        density: f32;
        /** How much it holds what slides on it: 0 is ice. */
        friction: f32;
        /** How much it bounces: 0 is not at all, 1 is as high as it fell from. */
        bounce: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it. */
        trigger: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight. */
        enabled: boolean;
        constructor(options?: CapsuleColliderOptions);
    }
    /** What `new Physics2D.PolygonCollider()` takes. */
    interface PolygonColliderOptions {
        /** Its corners, 3 to 8 of them, from the entity's position. */
        readonly points?: readonly Vec2[];
        /** How much its corners are rounded, in meters, which makes it that much bigger (default `0`). */
        readonly radius?: f32;
        /** How heavy it is for its size, in kilograms per square meter (default `1`). */
        readonly density?: f32;
        /** How much it holds what slides on it (default `0.6`): 0 is ice. */
        readonly friction?: f32;
        /** How much it bounces (default `0`): 0 is not at all, 1 is as high as it fell from. */
        readonly bounce?: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it (default `false`). */
        readonly trigger?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 2D convex polygon collider (`Box2D.Polygon`, up to 8 vertices). */
    class PolygonCollider implements PhysicsComponent<PolygonColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box2D.Polygon";
        readonly __override?: PolygonColliderOptions;
        /** Its corners, 3 to 8 of them, from the entity's position. */
        points: Vec2[];
        /** How much its corners are rounded, in meters, which makes it that much bigger. */
        radius: f32;
        /** How heavy it is for its size, in kilograms per square meter. */
        density: f32;
        /** How much it holds what slides on it: 0 is ice. */
        friction: f32;
        /** How much it bounces: 0 is not at all, 1 is as high as it fell from. */
        bounce: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it. */
        trigger: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight. */
        enabled: boolean;
        constructor(options?: PolygonColliderOptions);
    }
    /** What `new Physics2D.SegmentCollider()` takes. */
    interface SegmentColliderOptions {
        /** One end, from the entity's position (default `new Vec2(-0.5, 0)`). */
        readonly a?: Vec2;
        /** The other end, from the entity's position (default `new Vec2(0.5, 0)`). */
        readonly b?: Vec2;
        /** How much it holds what slides on it (default `0.6`): 0 is ice. */
        readonly friction?: f32;
        /** How much it bounces (default `0`): 0 is not at all, 1 is as high as it fell from. */
        readonly bounce?: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it (default `false`). */
        readonly trigger?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 2D line segment collider (`Box2D.Segment`). */
    class SegmentCollider implements PhysicsComponent<SegmentColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box2D.Segment";
        readonly __override?: SegmentColliderOptions;
        /** One end, from the entity's position. */
        a: Vec2;
        /** The other end, from the entity's position. */
        b: Vec2;
        /** How much it holds what slides on it: 0 is ice. */
        friction: f32;
        /** How much it bounces: 0 is not at all, 1 is as high as it fell from. */
        bounce: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it. */
        trigger: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight. */
        enabled: boolean;
        constructor(options?: SegmentColliderOptions);
    }
    /** What `new Physics2D.ChainCollider()` takes. */
    interface ChainColliderOptions {
        /**
         * The points it goes through, from the entity's position. It stops only what comes from the right of its way,
         * which in pixels, y down, is its left on the page.
         */
        readonly points?: readonly Vec2[];
        /** How much it holds what slides on it (default `0.6`): 0 is ice. */
        readonly friction?: f32;
        /** How much it bounces (default `0`): 0 is not at all, 1 is as high as it fell from. */
        readonly bounce?: f32;
        /** Whether the last point leads back to the first (default `false`). */
        readonly loop?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 2D one-sided chain collider (`Box2D.Chain`). */
    class ChainCollider implements PhysicsComponent<ChainColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box2D.Chain";
        readonly __override?: ChainColliderOptions;
        /**
         * The points it goes through, from the entity's position. It stops only what comes from the right of its way,
         * which in pixels, y down, is its left on the page.
         */
        points: Vec2[];
        /** How much it holds what slides on it: 0 is ice. */
        friction: f32;
        /** How much it bounces: 0 is not at all, 1 is as high as it fell from. */
        bounce: f32;
        /** Whether the last point leads back to the first. */
        loop: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight. */
        enabled: boolean;
        constructor(options?: ChainColliderOptions);
    }
    /** What `new Physics2D.TilemapCollider()` takes. */
    interface TilemapColliderOptions {
        /** How many tiles there are along x. */
        readonly columns: i32;
        /** How many tiles there are along y. */
        readonly rows: i32;
        /** The size of a tile in meters. */
        readonly tileSize: Vec2;
        /** Left out where the match's own code builds every tile, with `setSolid`. */
        readonly solid?: readonly (boolean | number)[];
        /** The lowest corner of cell `(0, 0)`, from the entity's position (default `Vec2.zero`). */
        readonly offset?: Vec2;
        /** How much it holds what slides on it (default `0.6`): 0 is ice. */
        readonly friction?: f32;
        /** How much it bounces (default `0`): 0 is not at all, 1 is as high as it fell from. */
        readonly bounce?: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it (default `false`). */
        readonly trigger?: boolean;
        /** Off, nothing of the match meets the tiles, and no query finds them (default `true`). */
        readonly enabled?: boolean;
    }
    /**
     * A grid of solid tiles, merged at build time: a body slides over them with no seam to catch on. Cell `(col, row)` is at index
     * `row * columns + col`, with its lowest corner at `offset + (col, row) * tileSize`. `setSolid` changes one as the match
     * runs, and `enabled` turns them all off and on.
     */
    class TilemapCollider implements PhysicsComponent<Pick<TilemapColliderOptions, "enabled">> {
        readonly [PHYSICS_COMPONENT] = "Box2D.Tilemap";
        readonly __override?: Pick<TilemapColliderOptions, "enabled">;
        /** How many tiles there are along x. */
        readonly columns: i32;
        /** How many tiles there are along y. */
        readonly rows: i32;
        /** The size of a tile in meters. */
        readonly tileSize: Vec2;
        /** Its tiles as `defineEntity` has them. `isSolid` says what's there now. */
        readonly solid: readonly (boolean | number)[];
        /** The lowest corner of cell `(0, 0)`, from the entity's position. */
        readonly offset: Vec2;
        /** How much it holds what slides on it: 0 is ice. */
        readonly friction: f32;
        /** How much it bounces: 0 is not at all, 1 is as high as it fell from. */
        readonly bounce: f32;
        /** Bodies pass through it, and `Touched` and `Parted` say which are in it. */
        readonly trigger: boolean;
        /** Off, nothing of the match meets the tiles, and no query finds them. */
        enabled: boolean;
        constructor(options: TilemapColliderOptions);
        /** Whether the tile at a cell is solid now: in simulated code, a `@view` or the page. False outside the grid. */
        isSolid(col: i32, row: i32): boolean;
        /** Makes the tile at a cell solid, or takes it away, for every player: in simulated code. What's outside the grid stays empty. */
        setSolid(_col: i32, _row: i32, _solid: boolean): void;
    }
    /** Shapes supported by 2D `cast` and `castAll` queries. */
    type CastShape = BoxCollider | CircleCollider | CapsuleCollider | PolygonCollider | SegmentCollider;
    /** Shapes supported by 2D `overlap` queries. */
    type OverlapShape = BoxCollider | CircleCollider | CapsuleCollider | PolygonCollider;
    /** Two 2D bodies started touching (or entered a trigger). Heard with `@on(Physics2D.Touched)`. */
    class Touched {
        /** The other entity, or `null` if it is gone. */
        readonly other: Simulated | null;
        /** Which of this entity's colliders touched, where it has several. */
        readonly part: Simulated | null;
        /** Which of the other's colliders touched, where it has several. */
        readonly otherPart: Simulated | null;
        /** Whether one of the two is a trigger. */
        readonly trigger: boolean;
    }
    /** Two 2D bodies stopped touching (or left a trigger). Heard with `@on(Physics2D.Parted)`. */
    class Parted {
        /** The other entity, or `null` if it is gone. */
        readonly other: Simulated | null;
        /** Which of this entity's colliders touched, where it has several. */
        readonly part: Simulated | null;
        /** Which of the other's colliders touched, where it has several. */
        readonly otherPart: Simulated | null;
        /** Whether one of the two is a trigger. */
        readonly trigger: boolean;
    }
    /** Two 2D bodies collided faster than `Physics2D.hitSpeed`. Heard with `@on(Physics2D.Hit)`. */
    class Hit {
        /** The other entity, or `null` if it is gone. */
        readonly other: Simulated | null;
        /** Which of this entity's colliders touched, where it has several. */
        readonly part: Simulated | null;
        /** Which of the other's colliders touched, where it has several. */
        readonly otherPart: Simulated | null;
        /** Where they met, in the world. */
        readonly point: Vec2;
        /** The way from this entity into the other. */
        readonly normal: Vec2;
        /** How fast they came together, in meters/second. */
        readonly speed: f32;
    }
    /** Result of a 2D raycast or shape cast (`Box2D.RayHit`). */
    interface RayHit {
        /** The entity that was hit. */
        readonly entity: Simulated | null;
        /** Which of its colliders was hit, where it has several. */
        readonly part: Simulated | null;
        /** Where it was hit, in the world. */
        readonly point: Vec2;
        /** The way the surface faces there. */
        readonly normal: Vec2;
        /** How far along the way it was hit: 0 is at the start, 1 at the end. */
        readonly fraction: f32;
    }
    /** What a raycast may hit. */
    interface QueryOptions {
        /** An entity to pass through, like the one that shoots. */
        readonly ignore?: EntityTarget | null;
        /** Also hit triggers (default `false`). */
        readonly includeSensors?: boolean;
        /** The layers the query is on, which a body's `mask` must have one of (default `-1`: a body's `mask` isn't asked). */
        readonly category?: i32;
        /** Body `layer` bits this query can hit (default `-1`, all layers). */
        readonly mask?: i32;
        /** Test against where colliders were on the owning player's screen. Needs `purr({ maxRewind })`. */
        readonly rewind?: boolean;
    }
    /** What a shape that is cast may hit, and how it is turned. */
    interface CastOptions extends QueryOptions {
        /** How far the shape is turned, in radians. */
        readonly angle?: f32;
        /**
         * Grows a box's, a polygon's or a segment's outline by this much where the hit's `point` is told (default `0`; Unity
         * has `0.01`). With one, a shape cast from where a body is also goes along what the body rests on without meeting it,
         * and one that starts in a collider has the way out as its `normal`.
         */
        readonly skin?: f32;
    }
    /** Where a body is swept from, and what it may hit. */
    interface SweepOptions {
        /** Where the body starts: where it is, if left out. */
        readonly from?: Vec2;
        /** How the body is turned: as it is, if left out. */
        readonly angle?: f32;
        /** Also hit triggers (default `false`). */
        readonly includeSensors?: boolean;
        /** Also hit what the body overlaps or touches where it starts, with a `fraction` of 0 and no normal. */
        readonly includeStart?: boolean;
        /** With `category` or `mask`, every shape uses this filter in place of its own layers. */
        readonly category?: i32;
        /** Body `layer` bits this sweep can hit. */
        readonly mask?: i32;
    }
    /** How the shape is turned, and what it may find. */
    interface OverlapOptions {
        /** How far the shape is turned, in radians. */
        readonly angle?: f32;
        /** Also hit triggers (default `false`). */
        readonly includeSensors?: boolean;
        /** The layers the query is on, which a body's `mask` must have one of (default `-1`: a body's `mask` isn't asked). */
        readonly category?: i32;
        /** Body `layer` bits this query can hit (default `-1`, all layers). */
        readonly mask?: i32;
        /** Test against where colliders were on the owning player's screen. Needs `purr({ maxRewind })`. */
        readonly rewind?: boolean;
    }
    /** What a point may find. */
    interface OverlapPointOptions {
        /** Also hit triggers (default `false`). */
        readonly includeSensors?: boolean;
        /**
         * The layers the query is on, which a body's `mask` must have one of (default `-1`: a body's `mask` isn't
         * asked).
         */
        readonly category?: i32;
        /** Body `layer` bits this query can hit (default `-1`, all layers). */
        readonly mask?: i32;
        /** Test against where colliders were on the owning player's screen. Needs `purr({ maxRewind })`. */
        readonly rewind?: boolean;
    }
    /** Casts a 2D ray from `from` to `to`, returning the first hit or `null`. Only in simulated code. */
    function raycast(_from: Vec2, _to: Vec2, _options?: QueryOptions): RayHit | null;
    /** Casts a 2D ray from `from` to `to`, returning all hits nearest-first. Only in simulated code. */
    function raycastAll(_from: Vec2, _to: Vec2, _options?: QueryOptions): RayHit[];
    /** Sweeps a 2D shape from `from` to `to`, returning the first hit or `null`. Only in simulated code. */
    function cast(_shape: CastShape, _from: Vec2, _to: Vec2, _options?: CastOptions): RayHit | null;
    /** Sweeps a 2D shape from `from` to `to`, returning all hits nearest-first. Only in simulated code. */
    function castAll(_shape: CastShape, _from: Vec2, _to: Vec2, _options?: CastOptions): RayHit[];
    /**
     * What a body would hit if it moved along `way`, without moving it: the first hit or `null`. Every collider of the body
     * is swept and hits what it collides with. What the body overlaps or touches at the start is skipped. Only in simulated code.
     */
    function sweep(_body: EntityTarget, _way: Vec2, _options?: SweepOptions): RayHit | null;
    /** What a body would hit if it moved along `way`, without moving it: all hits, nearest-first, one for each of the body's colliders that hits. Only in simulated code. */
    function sweepAll(_body: EntityTarget, _way: Vec2, _options?: SweepOptions): RayHit[];
    /** Returns every entity whose body overlaps `shape` at `at`. Only in simulated code. */
    function overlap(_shape: OverlapShape, _at: Vec2, _options?: OverlapOptions): Simulated[];
    /** Returns every entity whose body contains the point `at`. Only in simulated code. */
    function overlapPoint(_at: Vec2, _options?: OverlapPointOptions): Simulated[];
    /** Returns every entity currently inside `sensor`'s sensor shapes. Only in simulated code. */
    function inside(_sensor: EntityTarget): Simulated[];
    /** What every joint takes. */
    interface JointOptions {
        /** Where the joint holds `a`, in that body's own space (default `Vec2.zero`). */
        readonly anchorA?: Vec2;
        /** Where the joint holds `b`, in that body's own space (default `Vec2.zero`). */
        readonly anchorB?: Vec2;
        /** How far the joint is turned on `a`, in radians (default `0`). */
        readonly angleA?: f32;
        /** How far the joint is turned on `b`, in radians (default `0`). */
        readonly angleB?: f32;
        /** How stiffly the joint holds, in hertz (default `60`). Rarely needs a change. */
        readonly constraintHertz?: f32;
        /** How quickly the joint settles after a pull (default `2`). Rarely needs a change. */
        readonly constraintDampingRatio?: f32;
        /** Off, the joint holds nothing (default `true`). */
        readonly enabled?: boolean;
        /** Whether the two bodies collide with each other (default `false`). */
        readonly collideConnected?: boolean;
    }
    /** What `distanceJoint` takes. */
    interface DistanceJointOptions extends JointOptions {
        /** How far apart the two anchors are kept, in meters (default `1`). */
        readonly length?: f32;
        /**
         * The most the spring pulls the bodies together with, in newtons, as a number below 0. No limit if left out.
         */
        readonly lowerSpringForce?: f32;
        /** The most the spring pushes the bodies apart with, in newtons. No limit if left out. */
        readonly upperSpringForce?: f32;
        /** Spring stiffness in Hz. Turns the spring on unless `enableSpring` is `false`. */
        readonly hertz?: f32;
        /** Spring damping ratio (`0` = undamped, `1` = critically damped). */
        readonly dampingRatio?: f32;
        /** The nearest the anchors may come, in meters, with `enableLimit` (default `0`). */
        readonly minLength?: f32;
        /** The farthest the anchors may go, in meters, with `enableLimit`. No limit if left out. */
        readonly maxLength?: f32;
        /** The most the motor pushes with, in newtons (default `0`). */
        readonly maxMotorForce?: f32;
        /** How fast the motor moves the anchors apart, in meters/second (default `0`). */
        readonly motorSpeed?: f32;
        /** Turns the spring on. Default: `true` when `hertz` is set. */
        readonly enableSpring?: boolean;
        /** Turns the limits on (default `false`). */
        readonly enableLimit?: boolean;
        /** Turns the motor on (default `false`). */
        readonly enableMotor?: boolean;
    }
    /** What `hingeJoint` takes. */
    interface HingeJointOptions extends JointOptions {
        /** The angle the spring turns to, in radians (default `0`). */
        readonly targetAngle?: f32;
        /** How stiff the spring is, in hertz (default `0`). Turns the spring on unless `enableSpring` is `false`. */
        readonly hertz?: f32;
        /** How quickly the spring stops swinging (default `0`): 0 is never, 1 is without swinging back. */
        readonly dampingRatio?: f32;
        /** The lowest angle, in radians, with `enableLimit` (default `0`). */
        readonly lowerAngle?: f32;
        /** The highest angle, in radians, with `enableLimit` (default `0`). */
        readonly upperAngle?: f32;
        /** The most the motor turns with, in newton meters (default `0`). */
        readonly maxMotorTorque?: f32;
        /** How fast the motor turns `b`, in radians/second (default `0`). */
        readonly motorSpeed?: f32;
        /** Turns the spring on. Default: `true` when `hertz` is set. */
        readonly enableSpring?: boolean;
        /** Turns the limits on (default `false`). */
        readonly enableLimit?: boolean;
        /** Turns the motor on (default `false`). */
        readonly enableMotor?: boolean;
    }
    /** What `sliderJoint` takes. */
    interface SliderJointOptions extends JointOptions {
        /** How stiff the spring is, in hertz (default `0`). Turns the spring on unless `enableSpring` is `false`. */
        readonly hertz?: f32;
        /** How quickly the spring stops swinging (default `0`): 0 is never, 1 is without swinging back. */
        readonly dampingRatio?: f32;
        /** Where along its way the spring moves `b` to, in meters (default `0`). */
        readonly targetTranslation?: f32;
        /** The farthest back `b` may slide, in meters, with `enableLimit` (default `0`). */
        readonly lowerTranslation?: f32;
        /** The farthest on `b` may slide, in meters, with `enableLimit` (default `0`). */
        readonly upperTranslation?: f32;
        /** The most the motor pushes with, in newtons (default `0`). */
        readonly maxMotorForce?: f32;
        /** How fast the motor slides `b` along, in meters/second (default `0`). */
        readonly motorSpeed?: f32;
        /** Turns the spring on. Default: `true` when `hertz` is set. */
        readonly enableSpring?: boolean;
        /** Turns the limits on (default `false`). */
        readonly enableLimit?: boolean;
        /** Turns the motor on (default `false`). */
        readonly enableMotor?: boolean;
    }
    /** What `fixedJoint` takes. */
    interface FixedJointOptions extends JointOptions {
        /** How stiffly it holds the two in place, in hertz (default `0`): 0 is as stiffly as it can. */
        readonly linearHertz?: f32;
        /** How stiffly it keeps the two from turning, in hertz (default `0`): 0 is as stiffly as it can. */
        readonly angularHertz?: f32;
        /** How quickly it settles after a push (default `0`): 1 is without swinging back. */
        readonly linearDampingRatio?: f32;
        /** How quickly it settles after a turn (default `0`): 1 is without swinging back. */
        readonly angularDampingRatio?: f32;
    }
    /** What `wheelJoint` takes. */
    interface WheelJointOptions extends JointOptions {
        /** How stiff the suspension is, in hertz (default `1`). */
        readonly hertz?: f32;
        /** How quickly the spring stops swinging (default `0.7`): 0 is never, 1 is without swinging back. */
        readonly dampingRatio?: f32;
        /** The farthest back `b` may slide, in meters, with `enableLimit` (default `0`). */
        readonly lowerTranslation?: f32;
        /** The farthest on `b` may slide, in meters, with `enableLimit` (default `0`). */
        readonly upperTranslation?: f32;
        /** The most the motor turns with, in newton meters (default `0`). */
        readonly maxMotorTorque?: f32;
        /** How fast the motor turns the wheel, in radians/second (default `0`). */
        readonly motorSpeed?: f32;
        /** Turns the suspension on (default `true`). */
        readonly enableSpring?: boolean;
        /** Turns the limits on (default `false`). */
        readonly enableLimit?: boolean;
        /** Turns the motor on (default `false`). */
        readonly enableMotor?: boolean;
    }
    /** What `motorJoint` takes. */
    interface MotorJointOptions extends JointOptions {
        /** How fast it moves `b`, seen from `a`, in meters/second (default `Vec2.zero`). */
        readonly linearVelocity?: Vec2;
        /** How fast it turns `b`, seen from `a`, in radians/second (default `0`). */
        readonly angularVelocity?: f32;
        /** The most it moves `b` with to reach `linearVelocity`, in newtons (default `0`). */
        readonly maxVelocityForce?: f32;
        /** The most it turns `b` with to reach `angularVelocity`, in newton meters (default `0`). */
        readonly maxVelocityTorque?: f32;
        /** How stiffly a spring pulls the two anchors together, in hertz (default `0`). */
        readonly linearHertz?: f32;
        /** How quickly that spring stops swinging (default `0`): 0 is never, 1 is without swinging back. */
        readonly linearDampingRatio?: f32;
        /** The most that spring pulls with, in newtons (default `0`). */
        readonly maxSpringForce?: f32;
        /** How stiffly a spring turns `b` as `a` is turned, in hertz (default `0`). */
        readonly angularHertz?: f32;
        /** How quickly that spring stops swinging (default `0`): 0 is never, 1 is without swinging back. */
        readonly angularDampingRatio?: f32;
        /** The most that spring turns with, in newton meters (default `0`). */
        readonly maxSpringTorque?: f32;
    }
    /** What `ignoreCollision` takes. */
    interface IgnoreCollisionOptions extends JointOptions {
    }
    /** Spawns a 2D distance joint between bodies `a` and `b`. Only in simulated code. */
    function distanceJoint(_a: EntityTarget, _b: EntityTarget, _options?: DistanceJointOptions): EntityHandle;
    /** Spawns a 2D hinge joint between bodies `a` and `b`. Only in simulated code. */
    function hingeJoint(_a: EntityTarget, _b: EntityTarget, _options?: HingeJointOptions): EntityHandle;
    /** Spawns a 2D slider joint between bodies `a` and `b`. Only in simulated code. */
    function sliderJoint(_a: EntityTarget, _b: EntityTarget, _options?: SliderJointOptions): EntityHandle;
    /** Spawns a 2D fixed joint between bodies `a` and `b`. Only in simulated code. */
    function fixedJoint(_a: EntityTarget, _b: EntityTarget, _options?: FixedJointOptions): EntityHandle;
    /** Spawns a 2D wheel joint between bodies `a` and `b`. Only in simulated code. */
    function wheelJoint(_a: EntityTarget, _b: EntityTarget, _options?: WheelJointOptions): EntityHandle;
    /** Spawns a 2D motor joint between bodies `a` and `b`. Only in simulated code. */
    function motorJoint(_a: EntityTarget, _b: EntityTarget, _options?: MotorJointOptions): EntityHandle;
    /** Disables collision between bodies `a` and `b`. Only in simulated code. */
    function ignoreCollision(_a: EntityTarget, _b: EntityTarget, _options?: IgnoreCollisionOptions): EntityHandle;
}
//# sourceMappingURL=physics2d.d.ts.map