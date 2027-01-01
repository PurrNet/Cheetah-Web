/** A 32-bit float. `number` means this in simulated code. */
export type f32 = number;
/** A 32-bit whole number, like `hp: i32 = 3`. */
export type i32 = number;
/** A 2D point or direction. Immutable, so each operation returns a new one. */
export declare class Vec2 {
    /** `(0, 0)`. */
    static readonly zero: Vec2;
    /** `(1, 1)`. */
    static readonly one: Vec2;
    /** Its x. */
    readonly x: f32;
    /** Its y. */
    readonly y: f32;
    constructor(x?: f32, y?: f32);
    /** The two added together. */
    add(v: Vec2): Vec2;
    /** This one minus the other: the way from `v` to here. */
    sub(v: Vec2): Vec2;
    /** Multiplies each component by the other's. */
    mul(v: Vec2): Vec2;
    /** Multiplies each component by a number. */
    scale(s: f32): Vec2;
    /** Divides each component by a number. */
    div(s: f32): Vec2;
    /** The opposite way. */
    neg(): Vec2;
    /** The dot product: above 0 when the two point the same way, 0 at a right angle, below 0 when they point apart. */
    dot(v: Vec2): f32;
    /** How long it is. */
    length(): f32;
    /** Its length times itself, which is cheaper to work out than `length()`. */
    lengthSq(): f32;
    /** How far it is from here to `v`. */
    distance(v: Vec2): f32;
    /** The same direction with length 1, or zero for a vector too short to have one. */
    normalized(): Vec2;
    /** The point between here and `to`: `t` is 0 for here, 1 for `to`, and 0.5 for half way. */
    lerp(to: Vec2, t: f32): Vec2;
    /** A number from 0 to 2147483647, the same on every machine for the same value: `cell.hash() % 6`. */
    hash(): i32;
    /** Whether the two are exactly the same. */
    equals(v: Vec2): boolean;
    /** As text, like `(1, 2)`. */
    toString(): string;
}
/** A 3D point or direction. Immutable, so each operation returns a new one. */
export declare class Vec3 {
    /** `(0, 0, 0)`. */
    static readonly zero: Vec3;
    /** `(1, 1, 1)`. */
    static readonly one: Vec3;
    /** `(0, 1, 0)`. */
    static readonly up: Vec3;
    /** `(0, -1, 0)`. */
    static readonly down: Vec3;
    /** `(1, 0, 0)`. */
    static readonly right: Vec3;
    /** `(-1, 0, 0)`. */
    static readonly left: Vec3;
    /** +z, the direction an unrotated object faces. */
    static readonly forward: Vec3;
    /** `(0, 0, -1)`. */
    static readonly back: Vec3;
    /** Its x. */
    readonly x: f32;
    /** Its y. */
    readonly y: f32;
    /** Its z. */
    readonly z: f32;
    constructor(x?: f32, y?: f32, z?: f32);
    /** The two added together. */
    add(v: Vec3): Vec3;
    /** This one minus the other: the way from `v` to here. */
    sub(v: Vec3): Vec3;
    /** Multiplies each component by the other's. */
    mul(v: Vec3): Vec3;
    /** Multiplies each component by a number. */
    scale(s: f32): Vec3;
    /** Divides each component by a number. */
    div(s: f32): Vec3;
    /** The opposite way. */
    neg(): Vec3;
    /** The dot product: above 0 when the two point the same way, 0 at a right angle, below 0 when they point apart. */
    dot(v: Vec3): f32;
    /** The cross product: a vector at a right angle to both. */
    cross(v: Vec3): Vec3;
    /** How long it is. */
    length(): f32;
    /** Its length times itself, which is cheaper to work out than `length()`. */
    lengthSq(): f32;
    /** How far it is from here to `v`. */
    distance(v: Vec3): f32;
    /** The same direction with length 1, or zero for a vector too short to have one. */
    normalized(): Vec3;
    /** The point between here and `to`: `t` is 0 for here, 1 for `to`, and 0.5 for half way. */
    lerp(to: Vec3, t: f32): Vec3;
    /** Moves up to `step` toward `to`, without passing it. */
    moveTowards(to: Vec3, step: f32): Vec3;
    /** A number from 0 to 2147483647, the same on every machine for the same value: `cell.hash() % 6`. */
    hash(): i32;
    /** Whether the two are exactly the same. */
    equals(v: Vec3): boolean;
    /** As text, like `(1, 2, 3)`. */
    toString(): string;
}
/** A rotation. Immutable, so each operation returns a new one. */
export declare class Quat {
    /** No rotation. */
    static readonly identity: Quat;
    /** The x of the quaternion, not an angle. */
    readonly x: f32;
    /** The y of the quaternion, not an angle. */
    readonly y: f32;
    /** The z of the quaternion, not an angle. */
    readonly z: f32;
    /** The w of the quaternion. */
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
    /** The rotation that undoes this one. */
    inverse(): Quat;
    /** The direction this rotation faces (+z). */
    forward(): Vec3;
    /** A number from 0 to 2147483647, the same on every machine for the same value: `cell.hash() % 6`. */
    hash(): i32;
    /** Whether the two are exactly the same. */
    equals(q: Quat): boolean;
    /** As text, like `(0, 0, 0, 1)`. */
    toString(): string;
}
//# sourceMappingURL=math.d.ts.map