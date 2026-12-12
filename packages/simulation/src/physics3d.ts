// 3D physics (Box3D) surface for simulated TypeScript (packages/box3d/box3d.purr).
// Bodies and colliders are composed onto entities with `defineEntity({ ... })`, accessed in simulated methods as
// sibling parameters (`@simulate hop(body: Physics3D.Body)`), queried via `Physics3D.raycast/cast/overlap/inside`,
// and linked via `Physics3D.*Joint(...)`.

import {
    PHYSICS_COMPONENT,
    type EntityHandle,
    type EntityTarget,
    type PhysicsComponent,
    type Simulated,
} from "./authoring.js";
import { PurrError } from "./errors.js";
import { Quat, Vec3, type f32, type i32 } from "./math.js";

/** How a physics body moves in the simulation. */
export type BodyType = "static" | "kinematic" | "dynamic";

function simulatedOnly(what: string): PurrError {
    return new PurrError("PWB0015", `${what} is simulated code's, and the page called it: run physics queries, joints ` +
        "and world settings inside @simulate, @on or @command methods");
}

/** 3D deterministic physics (Box3D). */
export namespace Physics3D {
    /** World gravity in meters/second² (default `(0, -10, 0)`). Read or write in simulated code. */
    export let gravity: Vec3 = new Vec3(0, -10, 0);
    /** Solver substeps per tick (default `4`). Read or write in simulated code. */
    export let substeps: i32 = 4;
    /** Minimum closing speed (m/s) that emits `Physics3D.Hit` (default `1`). Read or write in simulated code. */
    export let hitSpeed: f32 = 1;
    /** Minimum closing speed (m/s) for restitution bounce (default `1`). Read or write in simulated code. */
    export let bounceSpeed: f32 = 1;
    /** Whether resting bodies fall asleep (default `true`). Read or write in simulated code. */
    export let sleeping = true;

    export interface BodyOptions {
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
        readonly lockPositionX?: boolean;
        readonly lockPositionY?: boolean;
        readonly lockPositionZ?: boolean;
        readonly lockRotationX?: boolean;
        readonly lockRotationY?: boolean;
        readonly lockRotationZ?: boolean;
        readonly sleepSpeed?: f32;
        readonly enabled?: boolean;
        readonly sleeping?: boolean;
    }

    /** A 3D rigid body (`Box3D.Body`). */
    export class Body implements PhysicsComponent<BodyOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Body";
        declare readonly __override?: BodyOptions;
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
        lockPositionX: boolean;
        lockPositionY: boolean;
        lockPositionZ: boolean;
        lockRotationX: boolean;
        lockRotationY: boolean;
        lockRotationZ: boolean;
        sleepSpeed: f32;
        enabled: boolean;
        sleeping: boolean;

