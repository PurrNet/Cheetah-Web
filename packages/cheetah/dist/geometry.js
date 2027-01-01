// Procedural geometry & runtime mesh colliders for simulated TypeScript (packages/geometry, Box3D.MeshCollider).
import { Quat, Vec2, Vec3 } from "./math.js";
import { simulatedOnly } from "./simulated-only.js";
/** Builds meshes in simulated code, the same on every machine. */
export var Geometry;
(function (Geometry) {
    /** Axis-aligned bounding box of a Geometry.Mesh. */
    class Bounds {
        /** Its lowest corner. */
        min = Vec3.zero;
        /** Its highest corner. */
        max = Vec3.zero;
        /** Whether there was nothing to put a box around. */
        empty = true;
        /** The middle of the box, or zero if it's empty. */
        center() {
            return this.empty ? Vec3.zero : this.min.add(this.max).scale(0.5);
        }
        /** Half of the box's size, or zero if it's empty. */
        extents() {
            return this.empty ? Vec3.zero : this.max.sub(this.min).scale(0.5);
        }
    }
    Geometry.Bounds = Bounds;
    /** Procedural mesh built deterministically in simulated code. */
    class Mesh {
        /** The points of the mesh. */
        vertices = [];
        /** The way each vertex faces: one for each vertex, or empty. */
        normals = [];
        /** Where each vertex is in the texture: one for each vertex, or empty. */
        uvs = [];
        /** The triangles, as three indices into `vertices` each. */
        indices = [];
        /** Removes everything from the mesh. */
        clear() {
            this.vertices = [];
            this.normals = [];
            this.uvs = [];
            this.indices = [];
        }
        /** Adds a box around a center, with hard edges. Only in simulated code. */
        addBox(_center, _size) { throw simulatedOnly("Geometry.Mesh.addBox"); }
        addGrid(..._args) { throw simulatedOnly("Geometry.Mesh.addGrid"); }
        /**
         * Adds a sphere, with segments around it (3 or more) and rings from top to bottom (2 or more). Only in
         * simulated code.
         */
        addSphere(_center, _radius, _segments, _rings) { throw simulatedOnly("Geometry.Mesh.addSphere"); }
        /**
         * Adds an upright cylinder with both ends closed, with 3 to 1,024 segments around it. Only in simulated code.
         */
        addCylinder(_center, _radius, _height, _segments) { throw simulatedOnly("Geometry.Mesh.addCylinder"); }
        /** Adds another mesh's vertices and triangles to this one. Only in simulated code. */
        append(_other) { throw simulatedOnly("Geometry.Mesh.append"); }
        /**
         * Makes vertices that are closer than the tolerance into one, if their normals and UVs are the same too. Only
         * in simulated code.
         */
        weld(_tolerance = 0) { throw simulatedOnly("Geometry.Mesh.weld"); }
        /**
         * Works out each vertex's normal from its triangles. Vertices that weren't welded keep a hard edge. Only in
         * simulated code.
         */
        recalculateNormals() { throw simulatedOnly("Geometry.Mesh.recalculateNormals"); }
        /**
         * Works out each vertex's tangent from its UV and normal. Nothing changes if either is missing. Only in
         * simulated code.
         */
        recalculateTangents() { throw simulatedOnly("Geometry.Mesh.recalculateTangents"); }
        /** Scales every vertex, then turns it, then moves it. Only in simulated code. */
        transform(_offset, _rotation, _scale) { throw simulatedOnly("Geometry.Mesh.transform"); }
        /** Turns every triangle and normal over, so the front becomes the back. Only in simulated code. */
        flipWinding() { throw simulatedOnly("Geometry.Mesh.flipWinding"); }
        /** How many triangles the mesh has. */
        triangleCount() { return Math.floor(this.indices.length / 3); }
        /** The smallest box around every vertex. Only in simulated code. */
        getBounds() { throw simulatedOnly("Geometry.Mesh.getBounds"); }
        /**
         * Whether the mesh is whole: every index is a vertex's, every point is a real number, and each list has one
         * value for each vertex or is empty. Only in simulated code.
         */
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