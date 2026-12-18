<!-- Written by the framework's docs tool from its shared page scripts.md: edit that page and write it again, not this file. -->

# Simulated scripts

A script is part of the match when it is a class that extends `Simulated`. Every machine runs the match's code the same way, on
the same ticks, with the same values: it is predicted, rolled back and checked every tick. Every other script (a HUD,
a camera, a sound) stays a plain script and runs on this machine alone.

```ts
import { Events, local, Match, on, simulate, Simulated, Vec3, view, type i32 } from "@purrnet/cheetah";
import type { Object3D } from "three";

export class Enemy extends Simulated {
    hp: i32 = 3;                                         // the match's: the same on every machine
    speed = 2;
    leader: Enemy | null = null;                         // another simulated object
    static rage = 1;                                     // the match's, one for the whole match
    @local flash = 0;                                    // this machine's

    @on(Events.Spawned) ready() {                        // once it, and what was made with it, is made
        if (this.leader !== null) this.speed = this.leader.speed;
    }

    @simulate move() {                                   // every tick, on every machine
        const step = this.speed * Enemy.rage * Match.deltaTime;
        this.position = this.position.add(this.rotation.rotate(Vec3.forward).scale(step));
    }

    @view show(model: Object3D) {                        // the page's, every frame, this machine
        this.flash = Math.max(0, this.flash - 0.016);
        model.visible = this.hp > 0;
    }
}
```

## Which class to extend

Extend `Simulated`. Each class is an entity of the match, made by the match (`Enemy.spawn({ ... })`, see
[Spawning](spawning.md)): `new Enemy()` is refused. A body or a collider is a part you give it (see
[Physics](physics.md)).

## The match's and this machine's

- **The match's fields** are sent, rolled back and checked every tick, and are the same on every machine. Only the
  match's code changes them.
- **Statics** of a class that extends `Simulated` are the match's too: one value for the whole match, which starts again at its
  first value when a match starts.
- **A `@local` field** is this machine's: never sent, rolled back or checked. This machine's code reads and writes it.
- **This machine's code reads the match.** A plain script, the page or a `@view` method reads a simulated object's
  fields as this frame shows them, and changes nothing of the match: to change it, send a [command](commands.md). A
  floating-point field is read blended between the last tick and this one, as a moving object is shown gliding, so a
  timer going from 0.1 back to 60 reads the values between for a frame. What must show exactly goes in an integer
  field (whole seconds left), which isn't blended.

## Every tick

A `@simulate` method runs every tick, on every machine, for every object of its class. Name it as you like. Within a
class, methods run in the order they're written; say otherwise where it matters:

```ts
import { after, before, Match, simulate, Simulated, Stages } from "@purrnet/cheetah";
import { Enemy } from "./enemy.js";

export class Wolf extends Simulated {
    hunger = 0;

    @simulate move() { this.hunger += Match.deltaTime; }
    @simulate @after(() => Wolf.prototype.move) bite() { }   // after another method of this class
    @simulate @after(Enemy) chase() { }                      // after Enemy's methods
    @simulate @before(Stages.Tick) prep() { }                // before every other tick method
    @simulate @after(Stages.Tick) clamp() { }                // after every other tick method
    @simulate @after(Stages.Physics) land() { }              // after the physics step
}
```

A tick that changes a body or queries physics runs before the physics step. A tick that sets its animator runs
before the animator step. One that only reads its animator runs after it. Ordering ticks against each other
keeps those defaults unless the order puts a tick on the other side of a step.

`@after(Stages.Tick)` runs after every ordinary tick, including `land`. If the method needs to run before a step,
it skips ticks that run after that step.

The match's clock (its tick, the tick's length, pausing) is on `Match`: see
[The match clock, pausing and slow motion](time-scale.md).

## When it is made, and destroyed

Two events start an object. The first comes as it is made; the second once everything made with it (the scene's
objects, a prefab's parts) has had its first, so another object it names is ready. Then the object ticks until it is
destroyed.

| Moment | Mark |
|---|---|
| As it is made | `@on(Events.EarlySpawned)` |
| Everything made with it is ready | `@on(Events.Spawned)` |
| Destroyed | `@on(Events.Destroyed)` |

The match itself starting, before any player joins, is `@on(Events.Started)` on a static method:
`@on(Events.Started) static start() { ... }`.

## Methods with no mark

A method with no mark is a helper: the match's code calls it, and it runs in the match where it's called. It can call
another object's methods through a reference (see [Spawning](spawning.md)).

## The types a field may have

- `number` (a 32-bit float), `i32` for whole numbers, `boolean`, `string` (see [Text](text.md)) and `const enum`s.
- `Vec2`, `Vec3` and `Quat`, which never change in place: each method gives a new one.
- `PlayerID`, and another simulated object (`Enemy | null`).
- `T[]`, `Map<K, V>` and `Set<T>` of those (see [Collections](collections.md)).

A literal whole number beside an `i32` is an `i32`; `/` of two `i32`s gives a float, and a float goes into an `i32`
through `Math.floor`, `Math.ceil`, `Math.round` or `Math.trunc`.

Math is the match's own, bit for bit the same on every machine. Random numbers are the match's too: see
[Random numbers](random.md).

A simulated class can extend another (see [Inheritance](inheritance.md)), and the match's code can wait, in the
match's time, which stops while the match is paused (see [Coroutines](coroutines.md)).

## Code over many objects

A static `@simulate` method that takes several simulated classes runs once for each object that has them all. Use it in
place of looking up another script of the same object.

```ts
import { before, defineEntity, Match, simulate, Simulated, Stages } from "@purrnet/cheetah";

export class Stunnable extends Simulated {
    secondsLeft = 0;
}

export class Guard extends Simulated {
    speed = 3;

    @simulate @before(Stages.Physics)
    static recover(guard: Guard, stunnable: Stunnable) {     // each entity with both
        stunnable.secondsLeft = Math.max(0, stunnable.secondsLeft - Match.deltaTime);
    }
}

export const StunnedGuard = defineEntity({ guard: Guard, stunnable: Stunnable });
```

`defineEntity` makes an entity of several classes: `StunnedGuard.spawn()` makes one with a `Guard` and a `Stunnable`.

## Data with no object

A line the match can't run is refused before Play, at its line, with what to write instead.