        constructor(options: BodyOptions = {}) {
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
            this.lockPositionX = options.lockPositionX ?? false;
            this.lockPositionY = options.lockPositionY ?? false;
            this.lockPositionZ = options.lockPositionZ ?? false;
            this.lockRotationX = options.lockRotationX ?? false;
            this.lockRotationY = options.lockRotationY ?? false;
            this.lockRotationZ = options.lockRotationZ ?? false;
            this.sleepSpeed = options.sleepSpeed ?? 0.05;
            this.enabled = options.enabled ?? true;
            this.sleeping = options.sleeping ?? true;
        }
    }

    export interface BoxColliderOptions {
        /** Full width, height, and depth in meters (not half-extents). */
        readonly size?: Vec3;
        readonly offset?: Vec3;
        readonly rotation?: Quat;
        readonly density?: f32;
        readonly friction?: f32;
        readonly bounce?: f32;
        readonly trigger?: boolean;
    }

    /** A 3D box collider (`Box3D.Box`). */
    export class BoxCollider implements PhysicsComponent<BoxColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Box";
        declare readonly __override?: BoxColliderOptions;
        size: Vec3;
        offset: Vec3;
        rotation: Quat;
        density: f32;
        friction: f32;
        bounce: f32;
        trigger: boolean;

        constructor(options: BoxColliderOptions = {}) {
            this.size = options.size ?? Vec3.one;
            this.offset = options.offset ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.density = options.density ?? 1000;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
        }
    }

    export interface SphereColliderOptions {
        readonly radius?: f32;
        readonly offset?: Vec3;
        readonly density?: f32;
        readonly friction?: f32;
        readonly bounce?: f32;
        readonly trigger?: boolean;
    }

    /** A 3D sphere collider (`Box3D.Sphere`). */
    export class SphereCollider implements PhysicsComponent<SphereColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Sphere";
        declare readonly __override?: SphereColliderOptions;
        radius: f32;
        offset: Vec3;
        density: f32;
        friction: f32;
        bounce: f32;
        trigger: boolean;

        constructor(options: SphereColliderOptions = {}) {
            this.radius = options.radius ?? 0.5;
            this.offset = options.offset ?? Vec3.zero;
            this.density = options.density ?? 1000;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
        }
    }

    export interface CapsuleColliderOptions {
        readonly radius?: f32;
        readonly height?: f32;
        readonly offset?: Vec3;
        readonly rotation?: Quat;
        readonly density?: f32;
        readonly friction?: f32;
        readonly bounce?: f32;
        readonly trigger?: boolean;
    }

    /** A 3D capsule collider (`Box3D.Capsule`), standing along local Y. */
    export class CapsuleCollider implements PhysicsComponent<CapsuleColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.Capsule";
        declare readonly __override?: CapsuleColliderOptions;
        radius: f32;
        height: f32;
        offset: Vec3;
        rotation: Quat;
        density: f32;
        friction: f32;
        bounce: f32;
        trigger: boolean;

        constructor(options: CapsuleColliderOptions = {}) {
            this.radius = options.radius ?? 0.5;
            this.height = options.height ?? 2;
            this.offset = options.offset ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.density = options.density ?? 1000;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
        }
    }

    export interface HullColliderOptions {
        readonly vertices?: readonly Vec3[];
        readonly scale?: Vec3;
        readonly offset?: Vec3;
        readonly rotation?: Quat;
        readonly density?: f32;
        readonly friction?: f32;
        readonly bounce?: f32;
        readonly trigger?: boolean;
    }

    /** A 3D convex hull collider (`Box3D.HullCollider`). */
    export class HullCollider implements PhysicsComponent<HullColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.HullCollider";
        declare readonly __override?: HullColliderOptions;
        vertices: Vec3[];
        scale: Vec3;
        offset: Vec3;
        rotation: Quat;
        density: f32;
        friction: f32;
        bounce: f32;
        trigger: boolean;

        constructor(options: HullColliderOptions = {}) {
            this.vertices = [...(options.vertices ?? [])];
            this.scale = options.scale ?? Vec3.one;
            this.offset = options.offset ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.density = options.density ?? 1000;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
            this.trigger = options.trigger ?? false;
        }
    }

    export interface MeshColliderOptions {
        readonly vertices?: readonly Vec3[];
        readonly indices?: readonly i32[];
        readonly scale?: Vec3;
        readonly offset?: Vec3;
        readonly rotation?: Quat;
        readonly friction?: f32;
        readonly bounce?: f32;
    }

    /** A 3D static triangle mesh collider (`Box3D.MeshCollider`). */
    export class MeshCollider implements PhysicsComponent<MeshColliderOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.MeshCollider";
        declare readonly __override?: MeshColliderOptions;
        vertices: Vec3[];
        indices: i32[];
        scale: Vec3;
        offset: Vec3;
        rotation: Quat;
        friction: f32;
        bounce: f32;

        constructor(options: MeshColliderOptions = {}) {
            this.vertices = [...(options.vertices ?? [])];
            this.indices = [...(options.indices ?? [])];
            this.scale = options.scale ?? Vec3.one;
            this.offset = options.offset ?? Vec3.zero;
            this.rotation = options.rotation ?? Quat.identity;
            this.friction = options.friction ?? 0.6;
            this.bounce = options.bounce ?? 0;
        }
    }

    export interface CharacterControllerOptions {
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
        /** Motions shorter than this are ignored in meters (default `0.001`). */
        readonly minMoveDistance?: f32;
        /** Off, `move`/`simpleMove` do nothing and nothing collides with it (default `true`). */
        readonly enabled?: boolean;
        /** Off, other bodies pass through it while its own moves still collide (default `true`). */
        readonly detectCollisions?: boolean;
    }

    /** A 3D kinematic character controller (`Box3D.CharacterController` + kinematic `Box3D.Body` + `Box3D.Capsule`). */
    export class CharacterController implements PhysicsComponent<CharacterControllerOptions> {
        readonly [PHYSICS_COMPONENT] = "Box3D.CharacterController";
        declare readonly __override?: CharacterControllerOptions;
        radius: f32;
        height: f32;
        offset: Vec3;
        slopeLimit: f32;
        stepOffset: f32;
        skinWidth: f32;
        minMoveDistance: f32;
        enabled: boolean;
        detectCollisions: boolean;
        readonly velocity: Vec3;
        readonly collisionFlags: i32;

        constructor(options: CharacterControllerOptions = {}) {
            this.radius = options.radius ?? 0.5;
            this.height = options.height ?? 2;
            this.offset = options.offset ?? Vec3.zero;
            this.slopeLimit = options.slopeLimit ?? 45;
            this.stepOffset = options.stepOffset ?? 0.3;
            this.skinWidth = options.skinWidth ?? 0.08;
            this.minMoveDistance = options.minMoveDistance ?? 0.001;
            this.enabled = options.enabled ?? true;
            this.detectCollisions = options.detectCollisions ?? true;
            this.velocity = Vec3.zero;
            this.collisionFlags = 0;
        }

        /** True when the last `move` / `simpleMove` touched ground below (`(collisionFlags & 4) !== 0`). */
        get isGrounded(): boolean {
            return (this.collisionFlags & 4) !== 0;
        }

        /** Moves the character by `motion` (meters this tick) with slide and step-up; returns collision flags (1 sides, 2 above, 4 below). Simulated code's. */
        move(_motion: Vec3): i32 {
            throw simulatedOnly("Physics3D.CharacterController.move(...)");
        }

        /** Moves horizontally at `speed` (m/s) while applying gravity; returns whether the character is grounded. Simulated code's. */
        simpleMove(_speed: Vec3): boolean {
            throw simulatedOnly("Physics3D.CharacterController.simpleMove(...)");
        }
    }

    /** Shapes supported by 3D `cast`, `castAll` and `overlap` queries. */
    export type CastShape = BoxCollider | SphereCollider | CapsuleCollider;

    /** Two 3D bodies started touching (or entered a trigger). Heard with `@on(Physics3D.Touched)`. */
    export class Touched {
        declare readonly other: Simulated | null;
        declare readonly part: Simulated | null;
        declare readonly otherPart: Simulated | null;
        declare readonly trigger: boolean;
    }

    /** Two 3D bodies stopped touching (or left a trigger). Heard with `@on(Physics3D.Parted)`. */
    export class Parted {
        declare readonly other: Simulated | null;
        declare readonly part: Simulated | null;
        declare readonly otherPart: Simulated | null;
        declare readonly trigger: boolean;
    }

    /** Two 3D bodies collided faster than `Physics3D.hitSpeed`. Heard with `@on(Physics3D.Hit)`. */
    export class Hit {
        declare readonly other: Simulated | null;
        declare readonly point: Vec3;
        declare readonly normal: Vec3;
        declare readonly speed: f32;
    }

    /** A breakable 3D joint broke. Heard with `@on(Physics3D.JointBroke)`. */
    export class JointBroke {
        declare readonly joint: Simulated | null;
        declare readonly other: Simulated | null;
        declare readonly force: Vec3;
        declare readonly torque: Vec3;
    }

    /** Result of a 3D raycast or shape cast (`Box3D.RayHit`). */
    export interface RayHit {
        readonly entity: Simulated | null;
        readonly part: Simulated | null;
        readonly point: Vec3;
        readonly normal: Vec3;
        readonly fraction: f32;
    }

    export interface QueryOptions {
        readonly ignore?: EntityTarget | null;
        readonly includeSensors?: boolean;
        readonly category?: i32;
        readonly mask?: i32;
        /** Query lag-compensated historical collider state at the owning player's view time (requires `purr({ maxRewind })`). */
        readonly rewind?: boolean;
    }

    export interface CastOptions extends QueryOptions {
        readonly rotation?: Quat;
        readonly includeStart?: boolean;
    }

    export interface OverlapOptions {
        readonly rotation?: Quat;
        readonly includeSensors?: boolean;
        readonly category?: i32;
        readonly mask?: i32;
        /** Query lag-compensated historical collider state at the owning player's view time (requires `purr({ maxRewind })`). */
        readonly rewind?: boolean;
    }

    /** Casts a 3D ray from `from` to `to`, returning the first hit or `null`. Simulated code's. */
    export function raycast(_from: Vec3, _to: Vec3, _options?: QueryOptions): RayHit | null {
        throw simulatedOnly("Physics3D.raycast(...)");
    }

    /** Casts a 3D ray from `from` to `to`, returning all hits nearest-first. Simulated code's. */
    export function raycastAll(_from: Vec3, _to: Vec3, _options?: QueryOptions): RayHit[] {
        throw simulatedOnly("Physics3D.raycastAll(...)");
    }

    /** Sweeps a 3D shape from `from` to `to`, returning the first hit or `null`. Simulated code's. */
    export function cast(_shape: CastShape, _from: Vec3, _to: Vec3, _options?: CastOptions): RayHit | null {
        throw simulatedOnly("Physics3D.cast(...)");
    }

    /** Sweeps a 3D shape from `from` to `to`, returning all hits nearest-first. Simulated code's. */
    export function castAll(_shape: CastShape, _from: Vec3, _to: Vec3, _options?: CastOptions): RayHit[] {
        throw simulatedOnly("Physics3D.castAll(...)");
    }

    /** Returns every entity whose body overlaps `shape` at `at`. Simulated code's. */
    export function overlap(_shape: CastShape, _at: Vec3, _options?: OverlapOptions): Simulated[] {
        throw simulatedOnly("Physics3D.overlap(...)");
    }

    /** Returns every entity currently inside `sensor`'s sensor shapes. Simulated code's. */
    export function inside(_sensor: EntityTarget): Simulated[] {
        throw simulatedOnly("Physics3D.inside(...)");
    }

    export interface JointOptions {
        readonly anchorA?: Vec3;
        readonly anchorB?: Vec3;
        readonly rotationA?: Quat;
        readonly rotationB?: Quat;
        readonly constraintHertz?: f32;
        readonly constraintDampingRatio?: f32;
        readonly enabled?: boolean;
        readonly collideConnected?: boolean;
        /** Force threshold (N) above which the joint breaks and fires `@on(Physics3D.JointBroke)` (0 = unbreakable). */
        readonly breakForce?: f32;
        /** Torque threshold (N·m) above which the joint breaks and fires `@on(Physics3D.JointBroke)` (0 = unbreakable). */
        readonly breakTorque?: f32;
    }

    export interface DistanceJointOptions extends JointOptions {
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

    export interface HingeJointOptions extends JointOptions {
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

    export interface SliderJointOptions extends JointOptions {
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

    export interface BallJointOptions extends JointOptions {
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

    export interface FixedJointOptions extends JointOptions {
        readonly linearHertz?: f32;
        readonly angularHertz?: f32;
        readonly linearDampingRatio?: f32;
        readonly angularDampingRatio?: f32;
    }

    export interface WheelJointOptions extends JointOptions {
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

    export interface IgnoreCollisionOptions extends JointOptions {}

    /** Spawns a 3D distance joint between bodies `a` and `b`. Simulated code's. */
    export function distanceJoint(_a: EntityTarget, _b: EntityTarget, _options?: DistanceJointOptions): EntityHandle {
        throw simulatedOnly("Physics3D.distanceJoint(...)");
    }

    /** Spawns a 3D hinge joint between bodies `a` and `b`. Simulated code's. */
    export function hingeJoint(_a: EntityTarget, _b: EntityTarget, _options?: HingeJointOptions): EntityHandle {
        throw simulatedOnly("Physics3D.hingeJoint(...)");
    }

    /** Spawns a 3D slider joint between bodies `a` and `b`. Simulated code's. */
    export function sliderJoint(_a: EntityTarget, _b: EntityTarget, _options?: SliderJointOptions): EntityHandle {
        throw simulatedOnly("Physics3D.sliderJoint(...)");
    }

    /** Spawns a 3D ball-and-socket joint between bodies `a` and `b`. Simulated code's. */
    export function ballJoint(_a: EntityTarget, _b: EntityTarget, _options?: BallJointOptions): EntityHandle {
        throw simulatedOnly("Physics3D.ballJoint(...)");
    }

    /** Spawns a 3D fixed joint between bodies `a` and `b`. Simulated code's. */
    export function fixedJoint(_a: EntityTarget, _b: EntityTarget, _options?: FixedJointOptions): EntityHandle {
        throw simulatedOnly("Physics3D.fixedJoint(...)");
    }

    /** Spawns a 3D wheel joint between bodies `a` and `b`. Simulated code's. */
    export function wheelJoint(_a: EntityTarget, _b: EntityTarget, _options?: WheelJointOptions): EntityHandle {
        throw simulatedOnly("Physics3D.wheelJoint(...)");
    }

    /** Disables collision between bodies `a` and `b`. Simulated code's. */
    export function ignoreCollision(_a: EntityTarget, _b: EntityTarget, _options?: IgnoreCollisionOptions): EntityHandle {
        throw simulatedOnly("Physics3D.ignoreCollision(...)");
    }
}
