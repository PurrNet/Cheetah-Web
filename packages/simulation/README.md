# `@purrnet/simulation`

Deterministic, server-authoritative, predicted, and rolled-back multiplayer simulation for web games, written in TypeScript and compiled to WebAssembly by `@purrnet/vite`.

Draws nothing by itself — pair with [`@purrnet/three`](../three/README.md) to render with Three.js, or drive `Simulation` directly from your own renderer.

## Mental model: simulation vs. view

Simulated code runs identically on every machine and inside rollback. Visuals, audio, Three.js objects, and DOM live outside the match:

- **Simulated state**: fields on a class extending `Simulated` (`f32` / `number`, `i32`, `bool`, `string`, `Vec2`, `Vec3`, `Quat`, `PlayerID`, entity refs, arrays, `Map`, `Set`) and `static` fields on it.
- **Simulated methods**: `@simulate` (runs every tick), `@on(Event)` (runs when an event is sent), `@command` (sent from the page or UI; add `@withOwnership` so only the owner can invoke it).
- **View / local-only code** (never simulated, runs in the browser):
  - `@local` fields — per-machine state (animation timers, flash counters).
  - `@view` methods — run once per rendered frame on the entity's Three.js model.
  - `View(() => { ... })` — inline one-shot visual/audio effect inside a simulated method; outer simulated values read inside are copied automatically when the tick runs (pass `View({ verified: true }, () => { ... })` to fire only after server confirmation).
  - `@on(Event) @local` (and `@verified`) — reacts to match events on this machine only.

See also [`docs/views.md`](docs/views.md) and [`docs/time-scale.md`](docs/time-scale.md).

## Quick example

```ts
import {
  Events, Input, Match, MatchEvent, Simulated, Vec2, Vec3, View, noPlayer,
  command, local, on, simulate, view, withOwnership, type Devices, type PlayerID, type i32,
} from "@purrnet/simulation";
import type { Object3D } from "three";

export class Controls extends Input {
  move = Vec2.zero;
  fire = false;

  sample(devices: Devices): void {
    const k = devices.keyboard;
    this.move = new Vec2(
      (k.d.pressed || k.rightArrow.pressed ? 1 : 0) - (k.a.pressed || k.leftArrow.pressed ? 1 : 0),
      (k.w.pressed || k.upArrow.pressed ? 1 : 0) - (k.s.pressed || k.downArrow.pressed ? 1 : 0),
    );
    this.fire = k.space.down;
  }
}

export class Hit extends MatchEvent {
  attacker: PlayerID = noPlayer;
  at = Vec3.zero;
}

export class Player extends Simulated {
  hp: i32 = 3;
  score: i32 = 0;
  @local flash = 0;

  @on(Events.PlayerJoined) static join(e: Events.PlayerJoined) {
    Player.spawn({ position: new Vec3(0, 1, 0), owner: e.player });
  }

  @on(Events.PlayerLeft) static leave(e: Events.PlayerLeft) {
    for (const p of Player.findAll()) {
      if (p.owner === e.player) p.destroy();
    }
  }

  @simulate step(controls: Controls) {
    const dir = new Vec3(controls.move.x, 0, -controls.move.y);
    if (dir.lengthSq() > 0) {
      this.position = this.position.add(dir.normalized().scale(6 * Match.deltaTime));
    }
  }

  @on(Hit) onHit(e: Hit) {
    this.hp -= 1;
    const hitAt = e.at;
    View(() => { this.flash = 1; /* spawn particle burst at hitAt */ });
  }

  @view animate(model: Object3D) {
    this.flash = Math.max(0, this.flash - 0.05);
  }
}
```

## Events: `entity.send` vs. `Match.send`

- `target.send(Hit, { attacker, at })` — targeted event heard by **instance** `@on(Hit)` methods on `target`'s class.
- `Match.send(RoundOver, { winner })` — match-wide event heard by **static** `@on(RoundOver)` methods.

## Input devices

- `PageDevices` listens on `window` and maps keys by **`KeyboardEvent.code`** (`KeyW`, `KeyA`, `KeyS`, `KeyD`, `ArrowUp`, `ArrowLeft`, `Space`, etc.) while ignoring events originating inside `INPUT`/`TEXTAREA`/`SELECT`.
- Each button exposes `.pressed` (held), `.down` (went down this tick), and `.up` (released this tick).

## Multiplayer sessions

```ts
import { Session } from "@purrnet/simulation";

Session.open();          // host a match and get a room code on sim.status.room
Session.join(roomCode);  // join an existing room
Session.leave();         // leave the current match
```

