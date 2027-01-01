// @purrnet/phaser: a PurrNet Cheetah game shown with Phaser. Which entity has which model, its
// parents and its place each frame are @purrnet/cheetah/binding's ModelSimulation, the same for every renderer. What's
// here is Phaser's own: its scene and the scene's end, game objects that hold no children, pixels with y down, and its
// main camera. Phaser itself is imported for its types alone: everything is reached through the page's own scene.
//
//   async create() {
//       this.sim = await Simulation.load(game, { scene: this, pixelsPerUnit: 48 });
//       this.sim.models(Player, () => this.add.sprite(0, 0, "player"));
//   }
//   update() { this.sim?.frame(); }
import { Simulation as Core } from "@purrnet/cheetah";
import { described, ModelSimulation, PurrError } from "@purrnet/cheetah/binding";
const isContainer = (model) => Array.isArray(model.list) && typeof model.addAt === "function";
/**
 * Runs the game and shows its entities with Phaser's game objects. The match has y up and counts in units, and Phaser has
 * y down and counts in pixels: places are turned over and multiplied here, so a sprite stays upright and is drawn in
 * pixels. With `purr({ pixels: true })` the match counts as Phaser does, and they go as they are. Phaser frees nothing by itself, so a model is destroyed with its entity.
 */
export class Simulation extends ModelSimulation {
    /** The scene that shows the match. */
    scene;
    /** How many of the scene's pixels one unit of the match is. */
    pixelsPerUnit;
    /** Which way the match's y goes on the page: 1 is down, in one that counts in pixels (`purr({ pixels: true })`). */
    down;
    /** Stands for the scene, where a model with no parent is. It's never drawn. */
    top = {};
    /** A Container beside each model that is a parent and can't hold children itself (a Sprite), which does it for it. */
    carriers = new Map();
    carried = new Map();
    sceneOver = false;
    /** @internal Made by load(). */
    constructor(game, page, schema, options) {
        super(game, page, schema, options);
        this.scene = options.scene;
        this.pixelsPerUnit = game.pixels ? 1 : options.pixelsPerUnit ?? 100;
        this.down = game.pixels ? 1 : -1;
        this.scene.events.once("shutdown", this.endWithScene, this);
        this.scene.events.once("destroy", this.endWithScene, this);
    }
    /** @internal */
    static optionNames = [...Core.optionNames, "scene", "pixelsPerUnit"];
    /** @internal */
    static checkOwnOptions(options, game) {
        const { scene, pixelsPerUnit = 100 } = options;
        if (!scene || typeof scene !== "object" || !("sys" in scene)) {
            throw new PurrError("PWB0011", "Simulation.load from @purrnet/phaser needs a scene, " +
                `\`Simulation.load(game, { scene: this })\` in a Phaser scene's create(), not ${described(scene)}`);
        }
        if (!scene.cameras?.main || !scene.add) {
            throw new PurrError("PWB0011", "Simulation.load was given a Phaser scene that hasn't started. Call it in its create().");
        }
        if (game?.pixels && options.pixelsPerUnit !== undefined) {
            throw new PurrError("PWB0010", "The match counts in pixels already. Remove pixelsPerUnit from Simulation.load.");
        }
        if (!(pixelsPerUnit > 0 && pixelsPerUnit < Infinity)) {
            throw new PurrError("PWB0010", `pixelsPerUnit is how many pixels one unit of the match is, a number over 0, not ${described(pixelsPerUnit)}`);
        }
    }
    /** @internal */
    static create(game, page, schema, options) {
        return new Simulation(game, page, schema, { ...options, canvas: options.canvas ?? options.scene.game.canvas });
    }
    modelKind = "a Phaser game object with a place, like this.add.sprite(...) or this.add.container()";
    get root() { return this.top; }
    isModel(value) {
        return !!value && typeof value === "object" && "parentContainer" in value && "setPosition" in value && "setRotation" in value;
    }
    makeGroup() { return this.scene.add.container(); }
    modelParent(model) {
        if (model !== this.top && !model.scene)
            return this.top; // The page destroyed it. There's nothing to put anywhere
        const within = model.parentContainer;
        if (within)
            return this.carried.get(within) ?? within;
        return model.displayList ? this.top : null; // The scene's list, or a Layer the page put it in
    }
    attach(parent, model) {
        if (!model.scene || (parent !== this.top && !parent.scene))
            return;
        const into = parent === this.top ? null : isContainer(parent) ? parent : this.carrierOf(parent);
        this.put(model, into);
        const carrier = this.carriers.get(model);
        if (carrier)
            this.put(carrier, into);
    }
    put(model, into) {
        if (into)
            into.add(model);
        else if (model.parentContainer)
            model.parentContainer.remove(model); // Which gives it back to the scene
        else if (!model.displayList)
            model.addToDisplayList();
    }
    carrierOf(model) {
        let carrier = this.carriers.get(model);
        if (!carrier) {
            carrier = this.scene.add.container();
            this.carriers.set(model, carrier);
            this.carried.set(carrier, model);
            if (model.parentContainer)
                model.parentContainer.add(carrier);
        }
        return carrier;
    }
    detach(model) {
        if (!model.scene)
            return;
        model.parentContainer?.remove(model);
        model.removeFromDisplayList();
        const carrier = this.carriers.get(model);
        if (carrier)
            this.detach(carrier);
    }
    discard(model) {
        const carrier = this.carriers.get(model);
        if (carrier) {
            this.carriers.delete(model);
            this.carried.delete(carrier);
            carrier.removeAll(); // The models in it are other entities'
            carrier.destroy();
        }
        model.destroy();
    }
    destroyed(model) { return !model.scene; }
    move(model, x, y, _z, qx, qy, qz, qw) {
        model.x = x * this.pixelsPerUnit;
        model.y = y * this.pixelsPerUnit * this.down;
        model.rotation = this.down * Math.atan2(2 * (qw * qz + qx * qy), 1 - 2 * (qy * qy + qz * qz)); // Its turn about z
        if (this.carriers.size)
            this.carry(model);
    }
    resize(model, x, y) {
        model.setScale(x, y);
        if (this.carriers.size)
            this.carry(model);
    }
    /** What a model's children take from it, given to the Container that holds them for it. */
    carry(model) {
        const carrier = this.carriers.get(model);
        if (!carrier)
            return;
        carrier.setPosition(model.x, model.y).setRotation(model.rotation).setScale(model.scaleX, model.scaleY);
        carrier.setVisible(model.visible ?? true).setAlpha(model.alpha ?? 1);
        if (carrier.depth !== (model.depth ?? 0))
            carrier.setDepth(model.depth ?? 0); // Setting it sorts the scene
    }
    /** The parts of a Container, for the match's animator, are named with setName. */
    bonesOf(model) {
        const bones = new Map();
        const visit = (at) => {
            if (at.name && !bones.has(at.name))
                bones.set(at.name, at);
            if (isContainer(at))
                for (const child of at.list)
                    if (this.isModel(child))
                        visit(child);
        };
        visit(model);
        return bones;
    }
    /** Runs a frame. Call it from the scene's `update()`. Once the scene has shut down it does nothing. */
    frame() {
        if (this.sceneOver)
            return;
        this.mainCamera();
        super.frame();
    }
    middle = { x: 0, y: 0 };
    right = { x: 0, y: 0 };
    above = { x: 0, y: 0 };
    /** The scene's main camera, as it was last drawn: what the player saw when they pointed. */
    mainCamera() {
        const camera = this.scene.cameras.main, { width, height } = this.scene.scale, unit = this.pixelsPerUnit, down = this.down * unit;
        if (!camera)
            return;
        const { middle, right, above } = this;
        camera.getWorldPoint(width / 2, height / 2, middle);
        camera.getWorldPoint(width, height / 2, right);
        camera.getWorldPoint(width / 2, 0, above);
        this.flatCamera(middle.x / unit, middle.y / down, right.x / unit, right.y / down, above.x / unit, above.y / down);
    }
    endWithScene() {
        this.sceneOver = true;
        this.close();
    }
    close() {
        this.scene.events.off("shutdown", this.endWithScene, this);
        this.scene.events.off("destroy", this.endWithScene, this);
        super.close();
    }
}
export { PurrError, Session } from "@purrnet/cheetah";
//# sourceMappingURL=index.js.map