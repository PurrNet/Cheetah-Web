import type { EntityTarget, PlayerID } from "./authoring.js";
import type { f32, i32 } from "./math.js";
import { Vec3 } from "./math.js";
import type { Audience, VisibilityGroup } from "./visibility.js";
/** Three integer coordinates (e.g. a chunk index or chunk viewer radius). */
export declare class Int3 {
    /** `(0, 0, 0)`. */
    static readonly zero: Int3;
    /** Its x. */
    readonly x: i32;
    /** Its y. */
    readonly y: i32;
    /** Its z. */
    readonly z: i32;
    constructor(x?: i32, y?: i32, z?: i32);
}
/** A loaded chunk passed to `@on(Chunks.Loading)` and `@on(Chunks.Unloading)` handlers. */
export declare class Chunk {
    /** Which chunk it is: its coordinate, counted in chunks. */
    readonly at: Int3;
    /** The world it is in. Players see only the chunks of their own dimension. */
    readonly dimension: i32;
    /** The players near it, as a group: what is spawned in the chunk is sent only to them. */
    readonly group: VisibilityGroup;
    /** The players near it this tick. */
    readonly audience: Audience;
    /** The last tick a player was near it. */
    readonly seen: i32;
    /** Whether it is about to unload. It stays if a player comes back in time. */
    readonly unloading: boolean;
    /** The chunk's center in the world. */
    readonly center: Vec3;
    /** A stable key for saving this chunk, made from its coordinate and dimension. */
    readonly key: string;
}
/** An endless world, split into chunks that load near players. Each player gets only the chunks near them. */
export declare namespace Chunks {
    /** Sent to a chunk entity the tick it is created: fill it. */
    class Loading extends Chunk {
    }
    /** Sent to a chunk entity once nobody has been near it for `Chunks.linger` ticks: save it. */
    class Unloading extends Chunk {
    }
    /** Side length of each chunk in metres (runtime-mutable match setting; default 16). */
    let size: f32;
    /** Ticks a chunk lingers with no viewers before unloading (runtime-mutable; default 60). */
    let linger: i32;
    /** The chunk coordinates containing `position` for chunk size `chunkSize`. */
    function chunkAt(_position: Vec3, _chunkSize: f32): Int3;
    /** Marks `target` as a chunk viewer for `player` with chunk `radius` (and optional `dimension`). */
    function setViewer(_target: EntityTarget, _player: PlayerID, _radius?: Int3, _dimension?: i32): void;
    /** Removes the chunk viewer from `target`. */
    function removeViewer(_target: EntityTarget): void;
    /** Scopes `target`'s network visibility to `chunk`'s audience. */
    function attach(_target: EntityTarget, _chunk: Chunk): void;
}
//# sourceMappingURL=chunks.d.ts.map