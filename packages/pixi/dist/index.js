// @purrnet/pixi: a PurrNet Cheetah game shown with PixiJS. Which entity has which model, its
// parents and its place each frame are @purrnet/cheetah/binding's ModelSimulation, the same for every renderer. What's
// here is PixiJS's own: its scene, its Containers, pixels with y down, and where the scene is as a camera.
//
//   const sim = await Simulation.load(game, { scene, canvas: app.canvas, pixelsPerUnit: 48 });
//   sim.models(Player, () => new Graphics().circle(0, 0, 24).fill("#f2a33a"));
//   app.ticker.add(() => sim.frame());
import { Container, Point } from "pixi.js";
import { Simulation as Core } from "@purrnet/cheetah";
import { described, ModelSimulation, PurrError } from "@purrnet/cheetah/binding";
/**
 * Runs the game and shows its entities with PixiJS. The match has y up and counts in units, and PixiJS has y down and
 * counts in pixels: places are turned over and multiplied here, so a sprite stays upright and is drawn in pixels. With
 * `purr({ pixels: true })` the match counts as PixiJS does, and they go as they are.
 */
export class Simulation extends ModelSimulation {
    /** Where the game's models go. */
    scene;
    /** How many of the scene's pixels one unit of the match is. */
    pixelsPerUnit;
    /** Which way the match's y goes on the page: 1 is down, in one that counts in pixels (`purr({ pixels: true })`). */
    down;
    element;
    /** @internal Made by load(). */
    constructor(game, page, schema, options) {
        super(game, page, schema, options);
        this.scene = options.scene;
        this.pixelsPerUnit = game.pixels ? 1 : options.pixelsPerUnit ?? 100;
        this.down = game.pixels ? 1 : -1;
        this.element = options.canvas;
    }
    /** @internal */
    static optionNames = [...Core.optionNames, "scene", "pixelsPerUnit"];
    /** @internal */
    static checkOwnOptions(options, game) {
        const { scene, pixelsPerUnit = 100 } = options;
        if (!(scene instanceof Container)) {
            throw new PurrError("PWB0011", "Simulation.load from @purrnet/pixi needs a scene, a PixiJS Container on app.stage, " +
                `\`Simulation.load(game, { scene })\`, not ${described(scene)}` + (scene && typeof scene === "object" && "addChild" in scene
                ? " from another copy of pixi.js. Make the page and @purrnet/pixi share one (your bundler's dedupe)." : ""));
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
        return new Simulation(game, page, schema, options);
    }
    modelKind = "a PixiJS Container, like a Sprite or a Graphics";
    get root() { return this.scene; }
    isModel(value) { return value instanceof Container; }
    makeGroup() { return new Container(); }
    modelParent(model) { return model.parent; }
    attach(parent, model) { parent.addChild(model); }
    detach(model) { model.removeFromParent(); }
    destroyed(model) { return model.destroyed; }
    move(model, x, y, _z, qx, qy, qz, qw) {
        model.position.set(x * this.pixelsPerUnit, y * this.pixelsPerUnit * this.down);
        model.rotation = this.down * Math.atan2(2 * (qw * qz + qx * qy), 1 - 2 * (qy * qy + qz * qz)); // Its turn about z
    }
    resize(model, x, y) {
        model.scale.set(x, y);
    }
    /** A Container's name for the match's animator is its label. */
    bonesOf(model) {
        const bones = new Map();
        const visit = (at) => {
            if (at.label && !bones.has(at.label))
                bones.set(at.label, at);
            at.children.forEach(visit);
        };
        visit(model);
        return bones;
    }
    frame() {
        this.sceneAsCamera();
        super.frame();
    }
    start = new Point();
    along = new Point();
    up = new Point();
    /** PixiJS has no camera: where the scene is on the canvas says what the player sees. */
    sceneAsCamera() {
        const width = this.element?.clientWidth ?? window.innerWidth, height = this.element?.clientHeight ?? window.innerHeight;
        // By where three of its points are: PixiJS has no getGlobalTransform before 8.6
        const { scene, start, along, up } = this;
        scene.toGlobal({ x: 0, y: 0 }, start);
        scene.toGlobal({ x: 1, y: 0 }, along);
        scene.toGlobal({ x: 0, y: 1 }, up);
        const { x: tx, y: ty } = start, a = along.x - tx, b = along.y - ty, c = up.x - tx, d = up.y - ty;
        const area = (a * d - b * c) * this.pixelsPerUnit;
        if (!width || !height || !area)
            return;
        const x = width / 2 - tx, y = height / 2 - ty; // The canvas's middle from the scene's (0, 0), in the canvas's pixels
        const atX = (d * x - c * y) / area, down = this.down * area, atY = (a * y - b * x) / down;
        this.flatCamera(atX, atY, atX + d * width / 2 / area, atY - b * width / 2 / down, atX + c * height / 2 / area, atY - a * height / 2 / down);
    }
}
export { PurrError, Session } from "@purrnet/cheetah";
//# sourceMappingURL=index.js.map