## TypeScript subset rules in simulated methods

- `for (const x of Foo.findAll())` works directly inside `@simulate`, `@on`, and `@command` methods (not inside unmarked helper methods or `BehaviorTree` leaves). Writes to `x.field = ...` inside the loop lower to deferred end-of-tick edits, so a later read of `x.field` in the same loop sees its pre-edit value; when you need immediate read-after-write on another entity, send it a targeted event (`x.send(MyEvent, ...)`).
- Compile-time literal constants (`const SPEED = 8;` — in the same file or imported) are folded into both method bodies and class field initializers. Non-constant page variables and DOM/Three.js calls are refused (`PTS0003`) — move them into `View(() => ...)`, `@on(...) @local`, or `@view`.
- Reusable simulated helper functions must be instance or `static` methods on a `Simulated` class (not free module-level functions).
- Conditions must be explicit booleans (for example `if (hit !== null)` or `if (count !== 0)` rather than `if (hit)`).
- On `@command` methods that also take injected match parameters (`body?: Physics3D.Body`, `sender?: Sender`), mark injected parameters optional so page callers only pass payload arguments (`entity.myCmd(arg)`), put `sender?: Sender` **last**, and access them with `sender!` / `body!` inside the simulated body.
- Use `i32` for integer counters/scores and `f32` (default `number`) for floats; `NaN`, `Infinity`, and `undefined` are not allowed in simulation state. Use `noPlayer` (not `0`) as the default for `PlayerID` fields; omit `owner` (or pass `owner: noPlayer`) in `spawn(...)` for unowned entities.
- On a fresh checkout, run `npm run build` (or `npm run dev`) before `tsc --noEmit` so `@purrnet/vite` generates `src/game/game.d.ts`.

## Async coroutines, ordering, behavior trees & collections

- **Async coroutines**: mark `@on(...)` handlers or helper methods `async` and `await Match.wait(seconds)` or `await Match.nextTick()` (deterministic, rolled back, and paused when `Match.timeScale === 0`).
- **Standalone systems & execution ordering**: write `static @simulate` methods on any `Simulated` class and decorate with `@before(Stages.Physics)`, `@after(Stages.Physics)`, `@before(OtherClass)`, or `@after(OtherClass)` (imported from `@purrnet/simulation`).
- **Behavior trees (`BehaviorTree`)**: declare `static readonly brain = BehaviorTree.selector<Guard>(g => g.stunned(), g => g.chase(), g => g.patrol())` and call `Guard.brain.run(this)` in `@simulate` (works on both `Guard.spawn(...)` and `defineEntity({ guard: Guard, ... })`). Note that `selector` and `sequence` resume a `BehaviorStatus.Running` leaf directly on the next tick without re-checking higher-priority branches — return `BehaviorStatus.Success` from per-tick priority leaves (or call `Guard.brain.reset(this)` on interrupts). Populate perception fields in `@simulate` before `brain.run(this)` if leaves need `findAll()` results.
- **`Map<K, V>` and `Set<K>`**: keys may be `i32`, `string`, `PlayerID`, or entity references. Use `map.get(key) ?? fallback` for lookups, `map.set(k, v)`, `map.has(k)`, `map.delete(k)`, `map.clear()`, `map.size`, and `set.add(k)`, `set.has(k)`, `set.delete(k)`, `set.clear()`, `set.size`. On the page, they deserialize into standard JavaScript `Map` and `Set` instances.

## Deterministic random & math

- **`Math.random()`** inside simulated code (`@simulate`, `@on`, `@command`) is automatically lowered to Purr's deterministic, rollback-safe PRNG — identical across all machines and replays.
- Standard `Math.*` functions (`abs`, `min`, `max`, `floor`, `ceil`, `round`, `sqrt`, `sin`, `cos`, `tan`, `atan2`, `pow`, `sign`, `clz32`, etc.) are lowered to Purr's deterministic cross-platform math.

## Inheritance, entity references, strings & collections

- **Simulated inheritance**: use `export abstract class Pickup extends Simulated` with concrete subclasses (`export class Coin extends Pickup`). `Pickup.findAll()` and `sim.entities(Pickup)` return all active subclass instances (`item instanceof Coin`). Prefer `abstract class` for base classes that are never spawned directly.
- **Nullable entity references**: declare `carrier: Player | null = null` and check `if (this.carrier && this.carrier.alive)`.
- **Static simulated fields**: `static eventLog: string[] = []` on a `Simulated` class lives in match state (rolled back & hashed) and can be read directly on the page as `MatchState.eventLog`.
- **Supported list & string methods**:
  - Lists (`T[]`): `.length`, `[i]`, `push`, `pop`, `shift`, `splice(i, 1)`, `splice(i, 0, x)`, `sort((a, b) => ...)`, `includes`, `indexOf`, `slice()`, `for ... of`, and `list.length = 0`.
  - Strings (`string`): `.length`, `includes`, `startsWith`, `endsWith`, `indexOf`, `slice`, `charAt`, `trim`, `replaceAll`, `<` / `<=` / `>` / `>=`, `+`, and template literals.
