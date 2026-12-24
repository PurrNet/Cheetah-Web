// Physics3D (Box3D) and Physics2D (Box2D) component, event, query, joint and tilemap lowering metadata.
// Mirrors packages/box3d/box3d.purr and packages/box2d/box2d.purr field-for-field.

import {
    BODY_TYPE, BOOL, FLOAT, INT, QUAT, VEC2, VEC3,
    type PType,
} from "./model.js";

export type PhysicsDim = 2 | 3;

export interface PhysicsFieldSpec {
    /** Purr field name on the target component. */
    readonly purr: string;
    /** TypeScript/lowerer PType for this field. */
    readonly type: PType;
    /** Which Purr component holds this field: "self" (the component itself), "filter" (CollisionFilter), "settings" (BodySettings, 3D only), or "capsule" (Box3D.Capsule for CharacterController). */
    readonly target: "self" | "filter" | "settings" | "capsule";
    /** True when Purr stores this field as `long` (CollisionFilter.category / mask). */
    readonly asLong?: boolean;
    /** True when Purr stores the opposite: a collider's `enabled` is its shape's `off`. */
    readonly not?: boolean;
}

export interface PhysicsCompSpec {
    readonly dim: PhysicsDim;
    /** TypeScript class name inside Physics3D / Physics2D (e.g. "Body", "BoxCollider"). */
    readonly tsName: string;
    /** Unqualified Purr component name under `using Box3D;` / `using Box2D;` (e.g. "Body", "Box", "Tilemap"). */
    readonly purr: string;
    /** Qualified schema name for runtime binding (e.g. "Box3D.Body"). */
    readonly schemaName: string;
    /** True for collider shapes (can be attached directly or as `Part`). */
    readonly isCollider: boolean;
    /** Field map: TS property/option name -> Purr field spec. */
    readonly fields: Readonly<Record<string, PhysicsFieldSpec>>;
}

const VEC3_LIST: PType = { k: "list", of: VEC3 };
const VEC2_LIST: PType = { k: "list", of: VEC2 };
const INT_LIST: PType = { k: "list", of: INT };
const ANY_ENTITY: PType = { k: "entity", of: null };

function self(purr: string, type: PType): PhysicsFieldSpec {
    return { purr, type, target: "self" };
}

/** A collider's `enabled`. */
const ENABLED: PhysicsFieldSpec = { purr: "off", type: BOOL, target: "self", not: true };

function filter(purr: string, asLong = false): PhysicsFieldSpec {
    return { purr, type: INT, target: "filter", ...(asLong ? { asLong: true } : {}) };
}

function settings(purr: string, type: PType): PhysicsFieldSpec {
    return { purr, type, target: "settings" };
}

function capsule(purr: string, type: PType): PhysicsFieldSpec {
    return { purr, type, target: "capsule" };
}

