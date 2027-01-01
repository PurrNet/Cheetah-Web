// @purrnet/three: a PurrNet Cheetah game shown with Three.js. Which entity has which model, its
// parents and its place each frame are @purrnet/cheetah/binding's ModelSimulation, the same for every renderer.
// What's here is Three.js's own: its scene, its objects and the camera it draws with.
//
//   const sim = await Simulation.load(game, { scene });
//   sim.models(Runner, () => runnerModel.clone());
//   renderer.setAnimationLoop(() => { sim.frame(); renderer.render(scene, camera); });
import { Camera, Group, Matrix4, Object3D, Scene, SkinnedMesh, Vector3, } from "three";
import { Simulation as Core, } from "@purrnet/cheetah";
import { described, inMeters, ModelSimulation, PurrError, } from "@purrnet/cheetah/binding";
import { InstancedModels } from "./instances.js";
import { ModelWheels, visitModel } from "./wheels.js";
/** Runs the game and shows its entities with Three.js models. */
export class Simulation extends ModelSimulation {
    /** Where the game's models go. */
    scene;
    /** @internal Made by load(). */
    constructor(game, page, schema, options) {
        super(game, page, schema, options);
        this.scene = options.scene;
    }
    /** @internal */
    static optionNames = [...Core.optionNames, "scene"];
    /** @internal */
    static checkOwnOptions(options, game) {
        inMeters(game, "Three.js");
        const scene = options.scene;
        if (!(scene instanceof Object3D)) {
            throw new PurrError("PWB0011", "Simulation.load from @purrnet/three needs a scene, " +
                `\`Simulation.load(game, { scene })\`, not ${described(scene)}` + (scene && typeof scene === "object" && "isObject3D" in scene
                ? " from another copy of three. Make the page and @purrnet/three share one (your bundler's dedupe)." : ""));
        }
    }
    /** @internal */
    static create(game, page, schema, options) {
        return new Simulation(game, page, schema, options);
    }
    modelKind = "a Three.js Object3D, like a Mesh, a Group or model.clone()";
    get root() { return this.scene; }
    isModel(value) { return value instanceof Object3D; }
    makeGroup() { return new Group(); }
    modelParent(model) { return model.parent; }
    attach(parent, model) { parent.add(model); }
    detach(model) { model.removeFromParent(); }
    // What a model has already isn't given to it again: most models stand still in a frame, and Three.js works out an
    // Euler for each turn it's given. The model itself is asked, so one the page moved goes back.
    move(model, x, y, z, qx, qy, qz, qw) {
        const position = model.position, turn = model.quaternion;
        if (position.x !== x || position.y !== y || position.z !== z)
            position.set(x, y, z);
        if (turn.x !== qx || turn.y !== qy || turn.z !== qz || turn.w !== qw)
            turn.set(qx, qy, qz, qw);
    }
    resize(model, x, y, z) {
        const scale = model.scale;
        if (scale.x !== x || scale.y !== y || scale.z !== z)
            scale.set(x, y, z);
    }
    // move and resize, by numbers read where the packet has them: a crowd that walks would leave some of its own on the
    // heap each frame otherwise.
    placeAt(model, f, p, r, s) {
        const position = model.position, turn = model.quaternion, scale = model.scale;
        if (position.x !== f[p] || position.y !== f[p + 1] || position.z !== f[p + 2])
            position.fromArray(f, p);
        if (turn.x !== f[r] || turn.y !== f[r + 1] || turn.z !== f[r + 2] || turn.w !== f[r + 3])
            turn.fromArray(f, r);
        if (s >= 0 && (scale.x !== f[s] || scale.y !== f[s + 1] || scale.z !== f[s + 2]))
            scale.fromArray(f, s);
    }
    bonesOf(model) {
        const bones = new Map();
        const add = (child) => {
            if (child.name && !bones.has(child.name))
                bones.set(child.name, child);
            if (child instanceof SkinnedMesh && child.skeleton) {
                for (const bone of child.skeleton.bones) {
                    if (bone.name)
                        bones.set(bone.name, bone);
                }
            }
        };
        add(model);
        visitModel(model, object => this.standsForEntity(object), add);
        return bones;
    }
    instances(given, geometry, material) {
        let made;
        this.instanced(given, name => made = new InstancedModels(name, geometry, material));
        return made.object;
    }
    makeParts(host) { return new ModelWheels(host); }
    /** The scene the camera is taken from as it's drawn (Three.js calls a Scene's onBeforeRender with it), and what it had. */
    drawn = null;
    toWorld = new Matrix4();
    eye = new Vector3();
    look = new Vector3();
    /**
     * Runs a frame: reads the page's devices, runs the ticks that are due and updates the models. The camera the scene
     * was last drawn with (`renderer.render(scene, camera)`) is what `devices.camera` asks in an input's sample, unless
     * the page named one (`Simulation.load(game, { scene, camera })`, `sim.camera(camera)`).
     */
    frame() {
        this.followDrawing();
        super.frame();
    }
    /** Hears the camera each time the Scene the models are in is drawn: the root of `scene`, once it has one. */
    followDrawing() {
        let root = this.scene;
        while (root.parent)
            root = root.parent;
        if (!(root instanceof Scene) || this.drawn?.scene === root)
            return;
        this.stopFollowing();
        const before = root.onBeforeRender;
        this.drawn = { scene: root, before };
        root.onBeforeRender = (renderer, scene, camera, ...rest) => {
            this.drawnWith(camera);
            before.call(root, renderer, scene, camera, ...rest);
        };
    }
    stopFollowing() {
        if (this.drawn)
            this.drawn.scene.onBeforeRender = this.drawn.before;
        this.drawn = null;
    }
    drawnWith(camera) {
        // A camera the page named (load's `camera`, sim.camera(...)) is asked instead
        if (this.namedCamera)
            return;
        // Three.js updated the camera's world matrix before it called this
        this.toWorld.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
        camera.getWorldPosition(this.eye);
        camera.getWorldDirection(this.look);
        this.pageCamera(this.toWorld.elements, this.eye, this.look, camera);
    }
    close() {
        this.stopFollowing();
        super.close();
    }
}
export { PurrError, Session } from "@purrnet/cheetah";
//# sourceMappingURL=index.js.map