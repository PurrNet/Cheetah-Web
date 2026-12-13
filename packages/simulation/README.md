# `@purrnet/simulation`

Deterministic, server-authoritative, predicted, and rolled-back multiplayer simulation for web games, written in TypeScript and compiled to WebAssembly by `@purrnet/vite`.

Draws nothing by itself. Pair with [`@purrnet/three`](../three/README.md) to render with Three.js, or drive `Simulation` directly from your own renderer.

## Mental model: simulation vs. view

Simulated code runs identically on every machine and inside rollback. Visuals, audio, Three.js objects, and DOM live outside the match:

- **Simulated state**: fields on a class extending `Simulated` (`f32` / `number`, `i32`, `bool`, `string`, `Vec2`, `Vec3`, `Quat`, `PlayerID`, entity refs, arrays, `Map`, `Set`) and `static` fields on it.
- **Simulated methods**: `@simulate` (runs every tick), `@on(Event)` (runs when an event is sent), `@command` (sent from the page or UI; add `@withOwnership` so only the owner can invoke it).
- **View / local-only code** (never simulated, runs in the browser):
  - `@local` fields: per-machine state (animation timers, flash counters).
  - `@view` methods: run once per rendered frame on the entity's Three.js model.
  - `View(() => { ... })`: inline one-shot visual/audio effect inside a simulated method; outer simulated values read inside are copied automatically when the tick runs (pass `View({ verified: true }, () => { ... })` to fire only after server confirmation).
  - `@on(Event) @local` (and `@verified`): reacts to match events on this machine only.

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

## Parenting and local coordinates

```ts
// In simulated code, attach an existing rider at a seat offset.
rider.setParent(rig, false);
rider.localPosition = new Vec3(0, 1, 0);
rider.localRotation = Quat.identity;

// Spawn directly under the rig, or detach while keeping the world pose.
const lamp = Lamp.spawn({ parent: rig, localPosition: Vec3.up });
if (passenger.parent === rig) passenger.setParent(null);
```

`setParent(rig)` keeps the world pose. Pass `false` to keep the local pose, including local
coordinates you write in the same tick. The link changes at tick end, so `parent` still
reads the previous link until then. A root has `parent === null`.

Both simulated classes and `defineEntity` bundles accept a parent at spawn. With a parent,
use `localPosition`, `localRotation` and `localScale` for offsets, or `position` and `rotation`
for a world pose. Choose one space per spawn. A parent alone puts the child at its origin.
Physics bodies and character controllers own their poses and cannot participate in parenting.

On the page, read the live handle's `parent`, local fields, and world `position` and `rotation`.
Three.js attaches the model under its parent's model or a group and returns it to the scene
when detached. Send a command to change the hierarchy from the page.

## Events: `entity.send` vs. `Match.send`

- `target.send(Hit, { attacker, at })` reaches the **instance** `@on(Hit)` methods on the target's components. With `defineEntity({ pilot: Pilot, vault: Vault })`, both components can listen with `@on(Hit) @local`. Add `@verified` to wait for server confirmation.
- `Match.send(RoundOver, { winner })`: match-wide event heard by **static** `@on(RoundOver)` methods.

## Input devices

- `PageDevices` listens on `window` and maps keys by **`KeyboardEvent.code`** (`KeyW`, `KeyA`, `KeyS`, `KeyD`, `ArrowUp`, `ArrowLeft`, `Space`, etc.) while ignoring events originating inside `INPUT`/`TEXTAREA`/`SELECT`.
- Each button exposes `.pressed` (held), `.down` (went down this tick), and `.up` (released this tick).

## Multiplayer sessions

```ts
import { Session } from "@purrnet/simulation";

Session.open();          // host a match and get a room code on sim.status.room
Session.join(roomCode);  // join an existing room
Session.leave();         // leave the current match
Session.onDisconnected(({ reason, message }) => menu.say(message));  // why a match ended, or a join failed
```

## Returning players and level changes

Keep inventory and the current level in simulated state. For a level change within one match, advance the level there and let each view rebuild its scenery from that value. Changing a local scene alone cannot advance the other peers.