export const PHYSICS3D_COMPONENTS: Readonly<Record<string, PhysicsCompSpec>> = {
    Body: {
        dim: 3, tsName: "Body", purr: "Body", schemaName: "Box3D.Body", isCollider: false,
        fields: {
            type: self("type", BODY_TYPE),
            position: self("position", VEC3),
            rotation: self("rotation", QUAT),
            velocity: self("velocity", VEC3),
            angularVelocity: self("angularVelocity", VEC3),
            impulse: self("impulse", VEC3),
            angularImpulse: self("angularImpulse", VEC3),
            gravityScale: self("gravityScale", FLOAT),
            linearDamping: self("linearDamping", FLOAT),
            angularDamping: self("angularDamping", FLOAT),
            bullet: self("bullet", BOOL),
            asleep: self("asleep", BOOL),
            rewind: self("rewind", BOOL),
            mass: self("mass", FLOAT),
            layer: filter("category", true),
            mask: filter("mask", true),
            group: filter("group", false),
            force: settings("force", VEC3),
            torque: settings("torque", VEC3),
            sleepSpeed: settings("sleepSpeed", FLOAT),
            enabled: settings("enabled", BOOL),
            sleeping: settings("sleeping", BOOL),
            lockPositionX: settings("lockPositionX", BOOL),
            lockPositionY: settings("lockPositionY", BOOL),
            lockPositionZ: settings("lockPositionZ", BOOL),
            lockRotationX: settings("lockRotationX", BOOL),
            lockRotationY: settings("lockRotationY", BOOL),
            lockRotationZ: settings("lockRotationZ", BOOL),
        },
    },
    BoxCollider: {
        dim: 3, tsName: "BoxCollider", purr: "Box", schemaName: "Box3D.Box", isCollider: true,
        fields: {
            size: self("size", VEC3),
            offset: self("offset", VEC3),
            rotation: self("rotation", QUAT),
            density: self("density", FLOAT),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            trigger: self("sensor", BOOL),
            enabled: ENABLED,
        },
    },
    SphereCollider: {
        dim: 3, tsName: "SphereCollider", purr: "Sphere", schemaName: "Box3D.Sphere", isCollider: true,
        fields: {
            radius: self("radius", FLOAT),
            offset: self("offset", VEC3),
            density: self("density", FLOAT),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            trigger: self("sensor", BOOL),
            enabled: ENABLED,
        },
    },
    CapsuleCollider: {
        dim: 3, tsName: "CapsuleCollider", purr: "Capsule", schemaName: "Box3D.Capsule", isCollider: true,
        fields: {
            radius: self("radius", FLOAT),
            height: self("height", FLOAT),
            offset: self("offset", VEC3),
            rotation: self("rotation", QUAT),
            density: self("density", FLOAT),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            trigger: self("sensor", BOOL),
            enabled: ENABLED,
        },
    },
    HullCollider: {
        dim: 3, tsName: "HullCollider", purr: "HullCollider", schemaName: "Box3D.HullCollider", isCollider: true,
        fields: {
            vertices: self("vertices", VEC3_LIST),
            scale: self("scale", VEC3),
            offset: self("offset", VEC3),
            rotation: self("rotation", QUAT),
            density: self("density", FLOAT),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            trigger: self("sensor", BOOL),
            enabled: ENABLED,
        },
    },
    MeshCollider: {
        dim: 3, tsName: "MeshCollider", purr: "MeshCollider", schemaName: "Box3D.MeshCollider", isCollider: true,
        fields: {
            vertices: self("vertices", VEC3_LIST),
            indices: self("indices", INT_LIST),
            scale: self("scale", VEC3),
            offset: self("offset", VEC3),
            rotation: self("rotation", QUAT),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            enabled: ENABLED,
        },
    },
    // Its members are wheels.ts's: several aren't a field of the package's Wheel as it is
    WheelCollider: { dim: 3, tsName: "WheelCollider", purr: "Wheel", schemaName: "Box3D.Wheel", isCollider: false, fields: {} },
    CharacterController: {
        dim: 3, tsName: "CharacterController", purr: "CharacterController", schemaName: "Box3D.CharacterController", isCollider: false,
        fields: {
            radius: capsule("radius", FLOAT),
            height: capsule("height", FLOAT),
            offset: capsule("offset", VEC3),
            slopeLimit: self("slopeLimit", FLOAT),
            stepOffset: self("stepOffset", FLOAT),
            skinWidth: self("skinWidth", FLOAT),
            minMoveDistance: self("minMoveDistance", FLOAT),
            velocity: self("velocity", VEC3),
            collisionFlags: self("collisionFlags", INT),
            enabled: self("enabled", BOOL),
            detectCollisions: self("detectCollisions", BOOL),
        },
    },
};

