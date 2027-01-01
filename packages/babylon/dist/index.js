// @purrnet/babylon: a PurrNet Cheetah game shown with Babylon.js. Which entity has which model,
// its parents and its place each frame are @purrnet/cheetah/binding's ModelSimulation, the same for every renderer. What's
// here is Babylon.js's own: its nodes, its scene and the scene's end, and its camera. The match is right-handed, as glTF
// is, and so must the scene be: nothing is mirrored then, neither here nor in what the page places itself.
//
//   scene.useRightHandedSystem = true;
//   const sim = await Simulation.load(game, { scene });
//   sim.models(Runner, () => MeshBuilder.CreateCapsule("runner", {}, scene));
//   engine.runRenderLoop(() => { sim.frame(); scene.render(); });
import { Matrix, Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Simulation as Core, } from "@purrnet/cheetah";
import { described, inMeters, ModelSimulation, PurrError } from "@purrnet/cheetah/binding";
import { ThinInstances } from "./instances.js";
/** Runs the game and shows its entities with Babylon.js meshes. A model is disposed with its entity. */
export class Simulation extends ModelSimulation {
    /** The scene that shows the match. */
    scene;
    /** Stands for the scene, where a model with no parent is. */
    top = {};
    sceneOver = false;
    /** @internal Made by load(). */
    constructor(game, page, schema, options) {
        super(game, page, schema, options);
        this.scene = options.scene;
        this.scene.onDisposeObservable.addOnce(() => {
            this.sceneOver = true;
            this.close();
        });
    }
    /** @internal */
    static optionNames = [...Core.optionNames, "scene"];
    /** @internal */
    static checkOwnOptions(options, game) {
        inMeters(game, "Babylon.js");
        const scene = options.scene;
        if (!scene || typeof scene !== "object" || !("useRightHandedSystem" in scene)) {
            throw new PurrError("PWB0011", "Simulation.load from @purrnet/babylon needs a scene, " +
                `\`Simulation.load(game, { scene })\`, not ${described(scene)}`);
        }
        if (!scene.useRightHandedSystem) {
            throw new PurrError("PWB0011", "Simulation.load was given a left-handed Babylon.js scene, and the match is right-handed. " +
                "Set `scene.useRightHandedSystem = true` right after `new Scene(engine)`, before you make its cameras and meshes.");
        }
    }
    /** @internal */
    static create(game, page, schema, options) {
        const canvas = options.canvas ?? options.scene.getEngine().getRenderingCanvas();
        return new Simulation(game, page, schema, canvas ? { ...options, canvas } : options);
    }
    modelKind = "a Babylon.js TransformNode, like a Mesh or a loaded model's root";
    get root() { return this.top; }
    isModel(value) { return value instanceof TransformNode; }
    makeGroup() { return new TransformNode("group", this.scene); }
    modelParent(model) {
        if (model === this.top)
            return null;
        return model.parent ?? this.top; // Without one it's in the scene
    }
    attach(parent, model) {
        if (model.isDisposed())
            return; // By the page
        model.parent = parent === this.top ? null : parent;
    }
    detach(model) { model.parent = null; }
    /** Its materials and textures stay: other models may have them too. */
    discard(model) { model.dispose(); }
    destroyed(model) { return model.isDisposed(); }
    // What a model has already isn't given to it again: most stand still in a frame, and Babylon.js works out the matrix
    // of what was set, whatever it was set to. The model itself is asked, so one the page moved goes back.
    move(model, x, y, z, qx, qy, qz, qw) {
        const position = model.position, turn = model.rotationQuaternion;
        if (position.x !== x || position.y !== y || position.z !== z)
            position.set(x, y, z);
        if (!turn)
            model.rotationQuaternion = new Quaternion(qx, qy, qz, qw);
        else if (turn.x !== qx || turn.y !== qy || turn.z !== qz || turn.w !== qw)
            turn.set(qx, qy, qz, qw);
    }
    resize(model, x, y, z) {
        const scaling = model.scaling;
        if (scaling.x !== x || scaling.y !== y || scaling.z !== z)
            scaling.set(x, y, z);
    }
    /** The joints of a loaded glTF are nodes in it, with their names. */
    bonesOf(model) {
        const bones = new Map();
        const visit = (at) => {
            if (at.name && !bones.has(at.name))
                bones.set(at.name, at);
            for (const child of at.getChildTransformNodes(true))
                if (!this.standsForEntity(child))
                    visit(child);
        };
        visit(model);
        return bones;
    }
    instances(given, mesh) {
        this.instanced(given, name => new ThinInstances(name, mesh));
        return mesh;
    }
    /** Runs a frame. Call it before `scene.render()`. Once the scene has been disposed it does nothing. */
    frame() {
        if (this.sceneOver)
            return;
        if (this.scene.activeCamera)
            this.sceneCamera(this.scene.activeCamera);
        super.frame();
    }
    lens = new Matrix();
    toLens = new Matrix();
    toWorld = new Matrix();
    eye = { x: 0, y: 0, z: 0 };
    look = { x: 0, y: 0, z: 0 };
    /**
     * The scene's active camera: what the player saw when they pointed. Babylon.js keeps a matrix's numbers in the order
     * Three.js does, and its right-handed cameras look down their own -z too.
     */
    sceneCamera(camera) {
        if (this.namedCamera)
            return;
        const view = camera.getWorldMatrix(), p = camera.getProjectionMatrix().m;
        // WebGPU's depths and a reversed depth buffer's differ from the ones the match reads a lens by
        const near = camera.minZ, far = camera.maxZ || 100000, deep = far - near, flat = p[15] === 1;
        Matrix.FromValuesToRef(p[0], p[1], 0, p[3], p[4], p[5], 0, p[7], p[8], p[9], flat ? -2 / deep : -(far + near) / deep, p[11], p[12], p[13], flat ? -(far + near) / deep : -2 * far * near / deep, p[15], this.lens);
        this.lens.invertToRef(this.toLens);
        this.toLens.multiplyToRef(view, this.toWorld); // The lens, then the camera's place: Babylon.js multiplies from the left
        const m = view.m, length = Math.hypot(m[8], m[9], m[10]) || 1, { eye, look } = this;
        eye.x = m[12];
        eye.y = m[13];
        eye.z = m[14];
        look.x = -m[8] / length;
        look.y = -m[9] / length;
        look.z = -m[10] / length;
        this.pageCamera(this.toWorld.m, eye, look, { matrixWorld: { elements: m }, projectionMatrixInverse: { elements: this.toLens.m } });
    }
}
export { PurrError, Session } from "@purrnet/cheetah";
//# sourceMappingURL=index.js.map