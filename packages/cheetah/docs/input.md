<!-- Written by the framework's docs tool from its shared page input.md: edit that page and write it again, not this file. -->

# Input in a simulated game

Your simulated code reads the players' input, and you write no networking for it. Each tick every player's input is
sent, and every machine runs your code with the same input, rolled back and replayed with the match.

## Whose input it is

A method that runs for an object reads the input of **the player who owns the object**, on every machine. An object
nobody owns reads **the host's**.

```ts
import { Match, simulate, Simulated, Vec3 } from "@purrnet/cheetah";
import { Controls } from "./controls.js";

export class Mover extends Simulated {
    speed = 5;

    @simulate move(controls: Controls) {             // the owner's input
        this.position = this.position.add(new Vec3(controls.move.x, 0, -controls.move.y).scale(this.speed * Match.deltaTime));
    }
}
```

In a game of one player that is the player's. In a game of several, give each player's object its owner where you
make it:

```ts
import { Events, on, Simulated, Vec3 } from "@purrnet/cheetah";
import { Mover } from "./mover.js";

export class Spawner extends Simulated {
    @on(Events.PlayerJoined) static join(e: Events.PlayerJoined) {
        Mover.spawn({ position: Vec3.zero, owner: e.player });      // their input moves it
    }
}
```

A `@view` method reads **this machine's** input, this frame's: it only shows.

**An input is a class that extends `Input`.** Its `sample` reads this tick's devices into its fields on the player's
own machine, and only its fields are sent. A `@simulate` method that takes it as a parameter gets the owner's. An
input's fields are numbers, booleans, vectors and the like: text, lists, maps and sets are refused (`PTS0001`).

```ts
import { Input, Vec2, type Devices } from "@purrnet/cheetah";

export class Controls extends Input {
    move = Vec2.zero;

    sample(devices: Devices) {
        const k = devices.keyboard;
        this.move = new Vec2((k.d.pressed ? 1 : 0) - (k.a.pressed ? 1 : 0), (k.w.pressed ? 1 : 0) - (k.s.pressed ? 1 : 0));
    }
}
```

A menu button that changes the match sends a command instead: [Commands](commands.md).

## Your own input

Input of your own (where the mouse points, a stick and a button read together) is a type the player's machine fills
from its `Devices` once a tick. The match sends it and hands it to a tick method of the objects that player owns.
Each button has `pressed` (held at any time since the last tick), `down` (going down this tick) and `up` (going up
this tick).

```ts
import { Input, Vec2, type Devices } from "@purrnet/cheetah";

export class Aim extends Input {
    at = Vec2.zero;
    kick = false;

    sample(devices: Devices) {
        const k = devices.keyboard;
        let x = devices.gamepad.leftStick.x;
        let y = devices.gamepad.leftStick.y;
        if (k.a.pressed) x = -1;
        if (k.d.pressed) x = 1;
        if (k.w.pressed) y = 1;
        if (k.s.pressed) y = -1;
        this.at = new Vec2(x, y);
        this.kick = k.space.down || devices.mouse.left.down;
    }
}
```

| You read | What it is |
|---|---|
| `devices.keyboard.w`, `space`, `leftShift`, `upArrow`, `digit1`, `f1`, `numpad0` and the rest | a key, by its place on the keyboard |
| `devices.mouse.left`, `right`, `middle`, `back`, `forward`; `position`, `delta`, `scroll` | the mouse's buttons; its place on the game's element in pixels from the bottom left, what it moved, the wheel |
| `devices.gamepad.leftStick`, `rightStick`, `leftTrigger`, `rightTrigger`, `buttonSouth` and the rest, `dpad.up`, `connected` | the first pad, by the standard mapping |
| `devices.pointer.position`, `delta`, `press`, `touch` | the mouse or the first finger, and whether it is a touch |

With the `canvas` option of `Simulation.load`, the mouse, touches and the screen's size are measured on that element,
and keys typed into the page's fields (`input`, `textarea`, `select`) stay with the page.

In `sample`, two taps of Space or two left clicks on consecutive ticks each give a `down`, even when `pressed`
stays true across both ticks. Holding the button gives one `down`, including when the keyboard auto-repeats.
Several presses before the same sample share one boolean. Use a [command](commands.md) per action if each must count.

## Where the simulation differs

- **A tick, not a frame.** A key going down is true for one tick. A key tapped between two ticks is not lost.
- **Whose input.** In your engine, input is this machine's. In simulated code it is the owner's, on every machine.