Treat a returning connection as a new claim on the saved inventory. Have the host verify the returning account before transferring control. A client-supplied seat number or display name alone lets someone else claim that inventory. Name an authenticator for that: one account is one player of the match ([Who may join a match](docs/who-joins.md)).

## TypeScript subset rules in simulated methods

- `for (const x of Foo.findAll())` works directly inside `@simulate`, `@on`, and `@command` methods (not inside unmarked helper methods or `BehaviorTree` leaves). Writes to `x.field = ...` inside the loop lower to deferred end-of-tick edits, so a later read of `x.field` in the same loop sees its pre-edit value; when you need immediate read-after-write on another entity, send it a targeted event (`x.send(MyEvent, ...)`).
- Compile-time literal constants (`const SPEED = 8;`, in the same file or imported) are folded into both method bodies and class field initializers. Non-constant page variables and DOM/Three.js calls are refused (`PTS0003`). Move them into `View(() => ...)`, `@on(...) @local`, or `@view`.
- Reusable simulated helper functions must be instance or `static` methods on a `Simulated` class (not free module-level functions).
- Conditions must be explicit booleans (for example `if (hit !== null)` or `if (count !== 0)` rather than `if (hit)`).
- On `@command` methods that also take injected match parameters (`body?: Physics3D.Body`, `sender?: Sender`), mark injected parameters optional so page callers only pass payload arguments (`entity.myCmd(arg)`), put `sender?: Sender` **last**, and access them with `sender!` / `body!` inside the simulated body.
- Use `i32` for integer counters/scores and `f32` (default `number`) for floats; `NaN`, `Infinity`, and `undefined` are not allowed in simulation state. Use `noPlayer` (not `0`) as the default for `PlayerID` fields; omit `owner` (or pass `owner: noPlayer`) in `spawn(...)` for unowned entities.
- Use numeric `enum` or `const enum` declarations for discrete state, such as `enum ConvoyAlert { Green, Amber, Red }` and `alert: ConvoyAlert = ConvoyAlert.Green`. Members must have constant signed 32-bit integer values. Compare members of the same enum, store them in lists and maps, or watch the field with `@onChanged("alert")`.
- On a fresh checkout, run `npm run build` (or `npm run dev`) before `tsc --noEmit` so `@purrnet/vite` generates `src/game/game.d.ts`. If you include `vite.config.ts` in strict type checking, run `npm install -D @types/node`. If your tsconfig lists `compilerOptions.types`, include `"node"` alongside `"vite/client"`.

## Async coroutines, ordering, behavior trees & collections

- **Async coroutines**: mark `@on(...)` handlers or helper methods `async` and `await Match.wait(seconds)` or `await Match.nextTick()` (deterministic, rolled back, and paused when `Match.timeScale === 0`).
- **Standalone systems & execution ordering**: write `static @simulate` methods on any `Simulated` class and decorate with `@before(Stages.Physics)`, `@after(Stages.Physics)`, `@before(OtherClass)`, or `@after(OtherClass)` (imported from `@purrnet/simulation`).
- **Behavior trees (`BehaviorTree`)**: declare `static readonly brain = BehaviorTree.selector<Guard>(g => g.stunned(), g => g.chase(), g => g.patrol())` and call `Guard.brain.run(this)` in `@simulate` (works on both `Guard.spawn(...)` and `defineEntity({ guard: Guard, ... })`). Note that `selector` and `sequence` resume a `BehaviorStatus.Running` leaf directly on the next tick without re-checking higher-priority branches. Return `BehaviorStatus.Success` from per-tick priority leaves (or call `Guard.brain.reset(this)` on interrupts). Populate perception fields in `@simulate` before `brain.run(this)` if leaves need `findAll()` results.
- **`Map<K, V>` and `Set<K>`**: keys may be `i32`, numeric enums, `string`, `PlayerID`, or entity references. Use `map.get(key) ?? fallback` for lookups, `map.set(k, v)`, `map.has(k)`, `map.delete(k)`, `map.clear()`, `map.size`, and `set.add(k)`, `set.has(k)`, `set.delete(k)`, `set.clear()`, `set.size`. On the page, they deserialize into standard JavaScript `Map` and `Set` instances.

