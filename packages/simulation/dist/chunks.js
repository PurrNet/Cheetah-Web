// Endless worlds & player-scoped chunk streaming for simulated TypeScript (packages/chunks).
import { Vec3 } from "./math.js";
function simulatedOnly(what) {
    return new Error(`${what} runs inside the match (compiled by @purrnet/vite)`);
}
/** Three integer coordinates (e.g. a chunk index or chunk viewer radius). */
export class Int3 {
    static zero = new Int3(0, 0, 0);
    x;
    y;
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
    at = Int3.zero;
    dimension = 0;
    group;
    audience;
    seen = 0;
    unloading = false;
    center = Vec3.zero;
    key = "";
}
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