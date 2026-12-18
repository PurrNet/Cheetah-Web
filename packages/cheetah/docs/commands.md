<!-- Written by the framework's docs tool from its shared page commands.md: edit that page and write it again, not this file. -->

# Commands and ownership

A button, a menu, a chat box or a test is this machine's code: it can't change the match by itself. It sends a
**command**. The command goes to the match, and every machine runs it on the same tick, with the player who sent it.

Every command says who may send it:

- **Only the owner** of the object it is called on (see [owners](spawning.md)). Use this for what a player does to
  their own things.
- **Any player**, with the sender handed to the command. Check the sender yourself before acting: a cheater can send
  any command with any values.

A command with neither is refused.

```ts
import { command, noPlayer, Simulated, withOwnership, type i32, type PlayerID, type Sender } from "@purrnet/cheetah";

export class Racer extends Simulated {
    displayName = "Player";
    taken = false;
    cheers: i32 = 0;
    lastCheer: PlayerID = noPlayer;

    // Only the player who owns this racer may rename it
    @command @withOwnership rename(newName: string) {
        if (newName.length === 0 || newName.length > 16) return;
        this.displayName = newName;
    }

    // Any player may take a racer nobody has taken
    @command claim(sender?: Sender) {
        if (this.taken) return;
        this.taken = true;
        this.giveOwnership(sender!);
    }

    // Any player may cheer, and the racer keeps who did last
    @command cheer(sender?: Sender) {
        this.cheers += 1;
        this.lastCheer = sender!;
    }
}
```

## Sending a command from this machine's code

Call the command from plain code, as a method of the object. The call doesn't run the command's code there and then:
it sends the command, and the match runs it on every machine at a tick. A field the command changes has its new value
from that tick on, not right after the call. The sender isn't passed: the match fills it in.

```ts
import type { Simulation } from "@purrnet/cheetah";
import { Racer } from "./racer.js";

export function onRenameClicked(sim: Simulation, text: string) {
    const mine = sim.entities(Racer).find((racer) => racer.isOwner);
    mine?.rename(text);
}

export function onCheerClicked(sim: Simulation) {
    for (const racer of sim.entities(Racer)) racer.cheer();
}
```

The page calls a command on an object from `sim.entities(Racer)`. Write the sender as an optional last parameter,
`sender?: Sender`, so the page calls it with the values alone. Write it `sender: Sender` where only the match calls it.

## What a command can carry

Numbers, `i32`, booleans, `string`, `Vec2`, `Vec3`, `Quat`, a player, an entity, and lists of those (not `string[]`).
A `Map` or a `Set` can't be sent.

Held input (moving, a trigger held down) isn't a command: it is [input](input.md), sent every tick.

A command may also change who sees what: a hand of cards shown to everyone when its player folds, the table's cards
for the players who sat down. [Hiding state from players](visibility.md#audiences-of-several-players) has a
turn-based card table built of commands and audiences.

## Refused

- A `@command` with neither a last `sender: Sender` nor `@withOwnership` (PTS0004).
- The page setting a simulated field, or calling `spawn`, `findAll` or `destroy` (PWB0015): send a command instead.