## Deterministic random & math

- **`Math.random()`** inside simulated code (`@simulate`, `@on`, `@command`) is automatically lowered to Purr's deterministic, rollback-safe PRNG, identical across all machines and replays.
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
  - Stream endless worlds with `Chunks.size`, `Chunks.linger`, `Chunks.setViewer(player, e.player, new Int3(1, 0, 1))` (works on both `Transform` entities and physics/CharacterController entities), `@on(Chunks.Loading)` / `@on(Chunks.Unloading)`, and `MyEntity.spawn({ position, inChunk: chunk })` (or `Chunks.attach(e, chunk)`, which scopes network visibility only; destroy chunk entities explicitly inside `@on(Chunks.Unloading)` to despawn them). Note: when `Chunks` (state hiding) is active, avoid `View(() => ...)` inside `@command` (commands run on the server alone); queue state changes to `@simulate` or watch a synced counter in `@view` instead.
  - **Direct State Hiding (`Visibility`, `Audience`, `VisibilityGroup`)**: hide individual `Simulated` classes or whole entities per player (`Audience.all`, `Audience.none`, `Audience.only(this.owner)`, `Audience.from(players)`, `aud.add(p)` / `remove(p)` / `contains(p)`). Initialize fields cleanly under strict TypeScript with `Audience.none`, `VisibilityGroup.none`, `new Navigation.NavMesh()`, and `PathStatus.Invalid`. Manage shared groups with `Visibility.createGroup(aud)` / `Visibility.set(group, aud)` / `Visibility.destroyGroup(group)`, attach entity visibility with `Visibility.setGroup(this, group)`, or hide one simulated component with `Visibility.setComponent(this, SecretState, Audience.only(this.owner))` / `Visibility.resetComponent(this, SecretState)`. Note: `Audience` is a value type (after mutating a copied local `const aud = State.aud; aud.add(p);`, assign it back `State.aud = aud;`), and listen-server hosts see the full authoritative world locally while remote clients and dedicated-server clients receive wire-filtered streams (`@on(Events.Shown) @local` / `@on(Events.Hidden) @local`).
  - **Deterministic Navigation (`Navigation.NavMesh`, `PathStatus`)**: build walkable triangle meshes (`const nav = new Navigation.NavMesh()` or `Navigation.NavMesh.fromMesh(geoMesh)`, populate `vertices`/`indices`/`areas`/`costs` and call `nav.build()`), then query deterministic A* + funnel paths (`const path = nav.findPath(from, to, mask?)` -> `path.status === PathStatus.Complete`, `path.corners`), surface raycasts (`const ray = nav.raycast(from, to, mask?)` -> `ray.hit`, `ray.point`), and nearest walkable points (`const near = nav.nearest(pos, mask?)` -> `near.found`, `near.triangle`, `near.point`). Note: `findPath` snaps `to` via `nearest(to, mask)` before A*, so `PathStatus.Partial` is returned when `to` lies in an allowed area separated from `from` by an excluded barrier.

  - Define animation parameters in `params` and put each layer's states and transitions in `layers`. Pass the controller to `new PurrAnimator({ controller })`. In simulated code, use `anim.setFloat("speed", speed)` and `anim.setTrigger("jump")`. Read the base layer with `anim.getCurrentStateInfo()` or pass a layer index to `anim.getCurrentStateInfo(layer)`. Clip events can trigger `@on(MyEvent)`, and `@purrnet/three` applies sampled poses to named bones.

    ```ts
    const controller = AnimatorController.define({
      clips: "./rig.glb",
      params: { speed: "float", jump: "trigger" },
      layers: [{
        initial: "Idle",
        states: { Idle: { clip: "Idle", loop: true }, Jump: { clip: "Jump" } },
        transitions: [
          { from: "Idle", to: "Jump", when: ["jump"] },
          { from: "Jump", to: "Idle", exitTime: 1 },
        ],
      }],
    });
    ```

  - Save and restore with `sim.saveCheckpoint()` and `sim.loadCheckpoint(bytes)`. Use `sim.recording()`, `sim.replay(bytes)`, and `sim.endReplay()` for replay. Call `sim.resume()` after ending replay to continue live ticks.
  - With `Simulation` from `@purrnet/three`, enable live determinism checks and keep recent ticks with `const sim = await Simulation.load(game, { scene, canvas, desyncCheck: true, timeTravel: { keepSeconds: 3 } })`. Live checks report mismatches as errors in the console. Only replay increments `sim.travel.checked` as it compares ticks against recorded hashes.
  - Send events via `target.send(MyEvent, { ... })` (targeted to an entity) or `Match.send(GlobalEvent, { ... })` (match-wide); use distinct `MatchEvent` classes for targeted vs. global sends whenever an instance `@on(Ev)` handler exists.
  - Note: continuous numeric/vector fields (`f32`, `Vec2`, `Vec3`, `Quat`) on `Simulated` classes are render-interpolated between simulation ticks when read on the page; call `this.snap()` (or `entity.snap()`) in simulated code when teleporting so views jump immediately without sliding, and use `i32`/`boolean` flags, `@on` / `Events`, `@onChanged("field")` (`@local` / `@verified`), or `View(() => ...)` for discrete transitions.
  - **Animator 1D Blend Spaces**: in `AnimatorController.define(...)`, pass `blend1D: { parameter: "speed", children: [{ clip: "Idle", threshold: 0 }, { clip: "Run", threshold: 1 }] }` on a state instead of `clip` to blend linearly between clips by a float parameter.
  - **HMR & Vite builds**: editing simulated TypeScript hot-reloads WASM in place (preserving instance & static state and binding newly-added fields) and dispatches `window` event `"purr:reloaded"` (`detail: { typesHash, restored }`). For `vite build` with top-level `await`, set `build: { target: "esnext" }` in `vite.config.ts` or wrap startup in an `async function main()`.

