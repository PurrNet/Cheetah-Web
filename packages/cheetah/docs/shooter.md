<!-- Written by the framework's docs tool from its shared page shooter.md: edit that page and write it again, not this file. -->

# A whole small game: an arena shooter

Players who move with WASD, shoot with Space, take 3 hits and come back at their spawn point, a score for each, a
HUD and a burst of particles where a shot lands. Four scripts and a scene. Each part says which rule of simulated
code it shows. [Testing it](testing.md) plays it in a test.

## The player

```ts
import { defineEntity, Events, Input, Match, on, Physics3D, simulate, Simulated, Vec2, Vec3, type Devices, type i32 } from "@purrnet/cheetah";
import { Shot } from "./shot.js";

// What a player presses, once a tick
export class Controls extends Input {
    move = Vec2.zero;
    fire = false;

    sample(devices: Devices) {
        const k = devices.keyboard;
        this.move = new Vec2((k.d.pressed ? 1 : 0) - (k.a.pressed ? 1 : 0), (k.w.pressed ? 1 : 0) - (k.s.pressed ? 1 : 0));
        this.fire = k.space.down;
    }
}

export class PlayerState extends Simulated {
    speed = 6;
    health: i32 = 3;
    score: i32 = 0;
    facing = Vec3.back;
    spawnPoint = Vec3.zero;

    // Where it was made (by the spawner): where it comes back to
    @on(Events.EarlySpawned) begin() {
        this.spawnPoint = this.position;
    }

    // Once a tick, on every machine, for the player who owns this entity, with their keys
    @simulate control(controls: Controls, controller: Physics3D.CharacterController) {
        const move = new Vec3(controls.move.x, 0, -controls.move.y);
        if (move.lengthSq() > 0) {
            this.facing = move.normalized();
            controller.move(this.facing.scale(this.speed * Match.deltaTime));
        }

        if (controls.fire) {
            Shot.spawn({
                position: this.position.add(this.facing),
                state: { shooter: this },
                body: { velocity: this.facing.scale(12) },
            });
        }
    }

    // Called by a shot that hit this player, inside the tick
    takeHit(): void {
        this.health -= 1;
    }

    // Once a tick, for every player: back to the spawn point at 0 health
    @simulate respawn() {
        if (this.health > 0) return;
        this.health = 3;
        this.position = this.spawnPoint;
        this.snap(); // shown there at once, not gliding across the arena
    }
}

// A player: a capsule that walks, with its state
export const Player = defineEntity({
    state: PlayerState,
    controller: new Physics3D.CharacterController({ radius: 0.5, height: 2 }),
});
```

- **Every field is the match's**: health, score, where it faces. They are the same on every machine and rolled back
  with the match.
- **An object is shown gliding** from where it was to where the match has it, between ticks. A jump (a respawn, a
  teleport) is shown at once with `this.snap()`.

- **A method like `takeHit`** is plain TypeScript that a simulated method calls: it changes the match as the caller
  does. One that changes another entity is called on its own line.
- **An `Input` class** says what a player presses. A `@simulate` method that takes it gets the input of the player who
  owns the entity: each machine steers its own player, and the server runs everyone's. An entity nobody owns reads the
  server's.
- **`k.space.down`** is one tick's press, however long the key is held.
- **A simulated entity is made with `spawn`**, its state's values given in `state`.

## The shot

```ts
import { defineEntity, Match, on, Physics3D, simulate, Simulated, View, type f32 } from "@purrnet/cheetah";
import { PlayerState } from "./player.js";
import { burst } from "./effects.js";

export class ShotState extends Simulated {
    age: f32 = 0;
    shooter: PlayerState | null = null;

    @simulate fly() {
        this.age += Match.deltaTime;
        if (this.age >= 2) this.destroy();
    }

    @on(Physics3D.Touched) hit(e: Physics3D.Touched) {
        const other = e.other;
        if (other === this.shooter) return;
        const shooter = this.shooter;
        if (other instanceof PlayerState) {
            other.takeHit();
            if (other.health === 0 && shooter !== null) shooter.score += 1;
        }
        const point = this.position;
        View(() => burst(point)); // particles on the page: only shown, never part of the match
        this.destroy();
    }
}

// A shot: a small sphere with no gravity that feels what it touches, and flies at the speed it was given
export const Shot = defineEntity({
    state: ShotState,
    body: new Physics3D.Body({ type: "dynamic", gravityScale: 0, bullet: true }),
    sphere: new Physics3D.SphereCollider({ radius: 0.2, trigger: true }),
});
```

