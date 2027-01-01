// Physics3D (Box3D) and Physics2D (Box2D) component, event, query, joint and tilemap lowering metadata. What each holds
// is written from the packages (physics_tables.ts, tools/web_physics.mjs).
import { PACKAGE } from "./model.js";
import { JOINT_COMMON, PHYSICS2D_COMPONENTS, PHYSICS2D_EVENTS, PHYSICS2D_JOINTS, PHYSICS3D_COMPONENTS, PHYSICS3D_EVENTS, PHYSICS3D_JOINTS, } from "./physics_tables.js";
export { PHYSICS2D_COMPONENTS, PHYSICS2D_EVENTS, PHYSICS2D_JOINTS, PHYSICS3D_COMPONENTS, PHYSICS3D_EVENTS, PHYSICS3D_JOINTS, PHYSICS_WORLD_SETTINGS, } from "./physics_tables.js";
/** The physics packages' names that the texts below and SUPPORT have. */
const NAMES = /(?<![\w.])(Body|BodySettings|BodyType|Box|Capsule|Chain|CharacterController|Circle|CollisionFilter|FiltersAsBody|Part|Physics|PhysicsStages|Polygon|QueryFilter|RayHit|Segment|Sphere)\b/g;
/** A line of a text the lowering has whole, its physics packages' names marked as those it writes are. */
export function markPhysics(line) {
    return line.trimStart().startsWith("//") ? line : line.replace(NAMES, `${PACKAGE}$1`);
}
export { PACKAGE };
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
    ...tilesSwitch("PurrTilesSwitch", "Box box"),
];
/** ...and where code changes the tiles of one: each a map of the Tiles package, which makes its shapes of the cells as they are. */
export const DUG_TILES = [
    "/// A TilemapCollider the code names: its cells are the Tiles.Tilemap beside it",
    "component PurrTiles { bool off; int columns; int rows; }",
    "",
    "data Tiles.Tile PurrSolid { collider = Tiles.TileCollider.Cell }",
    "",
    "[Stage(PhysicsStages.Step, 0)]",
    `system PurrTilesSwitch(PurrTiles tiles, ${PACKAGE}Pieces pieces, mut World world)`,
    "{",
    "    if (pieces.off == tiles.off) return;",
    `    world.Edit<${PACKAGE}Pieces>(this, its)`,
    "    {",
    "        its.off = tiles.off;",
    "    }",
    "}",
    "",
    "bool PurrIsSolid(Tiles.Tilemap map, int column, int row)",
    "{",
    "    return Tiles.HasTile(map, int3(column, row, 0));",
    "}",
    "",
    "void PurrSetSolid(mut World world, Entity<PurrTiles> tiles, int column, int row, bool solid)",
    "{",
    "    if (!world.TryGet<PurrTiles>(tiles, out var its) || column < 0 || row < 0 || column >= its.columns || row >= its.rows) return;",
    "    world.Edit<Tiles.Tilemap>(tiles, map)",
    "    {",
    "        Tiles.SetTile(map, int3(column, row, 0), solid ? Tiles.Tile.PurrSolid : default);",
    "    }",
    "}",
];
/** A chunk's cells along x and y (packages/tiles, SIDE). */
const CHUNK = 16;
/** The rows a map of the Tiles package is made of: where its cells are, and which are solid. */
export function tilemapRows(name, columns, rows, size, solid, number) {
    const [x, y] = [number(size[0]), number(size[1])], half = `${number(size[0] / 2)}, ${number(size[1] / 2)}`;
    const chunks = [], cells = [];
    for (let j = 0; j * CHUNK < rows; j++) {
        for (let i = 0; i * CHUNK < columns; i++) {
            const its = Array.from({ length: CHUNK * CHUNK }, (_, at) => {
                const col = i * CHUNK + at % CHUNK, row = j * CHUNK + Math.floor(at / CHUNK);
                return col < columns && row < rows && solid[row * columns + col] ? "1" : "0";
            });
            if (!its.includes("1"))
                continue;
            chunks.push(`int3(${i}, ${j}, 0)`);
            cells.push(its.join(","));
        }
    }
    return [
        `data Tiles.Layout ${name}`,
        "{",
        `    stepX = float2(${x}, 0.0), stepY = float2(0.0, ${y}), outline = [float2(0.0, 0.0), float2(${x}, 0.0), float2(${x}, ${y}), float2(0.0, ${y})],`,
        `    lattice = true, anchor = float2(${half}), middle = float3(${half}, 0.0), size = float3(${x}, ${y}, 0.0)`,
        "}",
        "",
        `data Tiles.Cells ${name}`,
        "{",
        `    chunks = [${chunks.join(", ")}],`,
        "    kinds = [Tiles.CellKind { tile = Tiles.Tile.PurrSolid }],",
        `    cells = [${cells.join(",\n        ")}]`,
        "}",
    ];
}
/** ...and the outlines about them, where they have one. */
export const TILE_OUTLINES = tilesSwitch("PurrTilesSwitchOutline", "Chain chain");
function tilesSwitch(system, shape) {
    const [type, name] = shape.split(" ");
    return [
        "[Stage(PhysicsStages.Step, 0)]",
        `system ${system}(PurrTile tile, ${shape}, mut World world)`,
        "{",
        "    bool off = world.TryGet<PurrTiles>(tile.of, out var tiles) && tiles.off;",
        `    if (${name}.off == off) return;`,
        `    world.Edit<${type}>(this, its)`,
        "    {",
        "        its.off = off;",
        "    }",
        "}",
    ];
}
export function physicsComponentSpec(dim, tsName) {
    return (dim === 3 ? PHYSICS3D_COMPONENTS : PHYSICS2D_COMPONENTS)[tsName];
}
/** What's said of a name that isn't a component's. */
export function noPhysicsMember(dim, tsName, what, name) {
    if (dim === 2 && tsName === "Body" && (name === "maxSpin" || name === "maxAngularVelocity")) {
        return "A 2D body has no spin limit of its own. Set Physics2D.maxSpin for all of them.";
    }
    return `Physics${dim}D.${tsName} has no ${what} ${name}`;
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
const ENUM_WORDS = {
    bodyType: {
        said: "BodyType", list: '"static", "kinematic" or "dynamic"',
        purr: { static: `${PACKAGE}BodyType.Static`, kinematic: `${PACKAGE}BodyType.Kinematic`, dynamic: `${PACKAGE}BodyType.Dynamic` },
    },
    carDrive: {
        said: "CarDrive", list: '"rear", "front" or "all"',
        purr: { rear: "Box3D.CarDrive.Rear", front: "Box3D.CarDrive.Front", all: "Box3D.CarDrive.All" },
    },
};
export function isWordType(type) {
    return type?.k === "bodyType" || type?.k === "carDrive";
}
/** The Purr value a word is of `type`: null where it's none of them. */
export function wordPurr(type, word) {
    const { purr } = ENUM_WORDS[type.k];
    return Object.hasOwn(purr, word) ? purr[word] : null;
}
/** What `type` is called and the words it has, for a message. */
export function wordsOf(type) {
    return ENUM_WORDS[type.k];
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
/**
 * The outlines of the solid cells, each a loop of grid corners with the solid on its left (as Box2D's chains want it):
 * counterclockwise about an island, clockwise about a hole. Cells that meet at a corner alone are apart.
 */
export function outlineTilemapCells(columns, rows, solid) {
    const at = (c, r) => c >= 0 && c < columns && r >= 0 && r < rows && solid[r * columns + c];
    // The sides of a cell, by the way they go: right along its bottom, up its right, left along its top, down its left
    const STEP = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const corner = (c, r, side) => [c + (side === 1 || side === 2 ? 1 : 0), r + (side >= 2 ? 1 : 0)];
    const open = (c, r, side) => at(c, r) && !at(c + [0, 1, 0, -1][side], r + [-1, 0, 1, 0][side]);
    const seen = new Uint8Array(columns * rows * 4);
    const loops = [];
    for (let start = 0; start < seen.length; start++) {
        let side = start % 4;
        let c = (start >> 2) % columns;
        let r = Math.floor((start >> 2) / columns);
        if (seen[start] || !open(c, r, side))
            continue;
        const loop = [];
        let from = -1; // The way the side before went
        while (!seen[(r * columns + c) * 4 + side]) {
            seen[(r * columns + c) * 4 + side] = 1;
            if (side !== from)
                loop.push(corner(c, r, side));
            from = side;
            const [dx, dy] = STEP[side];
            const left = (side + 1) % 4;
            if (open(c, r, left))
                side = left; // Round this cell's corner
            else if (open(c + dx, r + dy, side)) {
                c += dx;
                r += dy;
            } // On along the next cell
            else { // Into the cell that stands in the way
                side = (side + 3) % 4;
                c += dx + STEP[side][0];
                r += dy + STEP[side][1];
            }
        }
        if (from === start % 4)
            loop.shift(); // It began in the middle of a side
        loops.push(loop);
    }
    return loops;
}
/** How much of a tile the boxes inside an outline keep from it. */
const INSET = 0.25;
/**
 * The solid of the cells with INSET of a tile taken off all round, as few boxes, in tiles: between neighbours there is no
 * gap, so all of the inside is solid.
 */
export function insideTilemapCells(columns, rows, solid) {
    // A finer grid: a cell's middle at each even place, and at each odd one what joins it to the next
    const wide = columns * 2 - 1;
    const high = rows * 2 - 1;
    const fine = [];
    for (let y = 0; y < high; y++) {
        for (let x = 0; x < wide; x++) {
            const [c, r, right, up] = [x >> 1, y >> 1, (x + 1) >> 1, (y + 1) >> 1];
            fine.push(solid[r * columns + c] && solid[r * columns + right] && solid[up * columns + c] && solid[up * columns + right]);
        }
    }
    const from = (i) => (i % 2 ? (i + 1) / 2 - INSET : i / 2 + INSET);
    return mergeTilemapCells(wide, high, fine).map(m => {
        const [x, y] = [from(m.col), from(m.row)];
        return { x, y, w: from(m.col + m.w) - x, h: from(m.row + m.h) - y };
    });
}
//# sourceMappingURL=physics.js.map