- **3D Character Controller, Joints, Procedural Mesh Colliders, Lag Compensation & Endless Chunks**:
  - Use `new Physics3D.CharacterController({ ... })` inside `defineEntity(...)` (`controller.move(delta)`, `controller.simpleMove(speed)`, `controller.isGrounded`, `controller.velocity`, `controller.collisionFlags`).
  - Create deterministic 3D joints in simulated code with `Physics3D.hingeJoint(bodyA, bodyB, { ... })` (and `fixedJoint`, `ballJoint`, `sliderJoint`).
  - Layer-masked shape overlaps: `Physics3D.overlap(new Physics3D.SphereCollider({ radius }), origin, { mask })` (`BodyOptions` sets `layer` & `mask`; `QueryOptions` / `OverlapOptions` filter by `category` & `mask`).
  - Lag compensation (physics rewind): set `purr({ maxRewind: 0.5 })` in `vite.config.ts`, mark target bodies with `new Physics3D.Body({ ..., rewind: true })` (or `Physics2D.Body`), and pass `{ rewind: true }` to `Physics3D.raycast` / `cast` / `overlap` (or `Physics2D.*`) from an owned entity's `@simulate` / `@command`.
  - Build deterministic meshes with `const m = new Geometry.Mesh(); m.addBox(...); m.addGrid(cellsX, cellsZ, size, heights); m.weld(0.001); m.recalculateNormals();` and update static colliders via `PurrMeshCollider.set(this, m)` or `PurrMeshCollider.set(this, verts, indices)`.
  - Stream endless worlds with `Chunks.size`, `Chunks.linger`, `Chunks.setViewer(player, e.player, new Int3(1, 0, 1))` (works on both `Transform` entities and physics/CharacterController entities), `@on(Chunks.Loading)` / `@on(Chunks.Unloading)`, and `MyEntity.spawn({ position, inChunk: chunk })` (or `Chunks.attach(e, chunk)`). Note: when `Chunks` (state hiding) is active, avoid `View(() => ...)` inside `@command` (commands run on the server alone); use a synced counter watched in `@view` instead.

## Physics (`Physics2D` / `Physics3D` & `defineEntity`)

Attach deterministic Box2D (`Physics2D`) or Box3D (`Physics3D`) bodies and colliders using `defineEntity(...)`. Pass any component of the entity (such as `body: Physics2D.Body`) as a parameter to `@simulate`, `@on`, or `@command` methods on its `Simulated` class:

```ts
import { Physics2D, Simulated, Vec2, defineEntity, simulate, type f32 } from "@purrnet/simulation";

export class Player extends Simulated {
  bodyPos = Vec2.zero;

  @simulate step(controls: Controls, body: Physics2D.Body) {
    body.velocity = new Vec2(controls.move.x * 6, body.velocity.y);
    const hit = Physics2D.raycast(body.position, new Vec2(0, -1), 0.7, { ignore: this });
    if (hit && controls.jump) body.impulse = new Vec2(0, 12);
    this.bodyPos = body.position; // mirror if other entities read carrier.bodyPos
  }
}

export const PlayerEntity = defineEntity({
  player: Player,
  body: new Physics2D.Body({ type: "dynamic", fixedRotation: true }),
  box: new Physics2D.BoxCollider({ size: new Vec2(0.8, 1.2) }), // full width & height (not half-extents)
});
```

- `BoxCollider` `size` is **full width & height** (or full width/height/depth in 3D, not half-extents).
- Raycast signatures: `Physics2D.raycast(origin, dir, maxDist, opts)` (direction + distance) vs `Physics3D.raycast(from, to, opts)` (start point to end point).
- Spawn with `PlayerEntity.spawn({ body: { position: new Vec2(0, 2) }, owner: e.player })`.
- Render with `sim.models(PlayerEntity, (e) => ...)` in `@purrnet/three`, and read via `sim.entities(PlayerEntity)` or `sim.entities(Player)`.
- See `dist/physics2d.d.ts` and `dist/physics3d.d.ts` for full body, collider, joint, raycast, and world-gravity APIs.