## Physics (`Physics2D` / `Physics3D` & `defineEntity`)

Attach deterministic Box2D (`Physics2D`) or Box3D (`Physics3D`) bodies and colliders using `defineEntity(...)`. Pass any component of the entity (such as `body: Physics2D.Body`) as a parameter to `@simulate`, `@on`, or `@command` methods on its `Simulated` class:

```ts
import { Physics2D, Simulated, Vec2, defineEntity, simulate, type f32 } from "@purrnet/simulation";

export class Player extends Simulated {
  bodyPos = Vec2.zero;

  @simulate step(controls: Controls, body: Physics2D.Body) {
    body.velocity = new Vec2(controls.move.x * 6, body.velocity.y);
    const hit = Physics2D.raycast(body.position, body.position.add(new Vec2(0, -0.7)), { ignore: this });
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
- **Breakable 3D joints**: pass `breakForce` / `breakTorque` to `Physics3D.fixedJoint`, `hingeJoint`, `distanceJoint`, etc. and handle `@on(Physics3D.JointBroke)` on the connected simulated class.
- **Host migration & dedicated servers**: pass `hostMigration: true` to `purr({ tickRate: 60, hostMigration: true })` (and `buildDedicatedServer`) for PurrLay room handover when the host leaves (mutually exclusive with `Visibility` / `Chunks` state hiding. Use a dedicated server for matches that hide state); `@purrnet/vite` automatically sets `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` headers on `vite dev` and `vite preview` for threaded WASM. To join a dedicated server from multiple web clients, client 1 calls `Session.join(`${serverCode}/0`)` to allocate a match, reads `sim.status.room` (`"${serverCode}/${matchId}"`), and client 2 calls `Session.join(matchRoom)`.
- Raycast signatures: both `Physics2D.raycast(from, to, opts?)` and `Physics3D.raycast(from, to, opts?)` cast from start point `from` to end point `to`.
- Spawn with `PlayerEntity.spawn({ body: { position: new Vec2(0, 2) }, owner: e.player })`.
- Render with `sim.models(PlayerEntity, (e) => ...)` in `@purrnet/three`, and read via `sim.entities(PlayerEntity)` or `sim.entities(Player)`.
- See `dist/physics2d.d.ts` and `dist/physics3d.d.ts` for full body, collider, joint, raycast, and world-gravity APIs.
