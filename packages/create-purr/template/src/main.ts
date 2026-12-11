// The page: Three.js draws the game (runner.ts), which @purrnet/three runs and places a model for each runner.
// What's here is plain Three.js: the renderer, camera, lights and loop are the page's own.
import * as THREE from "three";
import { Vec3 } from "@purrnet/simulation";
import { Simulation } from "@purrnet/three";
// Generated on first `npm run dev` or `npm run build` (run Vite before `tsc --noEmit` on a fresh checkout)
import { game } from "./game/game.js"; // Written by purr() (vite.config.ts) from the simulated classes
import { Runner } from "./runner.js";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const hud = document.querySelector<HTMLDivElement>("#hud")!;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#101418");
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
scene.add(new THREE.HemisphereLight("#ffffff", "#334455", 2.5));
const sun = new THREE.DirectionalLight("#ffffff", 2);
sun.position.set(4, 10, 6);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: "#2a3440" }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// The game: Main's match on this page alone; call Session.open() or Session.join(code) to play with others
const sim = await Simulation.load(game, { scene, canvas });

// A model for each runner: yours stands out. Its position and rotation are the match's, each frame; Runner's @view
// animates a child of it (the body), not the model itself
const body = new THREE.CapsuleGeometry(0.4, 0.6, 4, 12);
sim.models(Runner, (runner) => {
    const color = runner.isOwner ? "#f2a33a" : "#6aa7e8";
    const model = new THREE.Group();
    model.add(new THREE.Mesh(body, new THREE.MeshStandardMaterial({ color })));
    return model;
});

// A click on the ground sends your runner there: Three finds the point, and the match moves it
const pointer = new THREE.Vector2();
const ray = new THREE.Raycaster();
canvas.addEventListener("pointerdown", (event) => {
    const me = sim.entities(Runner).find((runner) => runner.isOwner);
    if (!me) return;
    pointer.set((event.offsetX / canvas.clientWidth) * 2 - 1, -(event.offsetY / canvas.clientHeight) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObject(ground)[0];
    if (hit) me.goTo(new Vec3(hit.point.x, hit.point.y, hit.point.z)); // A command: the match moves it
});

function resize(): void {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (canvas.width !== Math.floor(width * renderer.getPixelRatio())) {
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
    }
}

const follow = new THREE.Vector3();
renderer.setAnimationLoop(() => {
    resize();
    sim.frame();
    // The camera follows your runner
    const me = sim.entities(Runner).find((runner) => runner.isOwner);
    const model = me && sim.modelOf(me);
    if (model) follow.lerp(model.position, 0.1);
    camera.position.set(follow.x, follow.y + 9, follow.z + 9);
    camera.lookAt(follow);
    const status = sim.status;
    hud.textContent = `${sim.entities(Runner).length} playing` +
        (status.room ? ` · room ${status.room}` : "") + " · WASD or click to move";
    renderer.render(scene, camera);
});