export const PHYSICS2D_COMPONENTS: Readonly<Record<string, PhysicsCompSpec>> = {
    Body: {
        dim: 2, tsName: "Body", purr: "Body", schemaName: "Box2D.Body", isCollider: false,
        fields: {
            type: self("type", BODY_TYPE),
            position: self("position", VEC2),
            angle: self("angle", FLOAT),
            velocity: self("velocity", VEC2),
            spin: self("spin", FLOAT),
            impulse: self("impulse", VEC2),
            turn: self("turn", FLOAT),
            gravityScale: self("gravityScale", FLOAT),
            linearDamping: self("linearDamping", FLOAT),
            angularDamping: self("angularDamping", FLOAT),
            sleepSpeed: self("sleepSpeed", FLOAT),
            fixedRotation: self("fixedRotation", BOOL),
            bullet: self("bullet", BOOL),
            asleep: self("asleep", BOOL),
            rewind: self("rewind", BOOL),
            lockPositionX: self("lockPositionX", BOOL),
            lockPositionY: self("lockPositionY", BOOL),
            paused: self("paused", BOOL),
            layer: filter("category", true),
            mask: filter("mask", true),
            group: filter("group", false),
        },
    },
    BoxCollider: {
        dim: 2, tsName: "BoxCollider", purr: "Box", schemaName: "Box2D.Box", isCollider: true,
        fields: {
            size: self("size", VEC2),
            offset: self("offset", VEC2),
            density: self("density", FLOAT),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            trigger: self("sensor", BOOL),
            enabled: ENABLED,
        },
    },
    CircleCollider: {
        dim: 2, tsName: "CircleCollider", purr: "Circle", schemaName: "Box2D.Circle", isCollider: true,
        fields: {
            radius: self("radius", FLOAT),
            offset: self("offset", VEC2),
            density: self("density", FLOAT),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            trigger: self("sensor", BOOL),
            enabled: ENABLED,
        },
    },
    CapsuleCollider: {
        dim: 2, tsName: "CapsuleCollider", purr: "Capsule", schemaName: "Box2D.Capsule", isCollider: true,
        fields: {
            a: self("a", VEC2),
            b: self("b", VEC2),
            radius: self("radius", FLOAT),
            density: self("density", FLOAT),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            trigger: self("sensor", BOOL),
            enabled: ENABLED,
        },
    },
    PolygonCollider: {
        dim: 2, tsName: "PolygonCollider", purr: "Polygon", schemaName: "Box2D.Polygon", isCollider: true,
        fields: {
            points: self("points", VEC2_LIST),
            radius: self("radius", FLOAT),
            density: self("density", FLOAT),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            trigger: self("sensor", BOOL),
            enabled: ENABLED,
        },
    },
    SegmentCollider: {
        dim: 2, tsName: "SegmentCollider", purr: "Segment", schemaName: "Box2D.Segment", isCollider: true,
        fields: {
            a: self("a", VEC2),
            b: self("b", VEC2),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            trigger: self("sensor", BOOL),
            enabled: ENABLED,
        },
    },
    ChainCollider: {
        dim: 2, tsName: "ChainCollider", purr: "Chain", schemaName: "Box2D.Chain", isCollider: true,
        fields: {
            points: self("points", VEC2_LIST),
            friction: self("friction", FLOAT),
            bounce: self("bounce", FLOAT),
            loop: self("loop", BOOL),
            enabled: ENABLED,
        },
    },
    TilemapCollider: {
        dim: 2, tsName: "TilemapCollider", purr: "Tilemap", schemaName: "Box2D.Box", isCollider: true,
        fields: {},
    },
};

export function physicsComponentSpec(dim: PhysicsDim, tsName: string): PhysicsCompSpec | undefined {
    return (dim === 3 ? PHYSICS3D_COMPONENTS : PHYSICS2D_COMPONENTS)[tsName];
}

export function physicsComponentFromOwn(own: string | undefined): PhysicsCompSpec | undefined {
    if (!own) return undefined;
    if (own.startsWith("Physics3D.")) return PHYSICS3D_COMPONENTS[own.slice("Physics3D.".length)];
    if (own.startsWith("Physics2D.")) return PHYSICS2D_COMPONENTS[own.slice("Physics2D.".length)];
    return undefined;
}

export interface PhysicsEventField {
    readonly purr: string;
    readonly type: PType;
}

const ev = (purr: string, type: PType): PhysicsEventField => ({ purr, type });

export const PHYSICS3D_EVENTS: Readonly<Record<string, Readonly<Record<string, PhysicsEventField>>>> = {
    Touched: { other: ev("other", ANY_ENTITY), part: ev("part", ANY_ENTITY), otherPart: ev("otherPart", ANY_ENTITY), trigger: ev("sensor", BOOL) },
    Parted: { other: ev("other", ANY_ENTITY), part: ev("part", ANY_ENTITY), otherPart: ev("otherPart", ANY_ENTITY), trigger: ev("sensor", BOOL) },
    Hit: { other: ev("other", ANY_ENTITY), point: ev("point", VEC3), normal: ev("normal", VEC3), speed: ev("speed", FLOAT) },
    JointBroke: { joint: ev("joint", ANY_ENTITY), other: ev("other", ANY_ENTITY), force: ev("force", VEC3), torque: ev("torque", VEC3) },
};

