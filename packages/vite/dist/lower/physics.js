// Physics3D (Box3D) and Physics2D (Box2D) component, event, query, joint and tilemap lowering metadata. What each holds
// is written from the packages (physics_tables.ts, tools/web_physics.mjs).
import { JOINT_COMMON, PHYSICS2D_COMPONENTS, PHYSICS2D_EVENTS, PHYSICS2D_JOINTS, PHYSICS3D_COMPONENTS, PHYSICS3D_EVENTS, PHYSICS3D_JOINTS, } from "./physics_tables.js";
export { PHYSICS2D_COMPONENTS, PHYSICS2D_EVENTS, PHYSICS2D_JOINTS, PHYSICS3D_COMPONENTS, PHYSICS3D_EVENTS, PHYSICS3D_JOINTS, PHYSICS_WORLD_SETTINGS, } from "./physics_tables.js";
/**
 * A TilemapCollider the code names, and each of the boxes it was merged into: a part of its own, off together. The boxes
 * are written through the World where that changes, so that the shapes of a tick in which none did are as they were.
 */
export const TILES = [
    "/// A TilemapCollider the code names: what its boxes go by",
    "component PurrTiles { bool off; }",
    "",
    "component PurrTile { Entity<PurrTiles> of; }",
    "",
    "[Stage(PhysicsStages.Step, 0)]",
    "system PurrTilesSwitch(PurrTile tile, Box box, mut World world)",
    "{",
    "    bool off = world.TryGet<PurrTiles>(tile.of, out var tiles) && tiles.off;",
    "    if (box.off == off) return;",
    "    world.Edit<Box>(this, its)",
    "    {",
    "        its.off = off;",
    "    }",
    "}",
];
export function physicsComponentSpec(dim, tsName) {
    return (dim === 3 ? PHYSICS3D_COMPONENTS : PHYSICS2D_COMPONENTS)[tsName];
}
export function physicsComponentFromOwn(own) {
    if (!own)
        return undefined;
    if (own.startsWith("Physics3D."))
        return PHYSICS3D_COMPONENTS[own.slice("Physics3D.".length)];
    if (own.startsWith("Physics2D."))
        return PHYSICS2D_COMPONENTS[own.slice("Physics2D.".length)];
    return undefined;
}
export function physicsEventFields(dim, name) {
    return (dim === 3 ? PHYSICS3D_EVENTS : PHYSICS2D_EVENTS)[name];
}
export function jointCommonFields(dim) {
    return JOINT_COMMON[dim];
}
export function jointSpec(dim, name) {
    return (dim === 3 ? PHYSICS3D_JOINTS : PHYSICS2D_JOINTS)[name];
}
export function bodyTypePurr(literal) {
    switch (literal) {
        case "static": return "BodyType.Static";
        case "kinematic": return "BodyType.Kinematic";
        case "dynamic": return "BodyType.Dynamic";
        default: return null;
    }
}
/**
 * Deterministic greedy maximal rectangle merger for 2D TilemapCollider grids.
 * Scans row-by-row (0..rows-1), col-by-col (0..columns-1), merging contiguous solid cells into maximal
 * axis-aligned rectangles so a multi-tile level compiles into a minimal number of `Box2D.Box` + `Box2D.Part` shapes.
 */
export function mergeTilemapCells(columns, rows, solid) {
    const visited = new Uint8Array(columns * rows);
    const rects = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns; c++) {
            const idx = r * columns + c;
            if (!solid[idx] || visited[idx])
                continue;
            let w = 1;
            while (c + w < columns && solid[r * columns + (c + w)] && !visited[r * columns + (c + w)])
                w++;
            let h = 1;
            outer: while (r + h < rows) {
                for (let dc = 0; dc < w; dc++) {
                    const k = (r + h) * columns + (c + dc);
                    if (!solid[k] || visited[k])
                        break outer;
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
//# sourceMappingURL=physics.js.map