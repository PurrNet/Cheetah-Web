// Endless worlds & player-scoped chunk streaming for simulated TypeScript (packages/chunks).
import { Vec3 } from "./math.js";
import { simulatedOnly } from "./simulated-only.js";
/** Three integer coordinates (e.g. a chunk index or chunk viewer radius). */
export class Int3 {
    /** `(0, 0, 0)`. */
    static zero = new Int3(0, 0, 0);
    /** Its x. */
    x;
    /** Its y. */
    y;
    /** Its z. */
    z;
    constructor(x = 0, y = 0, z = 0) {
        this.x = x | 0;
        this.y = y | 0;
        this.z = z | 0;
        Object.freeze(this);
    }
}
/** A loaded chunk passed to `@on(Chunks.Loading)` and `@on(Chunks.Unloading)` handlers. */
export class Chunk {
    /** Which chunk it is: its coordinate, counted in chunks. */
    at = Int3.zero;
    /** The world it is in. Players see only the chunks of their own dimension. */
    dimension = 0;
    /** The players near it, as a group: what is spawned in the chunk is sent only to them. */
    group;
    /** The players near it this tick. */
    audience;
    /** The last tick a player was near it. */
    seen = 0;
    /** Whether it is about to unload. It stays if a player comes back in time. */
    unloading = false;
    /** The chunk's center in the world. */
    center = Vec3.zero;
    /** A stable key for saving this chunk, made from its coordinate and dimension. */
    key = "";
}
/** An endless world, split into chunks that load near players. Each player gets only the chunks near them. */
export var Chunks;
(function (Chunks) {
    /** Sent to a chunk entity the tick it is created: fill it. */
    class Loading extends Chunk {
    }
    Chunks.Loading = Loading;
    /** Sent to a chunk entity once nobody has been near it for `Chunks.linger` ticks: save it. */
    class Unloading extends Chunk {
    }
    Chunks.Unloading = Unloading;
    /** Side length of each chunk in metres (runtime-mutable match setting; default 16). */
    Chunks.size = 16;
    /** Ticks a chunk lingers with no viewers before unloading (runtime-mutable; default 60). */
    Chunks.linger = 60;
    /** The chunk coordinates containing `position` for chunk size `chunkSize`. */
    function chunkAt(_position, _chunkSize) {
        throw simulatedOnly("Chunks.chunkAt");
    }
    Chunks.chunkAt = chunkAt;
    /** Marks `target` as a chunk viewer for `player` with chunk `radius` (and optional `dimension`). */
    function setViewer(_target, _player, _radius, _dimension) {
        throw simulatedOnly("Chunks.setViewer");
    }
    Chunks.setViewer = setViewer;
    /** Removes the chunk viewer from `target`. */
    function removeViewer(_target) {
        throw simulatedOnly("Chunks.removeViewer");
    }
    Chunks.removeViewer = removeViewer;
    /** Scopes `target`'s network visibility to `chunk`'s audience. */
    function attach(_target, _chunk) {
        throw simulatedOnly("Chunks.attach");
    }
    Chunks.attach = attach;
})(Chunks || (Chunks = {}));
//# sourceMappingURL=chunks.js.map