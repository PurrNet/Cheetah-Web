<!-- Written by the framework's docs tool from its shared page commands.md: edit that page and write it again, not this file. -->

# Commands and ownership

A button, a menu, a chat box or a test is this machine's code: it can't change the match by itself. It sends a
**command**. The server chooses the tick and supplies the player who sent it. In a full-world match the clients
run the same command on that tick. With [visibility](visibility.md), only the server runs it. Each client receives
the results it may see.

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

Call the command from plain code as a method of the object. Leave out the sender. The call queues a request.
Read the result when the match applies it. Even a successful send can reach a handler whose game rules refuse it.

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

Numbers, `i32`, numeric enums (including `const enum`), booleans, `string`, `Vec2`, `Vec3`, `Quat`, a player, an entity, and lists of those (not `string[]`).
You can send a struct of those values or a list of structs. A struct inside a list can't contain text or another list.
Use the enum type throughout. For example, pass `CellKind.Mirror` to a parameter of type `CellKind` and store it
in a `CellKind` field or a `CellKind[]`. An `i32` and an enum are distinct even when their numbers match.
A `Map` or a `Set` can't be sent.

Held input (moving, a trigger held down) isn't a command: it is [input](input.md), sent every tick.

## Acting on a predicted turn

A client can show tick 90, when the stone stops, while the server is still on tick 87. A launch sent now can
run on tick 88 and fail the server's “still moving” check. The request carries no instruction to wait for tick 90.
It can also run later if delivery takes time or an earlier ordered command is missing.

For a one-shot action, enable the button on a [verified event](events.md) announcing the turn. Still check the
sender, turn and phase in the handler. Two players can act on the same confirmed state.

For example, give a shared machine each job's round, ticket and step. Send all three with a request. Reject a
stale ticket or step, report a busy arm separately, and advance the step on success. A second request for the
same step then can't operate the arm twice. Retry a busy request only while that same step is current, with a
deadline. A fixed delay alone can't tell you whether the first request succeeded.

To diagnose a refusal, record the requested step and the client's predicted and verified ticks at send time.
Compare them with the server's execution tick, sender, current step and reason for refusal. A rejection count
alone can't distinguish a busy arm from a step another player already took.

A command may also change who sees what: a hand of cards shown to everyone when its player folds, the table's cards
for the players who sat down. [Hiding state from players](visibility.md#audiences-of-several-players) has a
turn-based card table built of commands and audiences.

## Refused

- A `@command` with neither a last `sender: Sender` nor `@withOwnership` (PTS0004).
- The page setting a simulated field, or calling `spawn`, `findAll` or `destroy` (PWB0015): send a command instead.
