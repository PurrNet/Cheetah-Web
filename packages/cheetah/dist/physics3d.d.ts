import { PHYSICS_COMPONENT, type EntityHandle, type EntityTarget, type PhysicsComponent, type Simulated } from "./authoring.js";
import { Quat, Vec3, type f32, type i32 } from "./math.js";
/** How a physics body moves in the simulation. */
export type BodyType = "static" | "kinematic" | "dynamic";
/** 3D deterministic physics (Box3D). */
export declare namespace Physics3D {
    /** World gravity in meters/second² (default `(0, -10, 0)`). Read or write in simulated code. */
    let gravity: Vec3;
    /** Solver substeps per tick (default `4`). Read or write in simulated code. */
    let substeps: i32;
    /** Minimum closing speed (m/s) that emits `Physics3D.Hit` (default `1`). Read or write in simulated code. */
    let hitSpeed: f32;
    /** Minimum closing speed (m/s) for restitution bounce (default `1`). Read or write in simulated code. */
    let bounceSpeed: f32;
    /** Whether resting bodies fall asleep (default `true`). Read or write in simulated code. */
    let sleeping: boolean;
    interface BodyOptions {
        readonly type?: BodyType;
        readonly position?: Vec3;
        readonly rotation?: Quat;
        readonly velocity?: Vec3;
        readonly angularVelocity?: Vec3;
        readonly gravityScale?: f32;
        readonly linearDamping?: f32;
        readonly angularDamping?: f32;
        readonly bullet?: boolean;
        readonly asleep?: boolean;
        readonly rewind?: boolean;
        readonly mass?: f32;
        readonly layer?: i32;
        readonly mask?: i32;
        readonly group?: i32;
        readonly sleepSpeed?: f32;
        readonly enabled?: boolean;
        readonly sleeping?: boolean;
        readonly lockPositionX?: boolean;
        readonly lockPositionY?: boolean;
        readonly lockPositionZ?: boolean;
        readonly lockRotationX?: boolean;
        readonly lockRotationY?: boolean;
        readonly lockRotationZ?: boolean;
    }
    /** A 3D rigid body (`Box3D.Body`). */
    class Body implements PhysicsComponent<BodyOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Body";
        readonly __override?: BodyOptions;
        type: BodyType;
        position: Vec3;
        rotation: Quat;
        velocity: Vec3;
        angularVelocity: Vec3;
        impulse: Vec3;
        angularImpulse: Vec3;
        gravityScale: f32;
        linearDamping: f32;
        angularDamping: f32;
        bullet: boolean;
        asleep: boolean;
        rewind: boolean;
        mass: f32;
        layer: i32;
        mask: i32;
        group: i32;
        force: Vec3;
        torque: Vec3;
        sleepSpeed: f32;
        enabled: boolean;
        sleeping: boolean;
        lockPositionX: boolean;
        lockPositionY: boolean;
        lockPositionZ: boolean;
        lockRotationX: boolean;
        lockRotationY: boolean;
        lockRotationZ: boolean;
        constructor(options?: BodyOptions);
    }
    interface BoxColliderOptions {
        /** Full width, height, and depth in meters (not half-extents). */
        readonly size?: Vec3;
        readonly offset?: Vec3;
        readonly rotation?: Quat;
        readonly density?: f32;
        readonly friction?: f32;
        readonly bounce?: f32;
        readonly trigger?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 3D box collider (`Box3D.Box`). */
    class BoxCollider implements PhysicsComponent<BoxColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Box";
        readonly __override?: BoxColliderOptions;
        size: Vec3;
        offset: Vec3;
        rotation: Quat;
        density: f32;
        friction: f32;
        bounce: f32;
        trigger: boolean;
        enabled: boolean;
        constructor(options?: BoxColliderOptions);
    }
    interface SphereColliderOptions {
        readonly radius?: f32;
        readonly offset?: Vec3;
        readonly density?: f32;
        readonly friction?: f32;
        readonly bounce?: f32;
        readonly trigger?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 3D sphere collider (`Box3D.Sphere`). */
    class SphereCollider implements PhysicsComponent<SphereColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Sphere";
        readonly __override?: SphereColliderOptions;
        radius: f32;
        offset: Vec3;
        density: f32;
        friction: f32;
        bounce: f32;
        trigger: boolean;
        enabled: boolean;
        constructor(options?: SphereColliderOptions);
    }
    interface CapsuleColliderOptions {
        readonly radius?: f32;
        readonly height?: f32;
        readonly offset?: Vec3;
        readonly rotation?: Quat;
        readonly density?: f32;
        readonly friction?: f32;
        readonly bounce?: f32;
        readonly trigger?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 3D capsule collider (`Box3D.Capsule`), standing along local Y. */
    class CapsuleCollider implements PhysicsComponent<CapsuleColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Capsule";
        readonly __override?: CapsuleColliderOptions;
        radius: f32;
        height: f32;
        offset: Vec3;
        rotation: Quat;
        density: f32;
        friction: f32;
        bounce: f32;
        trigger: boolean;
        enabled: boolean;
        constructor(options?: CapsuleColliderOptions);
    }
    interface HullColliderOptions {
        readonly vertices?: readonly Vec3[];
        readonly scale?: Vec3;
        readonly offset?: Vec3;
        readonly rotation?: Quat;
        readonly density?: f32;
        readonly friction?: f32;
        readonly bounce?: f32;
        readonly trigger?: boolean;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 3D convex hull collider (`Box3D.HullCollider`). */
    class HullCollider implements PhysicsComponent<HullColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.HullCollider";
        readonly __override?: HullColliderOptions;
        vertices: Vec3[];
        scale: Vec3;
        offset: Vec3;
        rotation: Quat;
        density: f32;
        friction: f32;
        bounce: f32;
        trigger: boolean;
        enabled: boolean;
        constructor(options?: HullColliderOptions);
    }
    interface MeshColliderOptions {
        readonly vertices?: readonly Vec3[];
        readonly indices?: readonly i32[];
        readonly scale?: Vec3;
        readonly offset?: Vec3;
        readonly rotation?: Quat;
        readonly friction?: f32;
        readonly bounce?: f32;
        /** False: nothing collides with it, no query finds it and it adds nothing to its body's weight (default `true`). */
        readonly enabled?: boolean;
    }
    /** A 3D static triangle mesh collider (`Box3D.MeshCollider`). */
    class MeshCollider implements PhysicsComponent<MeshColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.MeshCollider";
        readonly __override?: MeshColliderOptions;
        vertices: Vec3[];
        indices: i32[];
        scale: Vec3;
        offset: Vec3;
        rotation: Quat;
        friction: f32;
        bounce: f32;
        enabled: boolean;
        constructor(options?: MeshColliderOptions);
    }
    interface CharacterControllerOptions {
        /** Capsule radius in meters (default `0.5`). */
        readonly radius?: f32;
        /** Total capsule height in meters (default `2`). */
        readonly height?: f32;
        /** Capsule offset relative to the entity's position (default `Vec3.zero`). */
        readonly offset?: Vec3;
        /** Maximum walkable slope angle in degrees (default `45`). */
        readonly slopeLimit?: f32;
        /** Maximum step height climbed automatically in meters (default `0.3`). */
        readonly stepOffset?: f32;
        /** Distance kept from surfaces in meters (default `0.08`). */
        readonly skinWidth?: f32;
        /** Motions shorter than this, in meters, are ignored (default `0.001`). */
        readonly minMoveDistance?: f32;
        /** When off, `move` and `simpleMove` do nothing and nothing collides with it (default `true`). */
        readonly enabled?: boolean;
        /** When off, other bodies pass through it, but its own moves still collide (default `true`). */
        readonly detectCollisions?: boolean;
    }
    /** A 3D kinematic character controller (`Box3D.CharacterController` + kinematic `Box3D.Body` + `Box3D.Capsule`). */
    class CharacterController implements PhysicsComponent<CharacterControllerOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.CharacterController";
        readonly __override?: CharacterControllerOptions;
        radius: f32;
        height: f32;
        offset: Vec3;
        slopeLimit: f32;
        stepOffset: f32;
        skinWidth: f32;
        minMoveDistance: f32;
        readonly velocity: Vec3;
        readonly collisionFlags: i32;
        enabled: boolean;
        detectCollisions: boolean;
        constructor(options?: CharacterControllerOptions);
        /** True when the last `move` or `simpleMove` touched ground below. */
        get isGrounded(): boolean;
        /** Moves by `motion` meters this tick, sliding and climbing steps. Returns collision flags: 1 sides, 2 above, 4 below. Only in simulated code. */
        move(_motion: Vec3): i32;
        /** Moves horizontally at `speed` (m/s) with gravity. Returns whether it's on the ground. Only in simulated code. */
        simpleMove(_speed: Vec3): boolean;
    }
    /**
     * How a tire grips along one direction, by how fast it slides (Unity's WheelFrictionCurve): from zero up to
     * `extremumValue` at `extremumSlip`, then down to `asymptoteValue` at `asymptoteSlip` and beyond.
     */
    interface WheelFrictionCurve {
        /** Slide at the curve's top, in meters/second for a wheel that slides. */
        extremumSlip: f32;
        /** Grip at the curve's top. */
        extremumValue: f32;
        /** Slide from which on the grip stays the same. */
        asymptoteSlip: f32;
        /** Grip of a wheel that slides that much or more. */
        asymptoteValue: f32;
        /** How much of the curve's grip the tire has: `0` slides freely (ice), `2` holds twice as hard. */
        stiffness: f32;
    }
    /** A wheel's suspension spring (Unity's JointSpring). */
    interface WheelSpring {
        /** Force per meter of compression, in newtons/meter. */
        spring: f32;
        /** Force per meter/second of compression, in newton seconds/meter. */
        damper: f32;
        /** Where the wheel rests along `suspensionDistance`: `0` at its bottom, `1` at its top. */
        targetPosition: f32;
    }
    /** Where a wheel is in the world, for something placed by hand: `wheel.worldPose()`. */
    interface WheelPose {
        position: Vec3;
        rotation: Quat;
    }
    /** What a wheel stands on, as the last step left it: `wheel.groundHit()`. */
    interface WheelHit {
        /** The object it stands on. */
        readonly entity: Simulated | null;
        /** Where the object has several colliders, the one it stands on. */
        readonly part: Simulated | null;
        readonly point: Vec3;
        readonly normal: Vec3;
        /** The way the wheel rolls, along the ground. */
        readonly forwardDir: Vec3;
        /** The way out of the wheel's side, along the ground. */
        readonly sidewaysDir: Vec3;
        /** How hard the wheel is pressed on the ground, in newtons. */
        readonly force: f32;
        /** How it slides along `forwardDir`: a wheel that spins or locks. */
        readonly forwardSlip: f32;
        /** How it slides along `sidewaysDir`: a car that drifts. */
        readonly sidewaysSlip: f32;
    }
    interface WheelColliderOptions {
        /** Top of the suspension from the entity's position, where the wheel is at its highest (default `Vec3.zero`). */
        readonly center?: Vec3;
        /** Turns the wheel and its suspension on the car (default `Quat.identity`): forward is +Z, up is +Y. */
        readonly rotation?: Quat;
        /** Radius in meters (default `0.5`). */
        readonly radius?: f32;
        /**
         * The child of the entity's model that this wheel moves, by its name: it rides the suspension, steers and spins
         * on this machine, blended between ticks. Needs `models()` of `@purrnet/three`.
         */
        readonly mesh?: string;
        /** Mass in kilograms (default `20`): how hard the wheel is to spin. The car weighs what its Body weighs. */
        readonly mass?: f32;
        /** How fast a wheel left alone stops spinning (default `0.25`). */
        readonly wheelDampingRate?: f32;
        /** How far the wheel travels down from `center`, in meters (default `0.3`). */
        readonly suspensionDistance?: f32;
        /** The suspension's spring (default `{ spring: 35000, damper: 4500, targetPosition: 0.5 }`); what's left out keeps its default. */
        readonly suspensionSpring?: Partial<WheelSpring>;
        /** Height over the wheel's bottom at which the tire's forces push the car, in meters (default `0`). */
        readonly forceAppPointDistance?: f32;
        /** Grip along the wheel's roll (default `{ extremumSlip: 0.4, extremumValue: 1, asymptoteSlip: 0.8, asymptoteValue: 0.5, stiffness: 1 }`). */
        readonly forwardFriction?: Partial<WheelFrictionCurve>;
        /** Grip to the wheel's side (default `{ extremumSlip: 0.2, extremumValue: 1, asymptoteSlip: 0.5, asymptoteValue: 0.75, stiffness: 1 }`). */
        readonly sidewaysFriction?: Partial<WheelFrictionCurve>;
        /** The suspension never pushes the wheel down faster than its spring can (default `false`). */
        readonly suspensionExpansionLimited?: boolean;
        /** Torque that drives the wheel, in newton meters (default `0`). */
        readonly motorTorque?: f32;
        /** Torque that brakes the wheel, in newton meters (default `0`). */
        readonly brakeTorque?: f32;
        /** Steering in degrees about the wheel's up (default `0`). Positive turns it to +x, the left of a car that faces +z. */
        readonly steerAngle?: f32;
        /** When off, the wheel holds nothing up and pushes nothing (default `true`). */
        readonly enabled?: boolean;
        /** The wheel's layer bits (default: the Body's `layer`). */
        readonly layer?: i32;
        /** Layer bits the wheel stands on (default: the Body's `mask`). */
        readonly mask?: i32;
        /** Mass the suspension holds up, in kilograms (default: the wheel's share of the Body's). */
        readonly sprungMass?: f32;
        /** How fast it spins, in degrees/second (default `0`). */
        readonly rotationSpeed?: f32;
    }
    /**
     * A wheel of a car (Unity's WheelCollider): a suspension and a tire, on the Body of the entity it is part of. Name each
     * one in `defineEntity`, and ask for it by that name: `@simulate drive(frontLeft: Physics3D.WheelCollider)`.
     */
    class WheelCollider implements PhysicsComponent<Omit<WheelColliderOptions, "mesh">> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Wheel";
        readonly __override?: Omit<WheelColliderOptions, "mesh">;
        center: Vec3;
        rotation: Quat;
        radius: f32;
        /** The child of the model it moves. The page's: simulated code can't use it. */
        readonly mesh: string | undefined;
        mass: f32;
        wheelDampingRate: f32;
        suspensionDistance: f32;
        suspensionSpring: WheelSpring;
        forceAppPointDistance: f32;
        forwardFriction: WheelFrictionCurve;
        sidewaysFriction: WheelFrictionCurve;
        suspensionExpansionLimited: boolean;
        /** Torque that drives the wheel, in newton meters. Stays until it's set again. */
        motorTorque: f32;
        /** Torque that brakes the wheel, in newton meters. Stays until it's set again. */
        brakeTorque: f32;
        /** Steering in degrees about the wheel's up. Positive turns it to +x, the left of a car that faces +z. */
        steerAngle: f32;
        enabled: boolean;
        layer: i32;
        mask: i32;
        /** Mass the suspension holds up, in kilograms: the wheel's share of the Body's, or what it was set to. */
        sprungMass: f32;
        /** How fast it spins, in degrees/second. */
        rotationSpeed: f32;
        /** Turns a minute, as the last step left them. Set `rotationSpeed` to change it. */
        readonly rpm: f32;
        /** Whether it stood on something in the last step. */
        readonly isGrounded: boolean;
        constructor(options?: WheelColliderOptions);
        /** What the wheel stands on, as the last step left it: null in the air. */
        groundHit(): WheelHit | null;
        /** Where the wheel is now, steered and spun, for something placed by hand. `mesh` needs no code. */
        worldPose(): WheelPose;
        /** Steps the car's wheels `below` times a tick under `speed` meters/second, and `above` times over it. Only in simulated code. */
        configureVehicleSubsteps(_speed: f32, _below: i32, _above: i32): void;
        /** Gives the wheel its share of the Body's mass again, after `sprungMass` was set. Only in simulated code. */
        resetSprungMasses(): void;
        /** On the page, only a car's wheel (`car.frontLeft`, a view's parameter) is somewhere: this one is a definition. */
        private unbound;
    }
    /** Which of a car's wheels its engine turns. */
    type CarDrive = "rear" | "front" | "all";
    interface CarOptions {
        /** Throttle from the start: 1 forward, -1 backward (default `0`). */
        readonly throttle?: f32;
        /** Steering from the start, -1 to 1 (default `0`). */
        readonly steer?: f32;
        /** Brake from the start, 0 to 1 (default `0`). */
        readonly brake?: f32;
        /** Handbrake from the start (default `false`). */
        readonly handbrake?: boolean;
        /** Which wheels the engine turns (default `"rear"`). */
        readonly drive?: CarDrive;
        /** Top speed in meters/second (default `40`, which is 144 km/h). */
        readonly topSpeed?: f32;
        /** Top speed backward, in meters/second (default `10`). */
        readonly reverseSpeed?: f32;
        /** How much speed it gains each second, in meters/second (default `6`). The tires still have to hold. */
        readonly acceleration?: f32;
        /** How much speed full brakes take each second, in meters/second (default `9`). */
        readonly brakeForce?: f32;
        /** How far the front wheels turn standing still, in degrees (default `35`). */
        readonly steerAngle?: f32;
        /** ...and at top speed, in degrees (default `8`). */
        readonly steerAngleAtTopSpeed?: f32;
        /** How quickly they turn there, in degrees/second (default `120`). */
        readonly steerSpeed?: f32;
        /** How much the car resists leaning in a turn (default `0.5`). `0` leaves it to the springs. */
        readonly antiRoll?: f32;
        /** What presses the car on the road at top speed (default `0.3`). `1` is its own weight again. */
        readonly downforce?: f32;
    }
    /**
     * Drives a car by its pedals: it sets the motor, the brake and the angle of every `WheelCollider` of its entity, each
     * tick. Put one beside the Body and the wheels in `defineEntity`, and ask for it: `@simulate drive(car: Physics3D.Car)`.
     */
    class Car implements PhysicsComponent<CarOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Car";
        readonly __override?: CarOptions;
        /** 1 forward, -1 backward. Against the way the car goes it brakes first. Stays until it's set again. */
        throttle: f32;
        /** 1 turns the front wheels all the way to +x, the left of a car that faces +z, and -1 to its right: a wheel's `steerAngle` the same. */
        steer: f32;
        /** 0 to 1. */
        brake: f32;
        /** Locks the rear wheels, so the tail slides out. */
        handbrake: boolean;
        drive: CarDrive;
        topSpeed: f32;
        reverseSpeed: f32;
        acceleration: f32;
        brakeForce: f32;
        steerAngle: f32;
        steerAngleAtTopSpeed: f32;
        steerSpeed: f32;
        antiRoll: f32;
        downforce: f32;
        /** How fast it goes forward, in meters/second, as the last step left it. Below 0 is backward. */
        readonly speed: f32;
        constructor(options?: CarOptions);
    }
    /** Shapes supported by 3D `cast`, `castAll` and `overlap` queries. */
    type CastShape = BoxCollider | SphereCollider | CapsuleCollider;
    /** Two 3D bodies started touching (or entered a trigger). Heard with `@on(Physics3D.Touched)`. */
    class Touched {
        readonly other: Simulated | null;
        readonly part: Simulated | null;
        readonly otherPart: Simulated | null;
        readonly trigger: boolean;
    }
    /** Two 3D bodies stopped touching (or left a trigger). Heard with `@on(Physics3D.Parted)`. */
    class Parted {
        readonly other: Simulated | null;
        readonly part: Simulated | null;
        readonly otherPart: Simulated | null;
        readonly trigger: boolean;
    }
    /** Two 3D bodies collided faster than `Physics3D.hitSpeed`. Heard with `@on(Physics3D.Hit)`. */
    class Hit {
        readonly other: Simulated | null;
        readonly point: Vec3;
        readonly normal: Vec3;
        readonly speed: f32;
    }
    /** A breakable 3D joint broke, told to both bodies it held. Heard with `@on(Physics3D.JointBroke)`. */
    class JointBroke {
        readonly joint: Simulated | null;
        readonly other: Simulated | null;
        readonly force: Vec3;
        readonly torque: Vec3;
    }
    /** Result of a 3D raycast or shape cast (`Box3D.RayHit`). */
    interface RayHit {
        readonly entity: Simulated | null;
        readonly part: Simulated | null;
        readonly point: Vec3;
        readonly normal: Vec3;
        readonly fraction: f32;
    }
    interface QueryOptions {
        readonly ignore?: EntityTarget | null;
        readonly includeSensors?: boolean;
        /** The layers the query is on, which a body's `mask` must have one of (default `-1`: a body's `mask` isn't asked). */
        readonly category?: i32;
        /** Body `layer` bits this query can hit (default `-1`, all layers). */
        readonly mask?: i32;
        /** Test against where colliders were on the owning player's screen. Needs `purr({ maxRewind })`. */
        readonly rewind?: boolean;
    }
    interface CastOptions extends QueryOptions {
        readonly rotation?: Quat;
        readonly includeStart?: boolean;
    }
    interface SweepOptions {
        /** Where the body starts: where it is, if left out. */
        readonly from?: Vec3;
        /** ...and how it's turned there. */
        readonly rotation?: Quat;
        readonly includeSensors?: boolean;
        /** Also hit what the body overlaps or touches where it starts, with a `fraction` of 0 and no normal. */
        readonly includeStart?: boolean;
        /** With `category` or `mask`, every shape uses this filter in place of its own layers. */
        readonly category?: i32;
        readonly mask?: i32;
    }
    interface OverlapOptions {
        readonly rotation?: Quat;
        readonly includeSensors?: boolean;
        /** The layers the query is on, which a body's `mask` must have one of (default `-1`: a body's `mask` isn't asked). */
        readonly category?: i32;
        /** Body `layer` bits this query can hit (default `-1`, all layers). */
        readonly mask?: i32;
        /** Test against where colliders were on the owning player's screen. Needs `purr({ maxRewind })`. */
        readonly rewind?: boolean;
    }
    /** Casts a 3D ray from `from` to `to`, returning the first hit or `null`. Only in simulated code. */
    function raycast(_from: Vec3, _to: Vec3, _options?: QueryOptions): RayHit | null;
    /** Casts a 3D ray from `from` to `to`, returning all hits nearest-first. Only in simulated code. */
    function raycastAll(_from: Vec3, _to: Vec3, _options?: QueryOptions): RayHit[];
    /** Sweeps a 3D shape from `from` to `to`, returning the first hit or `null`. Only in simulated code. */
    function cast(_shape: CastShape, _from: Vec3, _to: Vec3, _options?: CastOptions): RayHit | null;
    /** Sweeps a 3D shape from `from` to `to`, returning all hits nearest-first. Only in simulated code. */
    function castAll(_shape: CastShape, _from: Vec3, _to: Vec3, _options?: CastOptions): RayHit[];
    /**
     * What a body would hit if it moved along `way`, without moving it: the first hit or `null`. Every collider of the body
     * is swept and hits what it collides with. What the body overlaps or touches at the start is skipped. Only in simulated code.
     */
    function sweep(_body: EntityTarget, _way: Vec3, _options?: SweepOptions): RayHit | null;
    /** ...and all hits, nearest-first: one for each of the body's colliders that hits. Only in simulated code. */
    function sweepAll(_body: EntityTarget, _way: Vec3, _options?: SweepOptions): RayHit[];
    /** Returns every entity whose body overlaps `shape` at `at`. Only in simulated code. */
    function overlap(_shape: CastShape, _at: Vec3, _options?: OverlapOptions): Simulated[];
    /** Returns every entity currently inside `sensor`'s sensor shapes. Only in simulated code. */
    function inside(_sensor: EntityTarget): Simulated[];
    interface JointOptions {
        readonly anchorA?: Vec3;
        readonly anchorB?: Vec3;
        readonly rotationA?: Quat;
        readonly rotationB?: Quat;
        readonly constraintHertz?: f32;
        readonly constraintDampingRatio?: f32;
        readonly enabled?: boolean;
        readonly collideConnected?: boolean;
        /** Force in N that breaks the joint and fires `@on(Physics3D.JointBroke)`. 0 means unbreakable. */
        readonly breakForce?: f32;
        /** Torque in N·m that breaks the joint and fires `@on(Physics3D.JointBroke)`. 0 means unbreakable. */
        readonly breakTorque?: f32;
    }
    interface DistanceJointOptions extends JointOptions {
        readonly length?: f32;
        readonly lowerSpringForce?: f32;
        readonly upperSpringForce?: f32;
        readonly hertz?: f32;
        readonly dampingRatio?: f32;
        readonly minLength?: f32;
        readonly maxLength?: f32;
        readonly maxMotorForce?: f32;
        readonly motorSpeed?: f32;
        readonly enableSpring?: boolean;
        readonly enableLimit?: boolean;
        readonly enableMotor?: boolean;
    }
    interface HingeJointOptions extends JointOptions {
        readonly targetAngle?: f32;
        readonly hertz?: f32;
        readonly dampingRatio?: f32;
        readonly lowerAngle?: f32;
        readonly upperAngle?: f32;
        readonly maxMotorTorque?: f32;
        readonly motorSpeed?: f32;
        readonly enableSpring?: boolean;
        readonly enableLimit?: boolean;
        readonly enableMotor?: boolean;
    }
    interface SliderJointOptions extends JointOptions {
        readonly hertz?: f32;
        readonly dampingRatio?: f32;
        readonly targetTranslation?: f32;
        readonly lowerTranslation?: f32;
        readonly upperTranslation?: f32;
        readonly maxMotorForce?: f32;
        readonly motorSpeed?: f32;
        readonly enableSpring?: boolean;
        readonly enableLimit?: boolean;
        readonly enableMotor?: boolean;
    }
    interface BallJointOptions extends JointOptions {
        readonly hertz?: f32;
        readonly dampingRatio?: f32;
        readonly targetRotation?: Quat;
        readonly coneAngle?: f32;
        readonly lowerTwistAngle?: f32;
        readonly upperTwistAngle?: f32;
        readonly maxMotorTorque?: f32;
        readonly motorVelocity?: Vec3;
        readonly enableSpring?: boolean;
        readonly enableConeLimit?: boolean;
        readonly enableTwistLimit?: boolean;
        readonly enableMotor?: boolean;
    }
    interface FixedJointOptions extends JointOptions {
        readonly linearHertz?: f32;
        readonly angularHertz?: f32;
        readonly linearDampingRatio?: f32;
        readonly angularDampingRatio?: f32;
    }
    interface WheelJointOptions extends JointOptions {
        readonly suspensionHertz?: f32;
        readonly suspensionDampingRatio?: f32;
        readonly lowerSuspensionLimit?: f32;
        readonly upperSuspensionLimit?: f32;
        readonly maxSpinTorque?: f32;
        readonly spinSpeed?: f32;
        readonly steeringHertz?: f32;
        readonly steeringDampingRatio?: f32;
        readonly targetSteeringAngle?: f32;
        readonly maxSteeringTorque?: f32;
        readonly lowerSteeringLimit?: f32;
        readonly upperSteeringLimit?: f32;
        readonly enableSuspensionSpring?: boolean;
        readonly enableSuspensionLimit?: boolean;
        readonly enableSpinMotor?: boolean;
        readonly enableSteering?: boolean;
        readonly enableSteeringLimit?: boolean;
    }
    interface IgnoreCollisionOptions extends JointOptions {
    }
    /** Spawns a 3D distance joint between bodies `a` and `b`. Only in simulated code. */
    function distanceJoint(_a: EntityTarget, _b: EntityTarget, _options?: DistanceJointOptions): EntityHandle;
    /** Spawns a 3D hinge joint between bodies `a` and `b`. Only in simulated code. */
    function hingeJoint(_a: EntityTarget, _b: EntityTarget, _options?: HingeJointOptions): EntityHandle;
    /** Spawns a 3D slider joint between bodies `a` and `b`. Only in simulated code. */
    function sliderJoint(_a: EntityTarget, _b: EntityTarget, _options?: SliderJointOptions): EntityHandle;
    /** Spawns a 3D ball-and-socket joint between bodies `a` and `b`. Only in simulated code. */
    function ballJoint(_a: EntityTarget, _b: EntityTarget, _options?: BallJointOptions): EntityHandle;
    /** Spawns a 3D fixed joint between bodies `a` and `b`. Only in simulated code. */
    function fixedJoint(_a: EntityTarget, _b: EntityTarget, _options?: FixedJointOptions): EntityHandle;
    /** Spawns a 3D wheel joint between bodies `a` and `b`. Only in simulated code. */
    function wheelJoint(_a: EntityTarget, _b: EntityTarget, _options?: WheelJointOptions): EntityHandle;
    /** Disables collision between bodies `a` and `b`. Only in simulated code. */
    function ignoreCollision(_a: EntityTarget, _b: EntityTarget, _options?: IgnoreCollisionOptions): EntityHandle;
}
//# sourceMappingURL=physics3d.d.ts.map