- **`View(() => ...)`** is what only this machine shows: each machine makes the particles once, after the tick has
  run there. What the lambda reads of the match (`point`) is copied at that line. See [Effects](effects.md).
- **`this.destroy()`** takes the shot out of the match on every machine.

- **The match's physics** says what the shot touches: the players' capsules here, where the match has them. See
  [Physics](physics.md).

## Making a player for each person

```ts
import { Events, on, Simulated, Vec3, type i32 } from "@purrnet/cheetah";
import { Player } from "./player.js";

export class Spawner extends Simulated {
    static joined: i32 = 0;

    @on(Events.PlayerJoined) static join(e: Events.PlayerJoined) {
        const i: i32 = Spawner.joined;
        Player.spawn({ owner: e.player, position: new Vec3(i % 2 === 0 ? -6 : 6, 1, i % 4 < 2 ? -6 : 6) });
        Spawner.joined += 1;
    }

    @on(Events.PlayerLeft) static leave(e: Events.PlayerLeft) {
        for (const body of Player.findAll())
            if (body.owner === e.player) body.destroy();
    }
}
```

- **A player joining is an event of the match**: its handler runs on every machine as someone joins, the host too, as
  Play starts.
- **`owner: player` in `spawn`** makes the new player theirs: the player's tick then runs with their input.
- **`T.findAll()`** is every player in the match, in the same order on every machine.

## The HUD

```ts
import type { Simulation } from "@purrnet/three";
import { Player } from "./player.js";

// Called by the page each frame, after sim.frame()
export function showHud(sim: Simulation, scores: HTMLElement, health: HTMLElement): void {
    let text = "";
    for (const p of sim.entities(Player)) {
        text += `Player ${p.state.owner}: ${p.state.score}\n`;
        if (p.isOwner) health.textContent = `Health: ${p.state.health}`;
    }
    scores.textContent = text;
}
```

Plain code reads the match's objects as this frame shows them, and changes nothing of the match. `isOwner` is
true for the player this machine steers.

## The scene

The page loads the game and draws it with Three.js:

```ts
import * as THREE from "three";
import { Simulation } from "@purrnet/three";
import { game } from "./game/game.js";
import { Player } from "./player.js";
import { Shot } from "./shot.js";
import { showHud } from "./hud.js";

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 14, 14);
camera.lookAt(0, 0, 0);
scene.add(new THREE.HemisphereLight("#ffffff", "#444444", 2));
const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.1, 20), new THREE.MeshStandardMaterial());
floor.position.y = -0.05;
scene.add(floor);

const renderer = new THREE.WebGLRenderer();
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
const scores = document.querySelector<HTMLElement>("#scores")!;
const health = document.querySelector<HTMLElement>("#health")!;

const sim = await Simulation.load(game, { scene, canvas: renderer.domElement });
sim.models(Player, () => new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 1), new THREE.MeshStandardMaterial()));
sim.models(Shot, () => new THREE.Mesh(new THREE.SphereGeometry(0.2), new THREE.MeshStandardMaterial()));

renderer.setAnimationLoop(() => {
    sim.frame();
    showHud(sim, scores, health);
    renderer.render(scene, camera);
});
```

The match has no floor of its own here: players walk on a plane at the height they were made at. Run `npm run dev`:
you are a capsule, WASD moves it and Space shoots. Others join as [Getting started](getting-started.md) says.
