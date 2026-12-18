<!-- Written by the framework's docs tool from its shared page events.md: edit that page and write it again, not this file. -->

# Events

An event is something that happens in the match: a hit, a round that ends. Simulated code sends it, to one entity or
to the whole match, with the values it carries. Its handlers hear it in the match, on every machine, at the end of the
tick it was sent in.

```ts
import { Events, MatchEvent, on, Simulated, Vec3, type i32 } from "@purrnet/cheetah";

export class Hit extends MatchEvent {
    damage: i32 = 1;
    from = Vec3.zero;
}

export class Player extends Simulated {
    hp: i32 = 3;
    home = Vec3.zero;

    @on(Events.Spawned) placed() {
        this.home = this.position;
    }

    @on(Hit) hurt(hit: Hit) {                        // in the match: every machine agrees on the health
        this.hp -= hit.damage;
        if (this.hp > 0) return;
        this.hp = 3;
        this.position = this.home;
    }
}
```

Something sends it to the entity it happens to:

```ts
import { simulate, Simulated } from "@purrnet/cheetah";
import { Hit, Player } from "./player.js";

export class Spikes extends Simulated {
    reach = 1;

    @simulate prick() {
        for (const player of Player.findAll()) {
            if (player.position.distance(this.position) < this.reach)
                player.send(Hit, { damage: 1, from: this.position });       // to that player
        }
    }
}
```

- **An event** carries what a field holds: numbers, bools, enums, vectors, text, a reference to an entity.
- **Sent to an entity**, it is heard by the handlers of that entity's scripts.
- **Heard at the end of the tick**, after every per-tick method ran, on every machine alike. What a handler changes is
  the match's, rolled back and checked as any field.

Declare an event class before the classes whose `@on(...)` names it. A handler takes the event, or nothing where it
reads none of it (`@on(Events.Spawned) placed()`).

## To the whole match

An event sent to the whole match reaches every script that has a handler for it.

```ts
import { Match, MatchEvent, on, simulate, Simulated, type i32 } from "@purrnet/cheetah";

export class RoundOver extends MatchEvent {
    number: i32 = 0;
}

export class Arena extends Simulated {
    static rounds: i32 = 0;
    timeLeft = 60;

    @simulate count() {
        this.timeLeft -= Match.deltaTime;
        if (this.timeLeft > 0) return;
        this.timeLeft = 60;
        Match.send(RoundOver, { number: Arena.rounds + 1 });              // to the whole match
    }

    @on(RoundOver) static begin(round: RoundOver) {
        Arena.rounds = round.number;
    }
}
```

An event sent to the whole match is heard by `static` `@on(...)` methods, once.

## Built-in events

The match sends its own events: an entity made and destroyed, shown and hidden on this machine, a player joining and
leaving, bodies touching.

| Event | When |
|---|---|
| `Events.Started` | The match began, before any player joined. A `static` method |
| `Events.EarlySpawned` | The entity is made, before its first tick |
| `Events.Spawned` | Then, once every `EarlySpawned` of what was made with it has run |
| `Events.Destroyed` | The entity is destroyed |
| `Events.Shown`, `Events.Hidden` | This machine starts showing it (made, or there as it joined) / stops without its destruction (a rollback took it back). `@local` only |
| `Events.PlayerJoined`, `Events.PlayerLeft` | A player (`e.player`) joined or left. A `static` method |
| `Physics3D.Touched`, `Physics3D.Parted`, `Physics3D.Hit`; `Physics2D.Touched`, `Physics2D.Parted`, `Physics2D.Hit` | Bodies start touching, stop, meet fast (see [Physics](physics.md)) |

## On this machine

The same event can start an effect on this machine: a method marked `@on(T) @local` hears it as this machine predicted the tick,
and a method marked `@on(T) @local @verified` once the server confirmed it. A field that changes has handlers of its own. Both are in
[What only this machine shows](views.md), with its "Reacting when a field changes".

| Handler | Runs | For |
|---|---|---|
| In the match | On every machine, in the match | Rules: health, score, spawning |
| method marked `@on(T) @local` | On this machine, at once | Effects that should feel instant |
| method marked `@on(T) @local @verified` | On this machine, once the server confirmed it | What must never be wrong: a "you won" screen, an achievement |

The page hears the match's events through the class's `@on(T) @local` methods, which run on the page.
