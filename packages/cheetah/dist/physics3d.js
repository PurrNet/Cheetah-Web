// 3D physics (Box3D) surface for simulated TypeScript (packages/box3d/box3d.purr).
// Bodies and colliders are composed onto entities with `defineEntity({ ... })`, accessed in simulated methods as
// sibling parameters (`@simulate hop(body: Physics3D.Body)`), queried via `Physics3D.raycast/cast/overlap/inside`,
// and linked via `Physics3D.*Joint(...)`.
import { PHYSICS_COMPONENT, } from "./authoring.js";
import { PurrError } from "./errors.js";
import { Quat, Vec3 } from "./math.js";
import { simulatedOnly } from "./simulated-only.js";
/** 3D deterministic physics (Box3D). */
export var Physics3D;
(function (Physics3D) {
    /** World gravity in meters/second² (default `(0, -10, 0)`). Read or write in simulated code. */
    Physics3D.gravity = new Vec3(0, -10, 0);
    /** Solver substeps per tick (default `4`). Read or write in simulated code. */
    Physics3D.substeps = 4;
    /** Minimum closing speed (m/s) that emits `Physics3D.Hit` (default `1`). Read or write in simulated code. */
    Physics3D.hitSpeed = 1;
    /** Minimum closing speed (m/s) for restitution bounce (default `1`). Read or write in simulated code. */
    Physics3D.bounceSpeed = 1;
    /** Whether resting bodies fall asleep (default `true`). Read or write in simulated code. */
    Physics3D.sleeping = true;
    /** A 3D rigid body (`Box3D.Body`). */
    class Body {
        [PHYSICS_COMPONENT] = "Box3D.Body";
        type;
        position;
        rotation;
        velocity;
        angularVelocity;
        impulse;
        angularImpulse;
        gravityScale;
        linearDamping;
        angularDamping;
        bullet;
        asleep;
        rewind;
        mass;
        layer;
        mask;
        group;
        force;
        torque;
        sleepSpeed;
        enabled;
        sleeping;
        lockPositionX;
        lockPositionY;
        lockPositionZ;
        lockRotationX;
        lockRotationY;
        lockRotationZ;
        constructor(options = {}) {
            this.type = options.type ?? "dynamic";
            this.position = options.position ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.velocity = options.velocity ?? Vec3.zero;
            this.angularVelocity = options.angularVelocity ?? Vec3.zero;
            this.impulse = Vec3.zero;
            this.angularImpulse = Vec3.zero;
            this.gravityScale = options.gravityScale ?? 1;
            this.linearDamping = options.linearDamping ?? 0;
            this.angularDamping = options.angularDamping ?? 0;
            this.bullet = options.bullet ?? false;
            this.asleep = options.asleep ?? false;
            this.rewind = options.rewind ?? false;
            this.mass = options.mass ?? 0;
            this.layer = options.layer ?? 1;
            this.mask = options.mask ?? -1;
            this.group = options.group ?? 0;
            this.force = Vec3.zero;
            this.torque = Vec3.zero;
            this.sleepSpeed = options.sleepSpeed ?? 0.05;
            this.enabled = options.enabled ?? true;
            this.sleeping = options.sleeping ?? true;
            this.lockPositionX = options.lockPositionX ?? false;
            this.lockPositionY = options.lockPositionY ?? false;
            this.lockPositionZ = options.lockPositionZ ?? false;
            this.lockRotationX = options.lockRotationX ?? false;
            this.lockRotationY = options.lockRotationY ?? false;
            this.lockRotationZ = options.lockRotationZ ?? false;
        }
    }
    Physics3D.Body = Body;
    /** A 3D box collider (`Box3D.Box`). */
    class BoxCollider {
        [PHYSICS_COMPONENT] = "Box3D.Box";
        size;
        offset;
        rotation;
        density;
        friction;
        bounce;
        trigger;
        enabled;
        constructor(options = {}) {
            this.size = options.size ?? Vec3.one;
            this.offset = options.offset ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.density = options.density ?? 1000;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics3D.BoxCollider = BoxCollider;
    /** A 3D sphere collider (`Box3D.Sphere`). */
    class SphereCollider {
        [PHYSICS_COMPONENT] = "Box3D.Sphere";
        radius;
        offset;
        density;
        friction;
        bounce;
        trigger;
        enabled;
        constructor(options = {}) {
            this.radius = options.radius ?? 0.5;
            this.offset = options.offset ?? Vec3.zero;
            this.density = options.density ?? 1000;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics3D.SphereCollider = SphereCollider;
    /** A 3D capsule collider (`Box3D.Capsule`), standing along local Y. */
    class CapsuleCollider {
        [PHYSICS_COMPONENT] = "Box3D.Capsule";
        radius;
        height;
        offset;
        rotation;
        density;
        friction;
        bounce;
        trigger;
        enabled;
        constructor(options = {}) {
            this.radius = options.radius ?? 0.5;
            this.height = options.height ?? 2;
            this.offset = options.offset ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.density = options.density ?? 1000;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics3D.CapsuleCollider = CapsuleCollider;
    /** A 3D convex hull collider (`Box3D.HullCollider`). */
    class HullCollider {
        [PHYSICS_COMPONENT] = "Box3D.HullCollider";
        vertices;
        scale;
        offset;
        rotation;
        density;
        friction;
        bounce;
        trigger;
        enabled;
        constructor(options = {}) {
            this.vertices = [...(options.vertices ?? [])];
            this.scale = options.scale ?? Vec3.one;
            this.offset = options.offset ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.density = options.density ?? 1000;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics3D.HullCollider = HullCollider;
    /** A 3D static triangle mesh collider (`Box3D.MeshCollider`). */
    class MeshCollider {
        [PHYSICS_COMPONENT] = "Box3D.MeshCollider";
        vertices;
        indices;
        scale;
        offset;
        rotation;
        friction;
        bounce;
        enabled;
        constructor(options = {}) {
            this.vertices = [...(options.vertices ?? [])];
            this.indices = [...(options.indices ?? [])];
            this.scale = options.scale ?? Vec3.one;
            this.offset = options.offset ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.enabled = options.enabled ?? true;
        }
    }
    Physics3D.MeshCollider = MeshCollider;
    /** A 3D kinematic character controller (`Box3D.CharacterController` + kinematic `Box3D.Body` + `Box3D.Capsule`). */
    class CharacterController {
        [PHYSICS_COMPONENT] = "Box3D.CharacterController";
        radius;
        height;
        offset;
        slopeLimit;
        stepOffset;
        skinWidth;
        minMoveDistance;
        velocity;
        collisionFlags;
        enabled;
        detectCollisions;
        constructor(options = {}) {
            this.radius = options.radius ?? 0.5;
            this.height = options.height ?? 2;
            this.offset = options.offset ?? Vec3.zero;
            this.slopeLimit = options.slopeLimit ?? 45;
            this.stepOffset = options.stepOffset ?? 0.3;
            this.skinWidth = options.skinWidth ?? 0.08;
            this.minMoveDistance = options.minMoveDistance ?? 0.001;
            this.velocity = Vec3.zero;
            this.collisionFlags = 0;
            this.enabled = options.enabled ?? true;
            this.detectCollisions = options.detectCollisions ?? true;
        }
        /** True when the last `move` or `simpleMove` touched ground below. */
        get isGrounded() {
            return (this.collisionFlags & 4) !== 0;
        }
        /** Moves by `motion` meters this tick, sliding and climbing steps. Returns collision flags: 1 sides, 2 above, 4 below. Only in simulated code. */
        move(_motion) {
            throw simulatedOnly("Physics3D.CharacterController.move(...)");
        }
        /** Moves horizontally at `speed` (m/s) with gravity. Returns whether it's on the ground. Only in simulated code. */
        simpleMove(_speed) {
            throw simulatedOnly("Physics3D.CharacterController.simpleMove(...)");
        }
    }
    Physics3D.CharacterController = CharacterController;
    /**
     * A wheel of a car (Unity's WheelCollider): a suspension and a tire, on the Body of the entity it is part of. Name each
     * one in `defineEntity`, and ask for it by that name: `@simulate drive(frontLeft: Physics3D.WheelCollider)`.
     */
    class WheelCollider {
        [PHYSICS_COMPONENT] = "Box3D.Wheel";
        center;
        rotation;
        radius;
        /** The child of the model it moves. The page's: simulated code can't use it. */
        mesh;
        mass;
        wheelDampingRate;
        suspensionDistance;
        suspensionSpring;
        forceAppPointDistance;
        forwardFriction;
        sidewaysFriction;
        suspensionExpansionLimited;
        /** Torque that drives the wheel, in newton meters. Stays until it's set again. */
        motorTorque;
        /** Torque that brakes the wheel, in newton meters. Stays until it's set again. */
        brakeTorque;
        /** Steering in degrees about the wheel's up. Positive turns it to +x, the left of a car that faces +z. */
        steerAngle;
        enabled;
        layer;
        mask;
        /** Mass the suspension holds up, in kilograms: the wheel's share of the Body's, or what it was set to. */
        sprungMass;
        /** How fast it spins, in degrees/second. */
        rotationSpeed;
        /** Turns a minute, as the last step left them. Set `rotationSpeed` to change it. */
        rpm;
        /** Whether it stood on something in the last step. */
        isGrounded;
        constructor(options = {}) {
            this.center = options.center ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.radius = options.radius ?? 0.5;
            this.mesh = options.mesh;
            this.mass = options.mass ?? 20;
            this.wheelDampingRate = options.wheelDampingRate ?? 0.25;
            this.suspensionDistance = options.suspensionDistance ?? 0.3;
            this.suspensionSpring = { spring: 35000, damper: 4500, targetPosition: 0.5, ...options.suspensionSpring };
            this.forceAppPointDistance = options.forceAppPointDistance ?? 0;
            this.forwardFriction = {
                extremumSlip: 0.4, extremumValue: 1, asymptoteSlip: 0.8, asymptoteValue: 0.5, stiffness: 1, ...options.forwardFriction,
            };
            this.sidewaysFriction = {
                extremumSlip: 0.2, extremumValue: 1, asymptoteSlip: 0.5, asymptoteValue: 0.75, stiffness: 1, ...options.sidewaysFriction,
            };
            this.suspensionExpansionLimited = options.suspensionExpansionLimited ?? false;
            this.motorTorque = options.motorTorque ?? 0;
            this.brakeTorque = options.brakeTorque ?? 0;
            this.steerAngle = options.steerAngle ?? 0;
            this.enabled = options.enabled ?? true;
            this.layer = options.layer ?? 1;
            this.mask = options.mask ?? -1;
            this.sprungMass = options.sprungMass ?? 0;
            this.rotationSpeed = options.rotationSpeed ?? 0;
            this.rpm = this.rotationSpeed / 6;
            this.isGrounded = false;
        }
        /** What the wheel stands on, as the last step left it: null in the air. */
        groundHit() {
            throw this.unbound("groundHit()");
        }
        /** Where the wheel is now, steered and spun, for something placed by hand. `mesh` needs no code. */
        worldPose() {
            throw this.unbound("worldPose()");
        }
        /** Steps the car's wheels `below` times a tick under `speed` meters/second, and `above` times over it. Only in simulated code. */
        configureVehicleSubsteps(_speed, _below, _above) {
            throw simulatedOnly("Physics3D.WheelCollider.configureVehicleSubsteps(...)");
        }
        /** Gives the wheel its share of the Body's mass again, after `sprungMass` was set. Only in simulated code. */
        resetSprungMasses() {
            throw simulatedOnly("Physics3D.WheelCollider.resetSprungMasses()");
        }
        /** On the page, only a car's wheel (`car.frontLeft`, a view's parameter) is somewhere: this one is a definition. */
        unbound(what) {
            return new PurrError("PWB0015", `This wheel is defineEntity's description of one, which is nowhere, so ${what} has no answer. ` +
                "Ask a car's own: car.frontLeft." + what);
        }
    }
    Physics3D.WheelCollider = WheelCollider;
    /**
     * Drives a car by its pedals: it sets the motor, the brake and the angle of every `WheelCollider` of its entity, each
     * tick. Put one beside the Body and the wheels in `defineEntity`, and ask for it: `@simulate drive(car: Physics3D.Car)`.
     */
    class Car {
        [PHYSICS_COMPONENT] = "Box3D.Car";
        /** 1 forward, -1 backward. Against the way the car goes it brakes first. Stays until it's set again. */
        throttle;
        /** 1 turns the front wheels all the way to +x, the left of a car that faces +z, and -1 to its right: a wheel's `steerAngle` the same. */
        steer;
        /** 0 to 1. */
        brake;
        /** Locks the rear wheels, so the tail slides out. */
        handbrake;
        drive;
        topSpeed;
        reverseSpeed;
        acceleration;
        brakeForce;
        steerAngle;
        steerAngleAtTopSpeed;
        steerSpeed;
        antiRoll;
        downforce;
        /** How fast it goes forward, in meters/second, as the last step left it. Below 0 is backward. */
        speed;
        constructor(options = {}) {
            this.throttle = options.throttle ?? 0;
            this.steer = options.steer ?? 0;
            this.brake = options.brake ?? 0;
            this.handbrake = options.handbrake ?? false;
            this.drive = options.drive ?? "rear";
            this.topSpeed = options.topSpeed ?? 40;
            this.reverseSpeed = options.reverseSpeed ?? 10;
            this.acceleration = options.acceleration ?? 6;
            this.brakeForce = options.brakeForce ?? 9;
            this.steerAngle = options.steerAngle ?? 35;
            this.steerAngleAtTopSpeed = options.steerAngleAtTopSpeed ?? 8;
            this.steerSpeed = options.steerSpeed ?? 120;
            this.antiRoll = options.antiRoll ?? 0.5;
            this.downforce = options.downforce ?? 0.3;
            this.speed = 0;
        }
    }
    Physics3D.Car = Car;
    /** Two 3D bodies started touching (or entered a trigger). Heard with `@on(Physics3D.Touched)`. */
    class Touched {
    }
    Physics3D.Touched = Touched;
    /** Two 3D bodies stopped touching (or left a trigger). Heard with `@on(Physics3D.Parted)`. */
    class Parted {
    }
    Physics3D.Parted = Parted;
    /** Two 3D bodies collided faster than `Physics3D.hitSpeed`. Heard with `@on(Physics3D.Hit)`. */
    class Hit {
    }
    Physics3D.Hit = Hit;
    /** A breakable 3D joint broke, told to both bodies it held. Heard with `@on(Physics3D.JointBroke)`. */
    class JointBroke {
    }
    Physics3D.JointBroke = JointBroke;
    /** Casts a 3D ray from `from` to `to`, returning the first hit or `null`. Only in simulated code. */
    function raycast(_from, _to, _options) {
        throw simulatedOnly("Physics3D.raycast(...)");
    }
    Physics3D.raycast = raycast;
    /** Casts a 3D ray from `from` to `to`, returning all hits nearest-first. Only in simulated code. */
    function raycastAll(_from, _to, _options) {
        throw simulatedOnly("Physics3D.raycastAll(...)");
    }
    Physics3D.raycastAll = raycastAll;
    /** Sweeps a 3D shape from `from` to `to`, returning the first hit or `null`. Only in simulated code. */
    function cast(_shape, _from, _to, _options) {
        throw simulatedOnly("Physics3D.cast(...)");
    }
    Physics3D.cast = cast;
    /** Sweeps a 3D shape from `from` to `to`, returning all hits nearest-first. Only in simulated code. */
    function castAll(_shape, _from, _to, _options) {
        throw simulatedOnly("Physics3D.castAll(...)");
    }
    Physics3D.castAll = castAll;
    /**
     * What a body would hit if it moved along `way`, without moving it: the first hit or `null`. Every collider of the body
     * is swept and hits what it collides with. What the body overlaps or touches at the start is skipped. Only in simulated code.
     */
    function sweep(_body, _way, _options) {
        throw simulatedOnly("Physics3D.sweep(...)");
    }
    Physics3D.sweep = sweep;
    /** ...and all hits, nearest-first: one for each of the body's colliders that hits. Only in simulated code. */
    function sweepAll(_body, _way, _options) {
        throw simulatedOnly("Physics3D.sweepAll(...)");
    }
    Physics3D.sweepAll = sweepAll;
    /** Returns every entity whose body overlaps `shape` at `at`. Only in simulated code. */
    function overlap(_shape, _at, _options) {
        throw simulatedOnly("Physics3D.overlap(...)");
    }
    Physics3D.overlap = overlap;
    /** Returns every entity currently inside `sensor`'s sensor shapes. Only in simulated code. */
    function inside(_sensor) {
        throw simulatedOnly("Physics3D.inside(...)");
    }
    Physics3D.inside = inside;
    /** Spawns a 3D distance joint between bodies `a` and `b`. Only in simulated code. */
    function distanceJoint(_a, _b, _options) {
        throw simulatedOnly("Physics3D.distanceJoint(...)");
    }
    Physics3D.distanceJoint = distanceJoint;
    /** Spawns a 3D hinge joint between bodies `a` and `b`. Only in simulated code. */
    function hingeJoint(_a, _b, _options) {
        throw simulatedOnly("Physics3D.hingeJoint(...)");
    }
    Physics3D.hingeJoint = hingeJoint;
    /** Spawns a 3D slider joint between bodies `a` and `b`. Only in simulated code. */
    function sliderJoint(_a, _b, _options) {
        throw simulatedOnly("Physics3D.sliderJoint(...)");
    }
    Physics3D.sliderJoint = sliderJoint;
    /** Spawns a 3D ball-and-socket joint between bodies `a` and `b`. Only in simulated code. */
    function ballJoint(_a, _b, _options) {
        throw simulatedOnly("Physics3D.ballJoint(...)");
    }
    Physics3D.ballJoint = ballJoint;
    /** Spawns a 3D fixed joint between bodies `a` and `b`. Only in simulated code. */
    function fixedJoint(_a, _b, _options) {
        throw simulatedOnly("Physics3D.fixedJoint(...)");
    }
    Physics3D.fixedJoint = fixedJoint;
    /** Spawns a 3D wheel joint between bodies `a` and `b`. Only in simulated code. */
    function wheelJoint(_a, _b, _options) {
        throw simulatedOnly("Physics3D.wheelJoint(...)");
    }
    Physics3D.wheelJoint = wheelJoint;
    /** Disables collision between bodies `a` and `b`. Only in simulated code. */
    function ignoreCollision(_a, _b, _options) {
        throw simulatedOnly("Physics3D.ignoreCollision(...)");
    }
    Physics3D.ignoreCollision = ignoreCollision;
})(Physics3D || (Physics3D = {}));
//# sourceMappingURL=physics3d.js.map