export const PHYSICS2D_EVENTS: Readonly<Record<string, Readonly<Record<string, PhysicsEventField>>>> = {
    Touched: { other: ev("other", ANY_ENTITY), part: ev("part", ANY_ENTITY), otherPart: ev("otherPart", ANY_ENTITY), trigger: ev("sensor", BOOL) },
    Parted: { other: ev("other", ANY_ENTITY), part: ev("part", ANY_ENTITY), otherPart: ev("otherPart", ANY_ENTITY), trigger: ev("sensor", BOOL) },
    Hit: { other: ev("other", ANY_ENTITY), part: ev("part", ANY_ENTITY), otherPart: ev("otherPart", ANY_ENTITY), point: ev("point", VEC2), normal: ev("normal", VEC2), speed: ev("speed", FLOAT) },
};

export function physicsEventFields(dim: PhysicsDim, name: string): Readonly<Record<string, PhysicsEventField>> | undefined {
    return (dim === 3 ? PHYSICS3D_EVENTS : PHYSICS2D_EVENTS)[name];
}

export const PHYSICS_WORLD_SETTINGS: Readonly<Record<PhysicsDim, Readonly<Record<string, PType>>>> = {
    3: { gravity: VEC3, substeps: INT, hitSpeed: FLOAT, bounceSpeed: FLOAT, sleeping: BOOL },
    2: { gravity: VEC2, substeps: INT, hitSpeed: FLOAT, bounceSpeed: FLOAT, sleeping: BOOL },
};

export interface JointSpec {
    readonly purr: string;
    readonly fields: Readonly<Record<string, PType>>;
}

const JOINT_COMMON_3D: Readonly<Record<string, PType>> = {
    anchorA: VEC3, anchorB: VEC3, rotationA: QUAT, rotationB: QUAT,
    constraintHertz: FLOAT, constraintDampingRatio: FLOAT, enabled: BOOL, collideConnected: BOOL,
};

const JOINT_COMMON_2D: Readonly<Record<string, PType>> = {
    anchorA: VEC2, anchorB: VEC2, angleA: FLOAT, angleB: FLOAT,
    constraintHertz: FLOAT, constraintDampingRatio: FLOAT, enabled: BOOL, collideConnected: BOOL,
};

const DISTANCE_FIELDS: Readonly<Record<string, PType>> = {
    length: FLOAT, lowerSpringForce: FLOAT, upperSpringForce: FLOAT, hertz: FLOAT, dampingRatio: FLOAT,
    minLength: FLOAT, maxLength: FLOAT, maxMotorForce: FLOAT, motorSpeed: FLOAT,
    enableSpring: BOOL, enableLimit: BOOL, enableMotor: BOOL,
};

const REVOLUTE_FIELDS: Readonly<Record<string, PType>> = {
    targetAngle: FLOAT, hertz: FLOAT, dampingRatio: FLOAT, lowerAngle: FLOAT, upperAngle: FLOAT,
    maxMotorTorque: FLOAT, motorSpeed: FLOAT, enableSpring: BOOL, enableLimit: BOOL, enableMotor: BOOL,
};

const PRISMATIC_FIELDS: Readonly<Record<string, PType>> = {
    hertz: FLOAT, dampingRatio: FLOAT, targetTranslation: FLOAT, lowerTranslation: FLOAT, upperTranslation: FLOAT,
    maxMotorForce: FLOAT, motorSpeed: FLOAT, enableSpring: BOOL, enableLimit: BOOL, enableMotor: BOOL,
};

const WELD_FIELDS: Readonly<Record<string, PType>> = {
    linearHertz: FLOAT, angularHertz: FLOAT, linearDampingRatio: FLOAT, angularDampingRatio: FLOAT,
};

