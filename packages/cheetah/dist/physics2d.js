// 2D physics (Box2D) surface for simulated TypeScript (packages/box2d/box2d.purr).
// Mirrors Physics3D identically for 2D worlds.
import { PHYSICS_COMPONENT, } from "./authoring.js";
import { Vec2 } from "./math.js";
import { simulatedOnly } from "./simulated-only.js";
/** 2D deterministic physics (Box2D). */
export var Physics2D;
(function (Physics2D) {
    /** World gravity in meters/second² (default `(0, -10)`). Read or write in simulated code. */
    Physics2D.gravity = new Vec2(0, -10);
    /** Solver substeps per tick (default `4`). Read or write in simulated code. */
    Physics2D.substeps = 4;
    /** Minimum closing speed (m/s) that emits `Physics2D.Hit` (default `1`). Read or write in simulated code. */
    Physics2D.hitSpeed = 1;
    /** Minimum closing speed (m/s) for restitution bounce (default `1`). Read or write in simulated code. */
    Physics2D.bounceSpeed = 1;
    /** Whether resting bodies fall asleep (default `true`). Read or write in simulated code. */
    Physics2D.sleeping = true;
    /** A 2D rigid body (`Box2D.Body`). */
    class Body {
        [PHYSICS_COMPONENT] = "Box2D.Body";
        type;
        position;
        angle;
        velocity;
        spin;
        impulse;
        turn;
        gravityScale;
        linearDamping;
        angularDamping;
        sleepSpeed;
        fixedRotation;
        bullet;
        asleep;
        rewind;
        lockPositionX;
        lockPositionY;
        paused;
        layer;
        mask;
        group;
        constructor(options = {}) {
            this.type = options.type ?? "dynamic";
            this.position = options.position ?? Vec2.zero;
            this.angle = options.angle ?? 0;
            this.velocity = options.velocity ?? Vec2.zero;
            this.spin = options.spin ?? 0;
            this.impulse = Vec2.zero;
            this.turn = 0;
            this.gravityScale = options.gravityScale ?? 1;
            this.linearDamping = options.linearDamping ?? 0;
            this.angularDamping = options.angularDamping ?? 0;
            this.sleepSpeed = options.sleepSpeed ?? 0.05;
            this.fixedRotation = options.fixedRotation ?? false;
            this.bullet = options.bullet ?? false;
            this.asleep = options.asleep ?? false;
            this.rewind = options.rewind ?? false;
            this.lockPositionX = options.lockPositionX ?? false;
            this.lockPositionY = options.lockPositionY ?? false;
            this.paused = options.paused ?? false;
            this.layer = options.layer ?? 1;
            this.mask = options.mask ?? -1;
            this.group = options.group ?? 0;
        }
    }
    Physics2D.Body = Body;
    /** A 2D box collider (`Box2D.Box`). */
    class BoxCollider {
        [PHYSICS_COMPONENT] = "Box2D.Box";
        size;
        offset;
        density;
        friction;
        bounce;
        trigger;
        enabled;
        constructor(options = {}) {
            this.size = options.size ?? Vec2.one;
            this.offset = options.offset ?? Vec2.zero;
            this.density = options.density ?? 1;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics2D.BoxCollider = BoxCollider;
    /** A 2D circle collider (`Box2D.Circle`). */
    class CircleCollider {
        [PHYSICS_COMPONENT] = "Box2D.Circle";
        radius;
        offset;
        density;
        friction;
        bounce;
        trigger;
        enabled;
        constructor(options = {}) {
            this.radius = options.radius ?? 0.5;
            this.offset = options.offset ?? Vec2.zero;
            this.density = options.density ?? 1;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics2D.CircleCollider = CircleCollider;
    /** A 2D capsule collider (`Box2D.Capsule`). */
    class CapsuleCollider {
        [PHYSICS_COMPONENT] = "Box2D.Capsule";
        a;
        b;
        radius;
        density;
        friction;
        bounce;
        trigger;
        enabled;
        constructor(options = {}) {
            this.a = options.a ?? new Vec2(0, -0.5);
            this.b = options.b ?? new Vec2(0, 0.5);
            this.radius = options.radius ?? 0.5;
            this.density = options.density ?? 1;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics2D.CapsuleCollider = CapsuleCollider;
    /** A 2D convex polygon collider (`Box2D.Polygon`, up to 8 vertices). */
    class PolygonCollider {
        [PHYSICS_COMPONENT] = "Box2D.Polygon";
        points;
        radius;
        density;
        friction;
        bounce;
        trigger;
        enabled;
        constructor(options = {}) {
            this.points = [...(options.points ?? [])];
            this.radius = options.radius ?? 0;
            this.density = options.density ?? 1;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics2D.PolygonCollider = PolygonCollider;
    /** A 2D line segment collider (`Box2D.Segment`). */
    class SegmentCollider {
        [PHYSICS_COMPONENT] = "Box2D.Segment";
        a;
        b;
        friction;
        bounce;
        trigger;
        enabled;
        constructor(options = {}) {
            this.a = options.a ?? new Vec2(-0.5, 0);
            this.b = options.b ?? new Vec2(0.5, 0);
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics2D.SegmentCollider = SegmentCollider;
    /** A 2D one-sided chain collider (`Box2D.Chain`). */
    class ChainCollider {
        [PHYSICS_COMPONENT] = "Box2D.Chain";
        points;
        friction;
        bounce;
        loop;
        enabled;
        constructor(options = {}) {
            this.points = [...(options.points ?? [])];
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.loop = options.loop ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics2D.ChainCollider = ChainCollider;
    /**
     * A grid of solid tiles, merged at build time: a body slides over them with no seam to catch on. Cell `(col, row)` is at index
     * `row * columns + col`, with its lowest corner at `offset + (col, row) * tileSize`. The tiles are the same for as long
     * as the entity is there; `enabled` turns them all off and on.
     */
    class TilemapCollider {
        [PHYSICS_COMPONENT] = "Box2D.Tilemap";
        columns;
        rows;
        tileSize;
        solid;
        offset;
        friction;
        bounce;
        trigger;
        /** Off, nothing of the match meets the tiles, and no query finds them. */
        enabled;
        constructor(options) {
            this.columns = options.columns;
            this.rows = options.rows;
            this.tileSize = options.tileSize;
            this.solid = [...options.solid];
            this.offset = options.offset ?? Vec2.zero;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics2D.TilemapCollider = TilemapCollider;
    /** Two 2D bodies started touching (or entered a trigger). Heard with `@on(Physics2D.Touched)`. */
    class Touched {
    }
    Physics2D.Touched = Touched;
    /** Two 2D bodies stopped touching (or left a trigger). Heard with `@on(Physics2D.Parted)`. */
    class Parted {
    }
    Physics2D.Parted = Parted;
    /** Two 2D bodies collided faster than `Physics2D.hitSpeed`. Heard with `@on(Physics2D.Hit)`. */
    class Hit {
    }
    Physics2D.Hit = Hit;
    /** Casts a 2D ray from `from` to `to`, returning the first hit or `null`. Only in simulated code. */
    function raycast(_from, _to, _options) {
        throw simulatedOnly("Physics2D.raycast(...)");
    }
    Physics2D.raycast = raycast;
    /** Casts a 2D ray from `from` to `to`, returning all hits nearest-first. Only in simulated code. */
    function raycastAll(_from, _to, _options) {
        throw simulatedOnly("Physics2D.raycastAll(...)");
    }
    Physics2D.raycastAll = raycastAll;
    /** Sweeps a 2D shape from `from` to `to`, returning the first hit or `null`. Only in simulated code. */
    function cast(_shape, _from, _to, _options) {
        throw simulatedOnly("Physics2D.cast(...)");
    }
    Physics2D.cast = cast;
    /** Sweeps a 2D shape from `from` to `to`, returning all hits nearest-first. Only in simulated code. */
    function castAll(_shape, _from, _to, _options) {
        throw simulatedOnly("Physics2D.castAll(...)");
    }
    Physics2D.castAll = castAll;
    /**
     * What a body would hit if it moved along `way`, without moving it: the first hit or `null`. Every collider of the body
     * is swept and hits what it collides with. What the body overlaps or touches at the start is skipped. Only in simulated code.
     */
    function sweep(_body, _way, _options) {
        throw simulatedOnly("Physics2D.sweep(...)");
    }
    Physics2D.sweep = sweep;
    /** ...and all hits, nearest-first: one for each of the body's colliders that hits. Only in simulated code. */
    function sweepAll(_body, _way, _options) {
        throw simulatedOnly("Physics2D.sweepAll(...)");
    }
    Physics2D.sweepAll = sweepAll;
    /** Returns every entity whose body overlaps `shape` at `at`. Only in simulated code. */
    function overlap(_shape, _at, _options) {
        throw simulatedOnly("Physics2D.overlap(...)");
    }
    Physics2D.overlap = overlap;
    /** Returns every entity whose body contains the point `at`. Only in simulated code. */
    function overlapPoint(_at, _options) {
        throw simulatedOnly("Physics2D.overlapPoint(...)");
    }
    Physics2D.overlapPoint = overlapPoint;
    /** Returns every entity currently inside `sensor`'s sensor shapes. Only in simulated code. */
    function inside(_sensor) {
        throw simulatedOnly("Physics2D.inside(...)");
    }
    Physics2D.inside = inside;
    /** Spawns a 2D distance joint between bodies `a` and `b`. Only in simulated code. */
    function distanceJoint(_a, _b, _options) {
        throw simulatedOnly("Physics2D.distanceJoint(...)");
    }
    Physics2D.distanceJoint = distanceJoint;
    /** Spawns a 2D hinge joint between bodies `a` and `b`. Only in simulated code. */
    function hingeJoint(_a, _b, _options) {
        throw simulatedOnly("Physics2D.hingeJoint(...)");
    }
    Physics2D.hingeJoint = hingeJoint;
    /** Spawns a 2D slider joint between bodies `a` and `b`. Only in simulated code. */
    function sliderJoint(_a, _b, _options) {
        throw simulatedOnly("Physics2D.sliderJoint(...)");
    }
    Physics2D.sliderJoint = sliderJoint;
    /** Spawns a 2D fixed joint between bodies `a` and `b`. Only in simulated code. */
    function fixedJoint(_a, _b, _options) {
        throw simulatedOnly("Physics2D.fixedJoint(...)");
    }
    Physics2D.fixedJoint = fixedJoint;
    /** Spawns a 2D wheel joint between bodies `a` and `b`. Only in simulated code. */
    function wheelJoint(_a, _b, _options) {
        throw simulatedOnly("Physics2D.wheelJoint(...)");
    }
    Physics2D.wheelJoint = wheelJoint;
    /** Spawns a 2D motor joint between bodies `a` and `b`. Only in simulated code. */
    function motorJoint(_a, _b, _options) {
        throw simulatedOnly("Physics2D.motorJoint(...)");
    }
    Physics2D.motorJoint = motorJoint;
    /** Disables collision between bodies `a` and `b`. Only in simulated code. */
    function ignoreCollision(_a, _b, _options) {
        throw simulatedOnly("Physics2D.ignoreCollision(...)");
    }
    Physics2D.ignoreCollision = ignoreCollision;
})(Physics2D || (Physics2D = {}));
//# sourceMappingURL=physics2d.js.map