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
  Events, Input, Match, MatchEvent, Simulated, Vec2, Vec3, View,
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
  attacker: PlayerID = 0;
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

- `for (const x of Foo.findAll())` works directly inside `@simulate`, `@on`, and `@command` methods (not inside unmarked helper methods). Mutating `x.field = ...` inside the loop works automatically.
- Compile-time literal constants (`const SPEED = 8;` — in the same file or imported) are folded into simulated code. Non-constant page variables and DOM/Three.js calls are refused (`PTS0003`) — move them into `View(() => ...)`, `@on(...) @local`, or `@view`.
- Use `i32` for integer counters/scores and `f32` (default `number`) for floats; `NaN`, `Infinity`, and `undefined` are not allowed in simulation state.
- On a fresh checkout, run `npm run build` (or `npm run dev`) before `tsc --noEmit` so `@purrnet/vite` generates `src/game/game.d.ts`.

## Physics

Box3D (`Physics3D`) and Box2D (`Physics2D`) are available via `defineEntity` and body/shape components — see `dist/physics3d.d.ts` and `dist/physics2d.d.ts` for full JSDoc.
