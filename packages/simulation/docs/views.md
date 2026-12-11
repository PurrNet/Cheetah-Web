<!-- Written by the framework's docs tool from its shared page views.md: edit that page and write it again, not this file. -->

# What only this machine shows

Your simulated code is the match: it runs the same on every machine, rolled back and checked. What a machine shows
(an animation, a sound, a UI panel, particles) is that machine's, and you write it apart from the match. A
class that extends `Simulated` holds both: the match's fields and code, and beside them what this machine shows of it.

```ts
import { local, MatchEvent, on, Simulated, verified, view, View, type i32 } from "@purrnet/simulation";
import type { Object3D } from "three";
import { deathScreen, gameOverPanel, hitSound, playHit } from "./ui.js";

export class Damage extends MatchEvent {
    amount: i32 = 1;
}

export class Knight extends Simulated {
    hp: i32 = 10;

    @on(Damage) hurt(d: Damage) {                              // the match
        this.hp -= d.amount;
        View(() => playHit(this));                             // this machine, once the tick has run there
        if (this.hp <= 0) View({ verified: true }, () => deathScreen.open());  // ...once the server confirmed the tick
    }

    @on(Damage) @local showHurt(d: Damage) {                   // this machine, when it hears the event
        hitSound.play();
    }

    @view show(model: Object3D) {                              // this machine, every frame
        gameOverPanel.hidden = this.hp > 0;
    }
}
```

- **`View(() => ...)`**, where the cause is: each machine runs the lambda once, after the tick has run there, as it
  predicts it; with `verified: true`, once the server has confirmed the tick. What the lambda reads of the match is
  copied at the line it stands on, and it changes nothing of the match. It runs once, so what a machine that joins
  later must see goes in a `@view` method.
- **A method marked `@on(T) @local`** hears an event of the match on this machine, as this machine predicted the tick: a rollback
  may take it back, so let it start an effect, not count. A method marked `@on(T) @local @verified` hears it once the server confirmed
  the tick, never taken back.
- **A `@view` method** runs on this machine every frame, reading the match's fields as this frame has them: a health
  bar, a panel shown while something is true, a model's wobble.
- **A `@local` field** is this machine's: never sent, rolled back or checked. Only this machine's code reads and
  writes it.

## A line left in the match

In the match's code, a line that reaches the page's objects (a Three.js model, a sound, the DOM) is refused at its line.

```ts
@on(Damage) hurt(d: Damage) {
    this.hp -= d.amount;
    hitSound.play();   // refused (PTS0003): write it in View(() => hitSound.play()),
}                      // an @on(Damage) @local method or a @view
```

## What a View is handed

What the lambda reads of the match is handed to it: numbers, bools, enums, vectors, rotations and colors, and an
entity. A line inside the lambda that changes the match is an error; one that calls the match's code says to work its
value out on the line before.

## What a view doesn't do

A view shows; it doesn't move, switch off or make what the match holds.

This machine's code that moves a simulated object, turns one off or makes one is an error: move or turn a child that
only shows (a model with nothing simulated on it), or do it in the match's code.