export const PHYSICS3D_JOINTS: Readonly<Record<string, JointSpec>> = {
    distanceJoint: { purr: "DistanceJoint", fields: DISTANCE_FIELDS },
    hingeJoint: { purr: "RevoluteJoint", fields: REVOLUTE_FIELDS },
    sliderJoint: { purr: "PrismaticJoint", fields: PRISMATIC_FIELDS },
    ballJoint: {
        purr: "SphericalJoint",
        fields: {
            hertz: FLOAT, dampingRatio: FLOAT, targetRotation: QUAT, coneAngle: FLOAT,
            lowerTwistAngle: FLOAT, upperTwistAngle: FLOAT, maxMotorTorque: FLOAT, motorVelocity: VEC3,
            enableSpring: BOOL, enableConeLimit: BOOL, enableTwistLimit: BOOL, enableMotor: BOOL,
        },
    },
    fixedJoint: { purr: "WeldJoint", fields: WELD_FIELDS },
    wheelJoint: {
        purr: "WheelJoint",
        fields: {
            suspensionHertz: FLOAT, suspensionDampingRatio: FLOAT, lowerSuspensionLimit: FLOAT, upperSuspensionLimit: FLOAT,
            maxSpinTorque: FLOAT, spinSpeed: FLOAT, steeringHertz: FLOAT, steeringDampingRatio: FLOAT,
            targetSteeringAngle: FLOAT, maxSteeringTorque: FLOAT, lowerSteeringLimit: FLOAT, upperSteeringLimit: FLOAT,
            enableSuspensionSpring: BOOL, enableSuspensionLimit: BOOL, enableSpinMotor: BOOL,
            enableSteering: BOOL, enableSteeringLimit: BOOL,
        },
    },
    ignoreCollision: { purr: "FilterJoint", fields: {} },
};

export const PHYSICS2D_JOINTS: Readonly<Record<string, JointSpec>> = {
    distanceJoint: { purr: "DistanceJoint", fields: DISTANCE_FIELDS },
    hingeJoint: { purr: "RevoluteJoint", fields: REVOLUTE_FIELDS },
    sliderJoint: { purr: "PrismaticJoint", fields: PRISMATIC_FIELDS },
    fixedJoint: { purr: "WeldJoint", fields: WELD_FIELDS },
    wheelJoint: {
        purr: "WheelJoint",
        fields: {
            hertz: FLOAT, dampingRatio: FLOAT, lowerTranslation: FLOAT, upperTranslation: FLOAT,
            maxMotorTorque: FLOAT, motorSpeed: FLOAT, enableSpring: BOOL, enableLimit: BOOL, enableMotor: BOOL,
        },
    },
    motorJoint: {
        purr: "MotorJoint",
        fields: {
            linearVelocity: VEC2, angularVelocity: FLOAT, maxVelocityForce: FLOAT, maxVelocityTorque: FLOAT,
            linearHertz: FLOAT, linearDampingRatio: FLOAT, maxSpringForce: FLOAT,
            angularHertz: FLOAT, angularDampingRatio: FLOAT, maxSpringTorque: FLOAT,
        },
    },
    ignoreCollision: { purr: "FilterJoint", fields: {} },
};

export function jointCommonFields(dim: PhysicsDim): Readonly<Record<string, PType>> {
    return dim === 3 ? JOINT_COMMON_3D : JOINT_COMMON_2D;
}

export function jointSpec(dim: PhysicsDim, name: string): JointSpec | undefined {
    return (dim === 3 ? PHYSICS3D_JOINTS : PHYSICS2D_JOINTS)[name];
}

export function bodyTypePurr(literal: string): string | null {
    switch (literal) {
    case "static": return "BodyType.Static";
    case "kinematic": return "BodyType.Kinematic";
    case "dynamic": return "BodyType.Dynamic";
    default: return null;
    }
}

export interface MergedTileRect {
    readonly col: number;
    readonly row: number;
    readonly w: number;
    readonly h: number;
}

/**
 * Deterministic greedy maximal rectangle merger for 2D TilemapCollider grids.
 * Scans row-by-row (0..rows-1), col-by-col (0..columns-1), merging contiguous solid cells into maximal
 * axis-aligned rectangles so a multi-tile level compiles into a minimal number of `Box2D.Box` + `Box2D.Part` shapes.
 */
export function mergeTilemapCells(columns: number, rows: number, solid: readonly boolean[]): MergedTileRect[] {
    const visited = new Uint8Array(columns * rows);
    const rects: MergedTileRect[] = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            const idx = r * columns + c;
            if (!solid[idx] || visited[idx]) continue;
            let w = 1;
            while (c + w < columns && solid[r * columns + (c + w)] && !visited[r * columns + (c + w)]) w++;
            let h = 1;
            outer: while (r + h < rows) {
                for (let dc = 0; dc < w; dc++) {
                    const k = (r + h) * columns + (c + dc);
                    if (!solid[k] || visited[k]) break outer;
                }
                h++;
            }
            for (let dr = 0; dr < h; dr++) {
                for (let dc = 0; dc < w; dc++) {
                    visited[(r + dr) * columns + (c + dc)] = 1;
                }
            }
            rects.push({ col: c, row: r, w, h });
        }
    }
    return rects;
}
