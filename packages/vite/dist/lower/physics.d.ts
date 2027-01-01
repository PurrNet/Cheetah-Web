import { PACKAGE, type PType } from "./model.js";
export { PHYSICS2D_COMPONENTS, PHYSICS2D_EVENTS, PHYSICS2D_JOINTS, PHYSICS3D_COMPONENTS, PHYSICS3D_EVENTS, PHYSICS3D_JOINTS, PHYSICS_WORLD_SETTINGS, } from "./physics_tables.js";
export type PhysicsDim = 2 | 3;
/** A line of a text the lowering has whole, its physics packages' names marked as those it writes are. */
export declare function markPhysics(line: string): string;
export { PACKAGE };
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
    /** True for what a step leaves and no code sets (`car.speed`). */
    readonly read?: boolean;
}
export interface PhysicsCompSpec {
    readonly dim: PhysicsDim;
    /** TypeScript class name inside Physics3D / Physics2D (e.g. "Body", "BoxCollider"). */
    readonly tsName: string;
    /** Unqualified Purr component name under `using Box3D;` / `using Box2D;` (e.g. "Body", "Box", "PurrTiles"). */
    readonly purr: string;
    /** Qualified schema name for runtime binding (e.g. "Box3D.Body"). */
    readonly schemaName: string;
    /** True for collider shapes (can be attached directly or as `Part`). */
    readonly isCollider: boolean;
    /** Field map: TS property/option name -> Purr field spec. */
    readonly fields: Readonly<Record<string, PhysicsFieldSpec>>;
}
/**
 * A TilemapCollider the code names, and each of the boxes it was merged into: a part of its own, off together. The boxes
 * are written through the World where that changes, so that the shapes of a tick in which none did are as they were.
 */
export declare const TILES: string[];
/** ...and where code changes the tiles of one: each a map of the Tiles package, which makes its shapes of the cells as they are. */
export declare const DUG_TILES: string[];
/** The rows a map of the Tiles package is made of: where its cells are, and which are solid. */
export declare function tilemapRows(name: string, columns: number, rows: number, size: readonly [number, number], solid: readonly boolean[], number: (n: number) => string): string[];
/** ...and the outlines about them, where they have one. */
export declare const TILE_OUTLINES: string[];
export declare function physicsComponentSpec(dim: PhysicsDim, tsName: string): PhysicsCompSpec | undefined;
/** What's said of a name that isn't a component's. */
export declare function noPhysicsMember(dim: PhysicsDim, tsName: string, what: "field" | "option", name: string): string;
export declare function physicsComponentFromOwn(own: string | undefined): PhysicsCompSpec | undefined;
export interface PhysicsEventField {
    readonly purr: string;
    readonly type: PType;
}
export declare function physicsEventFields(dim: PhysicsDim, name: string): Readonly<Record<string, PhysicsEventField>> | undefined;
export interface JointSpec {
    readonly purr: string;
    readonly fields: Readonly<Record<string, PType>>;
}
export declare function jointCommonFields(dim: PhysicsDim): Readonly<Record<string, PType>>;
export declare function jointSpec(dim: PhysicsDim, name: string): JointSpec | undefined;
/** A package's enum that TypeScript has as a union of words: `"static" | "kinematic" | "dynamic"`. */
export type WordType = Extract<PType, {
    k: "bodyType" | "carDrive";
}>;
export declare function isWordType(type: PType | undefined): type is WordType;
/** The Purr value a word is of `type`: null where it's none of them. */
export declare function wordPurr(type: WordType, word: string): string | null;
/** What `type` is called and the words it has, for a message. */
export declare function wordsOf(type: WordType): {
    readonly said: string;
    readonly list: string;
};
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
/**
 * The outlines of the solid cells, each a loop of grid corners with the solid on its left (as Box2D's chains want it):
 * counterclockwise about an island, clockwise about a hole. Cells that meet at a corner alone are apart.
 */
export declare function outlineTilemapCells(columns: number, rows: number, solid: readonly boolean[]): (readonly [number, number])[][];
/**
 * The solid of the cells with INSET of a tile taken off all round, as few boxes, in tiles: between neighbours there is no
 * gap, so all of the inside is solid.
 */
export declare function insideTilemapCells(columns: number, rows: number, solid: readonly boolean[]): {
    x: number;
    y: number;
    w: number;
    h: number;
}[];
//# sourceMappingURL=physics.d.ts.map