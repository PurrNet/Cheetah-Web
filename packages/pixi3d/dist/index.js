// @purrnet/pixi3d: a PurrNet Cheetah game shown with PixiJS 3D. Which entity has which model, its
// parents and its place each frame are @purrnet/cheetah/binding's ModelSimulation, the same for every renderer. What's
// here is PixiJS 3D's own: its Container3D nodes, the joints of its loaded models, and its view and the view's camera. Both
// have y up, z toward the viewer and metres, so nothing is turned over.
//
//   const sim = await Simulation.load(game, { view, canvas: app.canvas });
//   sim.models(Runner, () => new Mesh3D({ geometry, material }));
//   app.ticker.add(() => sim.frame());
import { Container3D, Matrix4, Mesh3D, Model3D, View3D } from "@pixi/3d";
import { Matrix } from "pixi.js";
import { Simulation as Core } from "@purrnet/cheetah";
import { described, inMeters, ModelSimulation, PurrError } from "@purrnet/cheetah/binding";
/** Runs the game and shows its entities with PixiJS 3D. A model is destroyed with its entity. */
export class Simulation extends ModelSimulation {
    /** The view that shows the match. */
    view;
    element;
    viewOver = false;
    /** @internal Made by load(). */
    constructor(game, page, schema, options) {
        super(game, page, schema, options);
        this.view = options.view;
        this.element = options.canvas;
        this.view.once("destroyed", () => {
            this.viewOver = true;
            this.close();
        });
    }
    /** @internal */
    static optionNames = [...Core.optionNames, "view"];
    /** @internal */
    static checkOwnOptions(options, game) {
        inMeters(game, "PixiJS 3D");
        const { view } = options;
        if (!(view instanceof View3D)) {
            throw new PurrError("PWB0011", "Simulation.load from @purrnet/pixi3d needs a view, a PixiJS 3D View3D on app.stage, " +
                `\`Simulation.load(game, { view })\`, not ${described(view)}` + (view && typeof view === "object" && "root" in view && "camera" in view
                ? " from another copy of @pixi/3d. Make the page and @purrnet/pixi3d share one (your bundler's dedupe)." : ""));
        }
    }
    /** @internal */
    static create(game, page, schema, options) {
        return new Simulation(game, page, schema, options);
    }
    modelKind = "a PixiJS 3D Container3D, like a Mesh3D or Model3D.from(source)";
    get root() { return this.view.root; }
    isModel(value) { return value instanceof Container3D; }
    makeGroup() { return new Container3D(); }
    modelParent(model) { return model.parent; }
    attach(parent, model) {
        if (!model.destroyed)
            parent.addChild(model); // By the page
    }
    detach(model) { model.removeFromParent(); }
    /** A geometry and a material keep each mesh that uses them until it's destroyed. They stay: other models may have them. */
    discard(model) { model.destroy({ children: true }); }
    destroyed(model) { return model.destroyed; }
    turn = { x: 0, y: 0, z: 0, w: 1 };
    // What a model has already isn't given to it again: most stand still in a frame, and the view works out the matrix of
    // each that was set. The model itself is asked, so one the page moved goes back.
    move(model, x, y, z, qx, qy, qz, qw) {
        const { position, quaternion } = model;
        if (position.x !== x || position.y !== y || position.z !== z)
            position.set(x, y, z);
        if (model.rotationDirty) { // The page set its Euler angles, which count until a quaternion is given whole
            const { turn } = this;
            turn.x = qx;
            turn.y = qy;
            turn.z = qz;
            turn.w = qw;
            model.quaternion = turn;
        }
        else if (quaternion.x !== qx || quaternion.y !== qy || quaternion.z !== qz || quaternion.w !== qw)
            quaternion.set(qx, qy, qz, qw);
    }
    resize(model, x, y, z) {
        const { scale } = model;
        if (scale.x !== x || scale.y !== y || scale.z !== z)
            scale.set(x, y, z);
    }
    /** The nodes of `model` by their labels, and the joints of the Model3Ds in it, which are no nodes, by theirs. */
    bonesOf(model) {
        const skeletons = [], bones = new Joints(skeletons);
        const visit = (at) => {
            if (at instanceof Model3D)
                skeletons.push(...at.skeletons);
            if (at.label && !bones.has(at.label))
                bones.set(at.label, at);
            for (const child of at.children)
                if (!this.standsForEntity(child))
                    visit(child);
        };
        visit(model);
        return bones;
    }
    /** Runs a frame. Call it from the app's ticker, before the app draws. Once the view has been destroyed it does nothing. */
    frame() {
        if (this.viewOver)
            return;
        this.viewCamera();
        super.frame();
    }
    placed = new Matrix();
    lens = new Matrix4();
    onCanvas = new Matrix4();
    toLens = new Matrix4();
    toWorld = new Matrix4();
    at = new Matrix4();
    eye = { x: 0, y: 0, z: 0 };
    look = { x: 0, y: 0, z: 0 };
    /** The view's camera, by where on the canvas the view is: what the player saw when they pointed. */
    viewCamera() {
        if (this.namedCamera)
            return;
        const { view, placed, lens, onCanvas, toLens, toWorld, at, eye, look } = this, { camera } = view, { width, height } = view;
        const across = this.element?.clientWidth || window.innerWidth, down = this.element?.clientHeight || window.innerHeight;
        const part = camera.viewport, w = part.width * width, h = part.height * height;
        if (!(w > 0 && h > 0))
            return;
        view.getGlobalTransform(placed, false);
        const { a, b, c, d } = placed, midX = (part.x - view.anchor.x) * width + w / 2, midY = (part.y - view.anchor.y) * height + h / 2;
        // From the camera's picture, -1 to 1 with y up, to the view's pixels, to the canvas's, to -1 to 1 over the canvas
        const x = a * midX + c * midY + placed.tx, y = b * midX + d * midY + placed.ty;
        onCanvas.set(a * w / across, -c * h / across, 0, 2 * x / across - 1, -b * w / down, d * h / down, 0, 1 - 2 * y / down, 0, 0, 1, 0, 0, 0, 0, 1);
        camera.computeProjection(w / h, lens);
        toLens.getInverse(lens.premultiply(onCanvas));
        camera.getGlobalTransform(at);
        toWorld.multiplyMatrices(at, toLens);
        const m = at.elements, length = Math.hypot(m[8], m[9], m[10]) || 1;
        eye.x = m[12];
        eye.y = m[13];
        eye.z = m[14];
        look.x = -m[8] / length;
        look.y = -m[9] / length;
        look.z = -m[10] / length;
        this.pageCamera(toWorld.elements, eye, look, { matrixWorld: at, projectionMatrixInverse: toLens });
    }
}
/**
 * A model's nodes by name, and its skeletons' joints. PixiJS 3D keeps a joint as numbers in its Skeleton and no node, so one
 * that's asked for gets a node that it follows from then on, in every skeleton with a joint of that name.
 */
class Joints extends Map {
    skeletons;
    made = new Map();
    constructor(skeletons) {
        super();
        this.skeletons = skeletons;
    }
    get(name) {
        const node = super.get(name);
        if (node && !(node instanceof Mesh3D))
            return node; // What the skeletons follow already, where it's above their joints
        return this.made.get(name) ?? this.joint(name) ?? node;
    }
    joint(name) {
        let node;
        for (const skeleton of this.skeletons) {
            const at = numberOf(skeleton, name);
            if (at < 0)
                continue;
            if (!node) {
                node = new Container3D({ label: name });
                node.position.fromArray(skeleton.localPosition, at * 3);
                node.quaternion.fromArray(skeleton.localRotation, at * 4);
                node.scale.fromArray(skeleton.localScale, at * 3);
                this.made.set(name, node);
            }
            skeleton.bindContainerBone(at, node);
        }
        return node;
    }
}
/** A joint's number in a skeleton, or -1: `indexOf` throws for a name it hasn't. */
function numberOf(skeleton, name) {
    try {
        return skeleton.indexOf(name);
    }
    catch {
        return -1;
    }
}
export { PurrError, Session } from "@purrnet/cheetah";
//# sourceMappingURL=index.js.map