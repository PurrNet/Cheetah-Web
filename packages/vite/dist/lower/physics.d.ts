import { type PType } from "./model.js";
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
export declare const PHYSICS3D_COMPONENTS: Readonly<Record<string, PhysicsCompSpec>>;
export declare const PHYSICS2D_COMPONENTS: Readonly<Record<string, PhysicsCompSpec>>;
export declare function physicsComponentSpec(dim: PhysicsDim, tsName: string): PhysicsCompSpec | undefined;
export declare function physicsComponentFromOwn(own: string | undefined): PhysicsCompSpec | undefined;
export interface PhysicsEventField {
    readonly purr: string;
    readonly type: PType;
}
export declare const PHYSICS3D_EVENTS: Readonly<Record<string, Readonly<Record<string, PhysicsEventField>>>>;
export declare const PHYSICS2D_EVENTS: Readonly<Record<string, Readonly<Record<string, PhysicsEventField>>>>;
export declare function physicsEventFields(dim: PhysicsDim, name: string): Readonly<Record<string, PhysicsEventField>> | undefined;
export declare const PHYSICS_WORLD_SETTINGS: Readonly<Record<PhysicsDim, Readonly<Record<string, PType>>>>;
export interface JointSpec {
    readonly purr: string;
    readonly fields: Readonly<Record<string, PType>>;
}
export declare const PHYSICS3D_JOINTS: Readonly<Record<string, JointSpec>>;
export declare const PHYSICS2D_JOINTS: Readonly<Record<string, JointSpec>>;
export declare function jointCommonFields(dim: PhysicsDim): Readonly<Record<string, PType>>;
export declare function jointSpec(dim: PhysicsDim, name: string): JointSpec | undefined;
export declare function bodyTypePurr(literal: string): string | null;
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
export declare function mergeTilemapCells(columns: number, rows: number, solid: readonly boolean[]): MergedTileRect[];
//# sourceMappingURL=physics.d.ts.map