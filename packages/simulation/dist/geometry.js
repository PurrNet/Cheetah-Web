// Procedural geometry & runtime mesh colliders for simulated TypeScript (packages/geometry, Box3D.MeshCollider).
import { Quat, Vec2, Vec3 } from "./math.js";
function simulatedOnly(what) {
    return new Error(`${what} runs inside the match (compiled by @purrnet/vite)`);
}
export var Geometry;
(function (Geometry) {
    /** Axis-aligned bounding box of a Geometry.Mesh. */
    class Bounds {
        min = Vec3.zero;
        max = Vec3.zero;
        empty = true;
        center() {
            return this.empty ? Vec3.zero : this.min.add(this.max).scale(0.5);
        }
        extents() {
            return this.empty ? Vec3.zero : this.max.sub(this.min).scale(0.5);
        }
    }
    Geometry.Bounds = Bounds;
    /** Procedural mesh built deterministically in simulated code. */
    class Mesh {
        vertices = [];
        normals = [];
        uvs = [];
        indices = [];
        clear() {
            this.vertices = [];
            this.normals = [];
            this.uvs = [];
            this.indices = [];
        }
        addBox(_center, _size) { throw simulatedOnly("Geometry.Mesh.addBox"); }
        addGrid(..._args) { throw simulatedOnly("Geometry.Mesh.addGrid"); }
        addSphere(_center, _radius, _rings, _segments) { throw simulatedOnly("Geometry.Mesh.addSphere"); }
        addCylinder(_center, _radius, _height, _segments) { throw simulatedOnly("Geometry.Mesh.addCylinder"); }
        append(_other) { throw simulatedOnly("Geometry.Mesh.append"); }
        weld(_tolerance = 0) { throw simulatedOnly("Geometry.Mesh.weld"); }
        recalculateNormals() { throw simulatedOnly("Geometry.Mesh.recalculateNormals"); }
        recalculateTangents() { throw simulatedOnly("Geometry.Mesh.recalculateTangents"); }
        transform(_offset, _rotation, _scale) { throw simulatedOnly("Geometry.Mesh.transform"); }
        flipWinding() { throw simulatedOnly("Geometry.Mesh.flipWinding"); }
        triangleCount() { throw simulatedOnly("Geometry.Mesh.triangleCount"); }
        getBounds() { throw simulatedOnly("Geometry.Mesh.getBounds"); }
        valid() { throw simulatedOnly("Geometry.Mesh.valid"); }
    }
    Geometry.Mesh = Mesh;
})(Geometry || (Geometry = {}));
/** Runtime procedural 3D triangle mesh collider (Box3D.MeshCollider) in simulated code. */
export const PurrMeshCollider = {
    set(_target, _meshOrVertices, _indices) {
        throw simulatedOnly("PurrMeshCollider.set");
    },
    clear(_target) {
        throw simulatedOnly("PurrMeshCollider.clear");
    },
};
//# sourceMappingURL=geometry.js.map