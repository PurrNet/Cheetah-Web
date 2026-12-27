import { type PType, type SimEntity, type SimEntitySlot, type SimStruct } from "./model.js";
export declare const WHEEL_COMPONENT = "Box3D.Wheel";
/** One of a defined entity's physics components. */
export type PhysicsSlot = Extract<SimEntitySlot, {
    kind: "physics";
}>;
export type WheelSlot = PhysicsSlot & {
    readonly tsName: "WheelCollider";
};
export declare function isWheel(slot: SimEntitySlot): slot is WheelSlot;
/** The wheels of a defined entity, in the order it names them. */
export declare function wheelsOf(ent: SimEntity): WheelSlot[];
/** What a member of a wheel is: how it is read of the Wheel, and how a value is put in it (absent: read-only). */
export interface WheelMember {
    readonly type: PType | "friction" | "spring";
    /** The Wheel's field, where the member is one as it is. */
    readonly field?: string;
    /** Read of `w`, the Wheel. */
    readonly read: (w: string) => string;
    /** What the Wheel's field is set to, for a value: Unity's own limits. */
    readonly hold?: (v: string) => string;
    /** The statement that sets it, where that's no field of its own. */
    readonly set?: (w: string, v: string) => string;
}
export declare const SPRING_FIELDS: Readonly<Record<string, WheelMember>>;
export declare const WHEEL_MEMBERS: Readonly<Record<string, WheelMember>>;
/** The methods that change the wheel, each a statement of its own. */
export declare const WHEEL_CHANGES: ReadonlySet<string>;
/** A wheel's methods, in the order a message lists them. */
export declare const WHEEL_METHODS: readonly string[];
/** Why what other colliders have is refused of a wheel, with what to write. */
export declare const WHEEL_REFUSED: Readonly<Record<string, string>>;
/** Physics3D's values that are a wheel's, each a struct of the match's (structs.md). */
export declare const WHEEL_STRUCTS: Readonly<Record<string, {
    readonly purr: string;
    readonly own: "game" | "package";
    readonly fields: Readonly<Record<string, PType>>;
}>>;
/** A new wheel's frictions, as the package's Wheel has them: what a partial curve in defineEntity or spawn starts from. */
export declare const FRICTION_DEFAULTS: Readonly<Record<string, Readonly<Record<string, string>>>>;
/** A WheelHit's fields, TypeScript's name to Box3D.WheelGround's and its type. */
export declare const WHEEL_HIT_FIELDS: Readonly<Record<string, readonly [string, PType]>>;
/** What the code calls of a wheel, each written once where a game's code calls it. */
export declare const WHEEL_SUPPORT: Readonly<Record<string, readonly string[]>>;
/** purr's own TrackedTransform, for the declaration that names it. */
export declare function trackedStruct(node: SimStruct["node"]): SimStruct;
/** The struct of the match's that one of WHEEL_STRUCTS is, for the declaration that names it. */
export declare function wheelStruct(name: string, node: SimStruct["node"]): SimStruct;
//# sourceMappingURL=wheels.d.ts.map