/** A 32-bit float in the match: what `number` is in simulated code. */
export type f32 = number;
/** A 32-bit integer in the match (`hp: i32 = 3`): a `number` in TypeScript, a whole one. */
export type i32 = number;
/** Two numbers: a point or a direction on a plane. Immutable: each operation gives a new one. */
export declare class Vec2 {
    static readonly zero: Vec2;
    static readonly one: Vec2;
    readonly x: f32;
    readonly y: f32;
    constructor(x?: f32, y?: f32);
    add(v: Vec2): Vec2;
    sub(v: Vec2): Vec2;
    /** Each part times the other's. */
    mul(v: Vec2): Vec2;
    scale(s: f32): Vec2;
    div(s: f32): Vec2;
    neg(): Vec2;
    dot(v: Vec2): f32;
    length(): f32;
    lengthSq(): f32;
    distance(v: Vec2): f32;
    /** The same direction, one long; zero for a vector too short to have one. */
    normalized(): Vec2;
    lerp(to: Vec2, t: f32): Vec2;
    equals(v: Vec2): boolean;
    toString(): string;
}
/** Three numbers: a point or a direction in space. Immutable: each operation gives a new one. */
export declare class Vec3 {
    static readonly zero: Vec3;
    static readonly one: Vec3;
    static readonly up: Vec3;
    static readonly down: Vec3;
    static readonly right: Vec3;
    static readonly left: Vec3;
    /** +z, the way a rotation's front faces. */
    static readonly forward: Vec3;
    static readonly back: Vec3;
    readonly x: f32;
    readonly y: f32;
    readonly z: f32;
    constructor(x?: f32, y?: f32, z?: f32);
    add(v: Vec3): Vec3;
    sub(v: Vec3): Vec3;
    /** Each part times the other's. */
    mul(v: Vec3): Vec3;
    scale(s: f32): Vec3;
    div(s: f32): Vec3;
    neg(): Vec3;
    dot(v: Vec3): f32;
    cross(v: Vec3): Vec3;
    length(): f32;
    lengthSq(): f32;
    distance(v: Vec3): f32;
    /** The same direction, one long; zero for a vector too short to have one. */
    normalized(): Vec3;
    lerp(to: Vec3, t: f32): Vec3;
    /** At most `step` closer to `to`, never past it. */
    moveTowards(to: Vec3, step: f32): Vec3;
    equals(v: Vec3): boolean;
    toString(): string;
}
/** A rotation. Immutable: each operation gives a new one. */
export declare class Quat {
    static readonly identity: Quat;
    readonly x: f32;
    readonly y: f32;
    readonly z: f32;
    readonly w: f32;
    constructor(x?: f32, y?: f32, z?: f32, w?: f32);
    /** A turn of `angle` radians about `axis`. */
    static axisAngle(axis: Vec3, angle: f32): Quat;
    /** Turns about z, then x, then y, in radians (Unity's order). */
    static euler(x: f32, y: f32, z: f32): Quat;
    /** The rotation that faces +z along `forward`, with +y toward `up`. */
    static lookRotation(forward: Vec3, up?: Vec3): Quat;
    /** `q`'s rotation, then this one's. */
    mul(q: Quat): Quat;
    /** `v` turned by this rotation. */
    rotate(v: Vec3): Vec3;
    inverse(): Quat;
    /** The way this rotation's front (+z) faces. */
    forward(): Vec3;
    equals(q: Quat): boolean;
    toString(): string;
}
//# sourceMappingURL=math.d.ts.map