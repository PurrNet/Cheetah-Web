/** A 32-bit float. `number` means this in simulated code. */
export type f32 = number;
/** A 32-bit whole number, like `hp: i32 = 3`. */
export type i32 = number;
/** A 2D point or direction. Immutable, so each operation returns a new one. */
export declare class Vec2 {
    static readonly zero: Vec2;
    static readonly one: Vec2;
    readonly x: f32;
    readonly y: f32;
    constructor(x?: f32, y?: f32);
    add(v: Vec2): Vec2;
    sub(v: Vec2): Vec2;
    /** Multiplies each component by the other's. */
    mul(v: Vec2): Vec2;
    scale(s: f32): Vec2;
    div(s: f32): Vec2;
    neg(): Vec2;
    dot(v: Vec2): f32;
    length(): f32;
    lengthSq(): f32;
    distance(v: Vec2): f32;
    /** The same direction with length 1, or zero for a vector too short to have one. */
    normalized(): Vec2;
    lerp(to: Vec2, t: f32): Vec2;
    /** A number from 0 to 2147483647, the same on every machine for the same value: `cell.hash() % 6`. */
    hash(): i32;
    equals(v: Vec2): boolean;
    toString(): string;
}
/** A 3D point or direction. Immutable, so each operation returns a new one. */
export declare class Vec3 {
    static readonly zero: Vec3;
    static readonly one: Vec3;
    static readonly up: Vec3;
    static readonly down: Vec3;
    static readonly right: Vec3;
    static readonly left: Vec3;
    /** +z, the direction an unrotated object faces. */
    static readonly forward: Vec3;
    static readonly back: Vec3;
    readonly x: f32;
    readonly y: f32;
    readonly z: f32;
    constructor(x?: f32, y?: f32, z?: f32);
    add(v: Vec3): Vec3;
    sub(v: Vec3): Vec3;
    /** Multiplies each component by the other's. */
    mul(v: Vec3): Vec3;
    scale(s: f32): Vec3;
    div(s: f32): Vec3;
    neg(): Vec3;
    dot(v: Vec3): f32;
    cross(v: Vec3): Vec3;
    length(): f32;
    lengthSq(): f32;
    distance(v: Vec3): f32;
    /** The same direction with length 1, or zero for a vector too short to have one. */
    normalized(): Vec3;
    lerp(to: Vec3, t: f32): Vec3;
    /** Moves up to `step` toward `to`, without passing it. */
    moveTowards(to: Vec3, step: f32): Vec3;
    /** A number from 0 to 2147483647, the same on every machine for the same value: `cell.hash() % 6`. */
    hash(): i32;
    equals(v: Vec3): boolean;
    toString(): string;
}
/** A rotation. Immutable, so each operation returns a new one. */
export declare class Quat {
    static readonly identity: Quat;
    readonly x: f32;
    readonly y: f32;
    readonly z: f32;
    readonly w: f32;
    constructor(x?: f32, y?: f32, z?: f32, w?: f32);
    /** A rotation of `angle` radians about `axis`. */
    static axisAngle(axis: Vec3, angle: f32): Quat;
    /** Rotates about z, then x, then y, in radians (Unity's order). */
    static euler(x: f32, y: f32, z: f32): Quat;
    /** The rotation that faces +z along `forward`, with +y toward `up`. Along `up` itself, it's the shortest turn from +z. */
    static lookRotation(forward: Vec3, up?: Vec3): Quat;
    /** The shortest turn from +z to `f`, which has length 1 and isn't -z. */
    private static shortest;
    /** Applies `q`'s rotation, then this one. */
    mul(q: Quat): Quat;
    /** `v` rotated by this. */
    rotate(v: Vec3): Vec3;
    inverse(): Quat;
    /** The direction this rotation faces (+z). */
    forward(): Vec3;
    /** A number from 0 to 2147483647, the same on every machine for the same value: `cell.hash() % 6`. */
    hash(): i32;
    equals(q: Quat): boolean;
    toString(): string;
}
//# sourceMappingURL=math.d.ts.map