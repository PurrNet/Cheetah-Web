<!-- Written by the framework's docs tool from its shared page visibility.md: edit that page and write it again, not this file. -->

# Hiding state from players

What a player's machine receives, a cheater can read. `Visibility` keeps an object, or one part of its data, from
being sent to the players who shouldn't have it: cards in a hand, a spy's intel, an enemy team's base. The server
leaves hidden state out before it sends anything, so it never reaches their machine.

First say who may see, with an `Audience`: everyone, nobody, one player, or a list of players. Then give it to what you
hide.

## One part of an object

```ts
import { Audience, Events, on, Simulated, Visibility, type i32 } from "@purrnet/cheetah";

export class SpyAgent extends Simulated {
    vaultCode: i32 = 7331;

    @on(Events.Spawned)
    begin() {
        Visibility.setComponent(this, SpyAgent, Audience.only(this.owner));   // only the owner receives this class's data
    }
}
```

The object itself is still seen by everyone: only that part is hidden. An `Audience` is `All`, `None`, `Only(player)`
or `From(players)`, and `Add`, `Remove` and `Contains` change and read one you made.

In TypeScript they are `Audience.all`, `Audience.none`, `Audience.only(player)` and `Audience.from(players)`, with
`add`, `remove` and `contains`. `Visibility.resetComponent(this, SpyAgent)` shows the class's data to everyone again.

## Whole objects, shared by a group

A group hides whole objects from everyone outside it. Many objects share one group, and changing who is in the group
changes it for all of them at once.

```ts
import { Audience, command, Events, on, Simulated, Visibility, VisibilityGroup, type Sender } from "@purrnet/cheetah";
import { VaultClue } from "./clue.js";

export class Vault extends Simulated {
    clues = VisibilityGroup.none;

    @on(Events.Spawned)
    begin() {
        this.clues = Visibility.createGroup(Audience.none);     // nobody sees the clues yet
        const clue = VaultClue.spawn({ code: 7331 });
        Visibility.setGroup(clue, this.clues);
    }

    @command unlock(sender: Sender) { Visibility.set(this.clues, Audience.only(sender)); }
    @command lock(_sender: Sender) { Visibility.set(this.clues, Audience.none); }
}
```

Each clue hears it when this machine starts or stops receiving it, in a method marked `@on(T) @local`:

```ts
import { Events, local, on, Simulated, type i32 } from "@purrnet/cheetah";
import { found } from "./sounds.js";

export class VaultClue extends Simulated {
    code: i32 = 0;

    @on(Events.Shown) @local appear() { found.play(); }        // this machine starts receiving it
    @on(Events.Hidden) @local vanish() { found.stop(); }       // ...and stops
}
```

A part of an object can use a group too, in place of an `Audience`. Destroying a group
(`Visibility.DestroyGroup(group)`) leaves what still uses it hidden, never shown to everyone.

`Visibility.destroyGroup(group)` in TypeScript.

## Changing who sees

Change who may see whenever the match needs, from any simulated code: a command, an event, a tick.

```ts
import { Audience, command, Events, on, Simulated, Visibility, withOwnership, type i32 } from "@purrnet/cheetah";

export class Dossier extends Simulated {
    code: i32 = 1234;

    @on(Events.Spawned)
    begin() {
        Visibility.setComponent(this, Dossier, Audience.only(this.owner));
    }

    @command @withOwnership
    share() {
        Visibility.setComponent(this, Dossier, Audience.all);   // everyone receives it from now on
    }
}
```

## Audiences of several players

An audience of some players is made from a list of them. An audience is a value: one you keep grows and shrinks with
`Add` and `Remove`, and after changing it you hand it back to the group or the part it is for, and the change reaches
the players on the next tick.

A turn-based card table: each player's hand is theirs alone, the players who sat down see the table's cards, and a
player who folds shows their hand to everyone.

```ts
import { Audience, command, Events, on, Simulated, Visibility, withOwnership, type i32 } from "@purrnet/cheetah";

export class Seat extends Simulated {
    first: i32 = 0;
    second: i32 = 0;

    @on(Events.Spawned)
    deal() {
        this.first = Math.floor(Math.random() * 52) + 1;
        this.second = Math.floor(Math.random() * 52) + 1;
        Visibility.setComponent(this, Seat, Audience.only(this.owner));   // the player in this seat alone
    }

    @command @withOwnership
    fold() {
        Visibility.setComponent(this, Seat, Audience.all);                // everyone sees the folded hand
    }
}
```

The table, which deals the turns and shows its cards to whoever sat down:

```ts
import { Audience, command, Events, on, Simulated, Visibility, VisibilityGroup, type i32, type PlayerID, type Sender } from "@purrnet/cheetah";

export class Table extends Simulated {
    seated: PlayerID[] = [];
    turn: i32 = 0;                                     // whose turn: an index into seated
    cards = VisibilityGroup.none;

    @on(Events.Spawned)
    open() { this.cards = Visibility.createGroup(Audience.none); }

    @command sitDown(sender: Sender) {
        if (this.seated.includes(sender)) return;
        this.seated.push(sender);
        Visibility.set(this.cards, Audience.from(this.seated));   // the table's cards, for everyone seated
    }

    @command endTurn(sender: Sender) {
        if (this.seated.length === 0 || this.seated[this.turn] !== sender) return;   // only the player whose turn it is
        this.turn = (this.turn + 1) % this.seated.length;
    }
}
```

A kept audience does the same a player at a time: made from the list once, a player who stands up is taken out of it
with `Remove` and one who sits down put in with `Add`, and the audience is handed back to the group after each change.
A command that changes who sees what runs on the host alone, as every command does in a match that hides state
(below), so its sender can't learn more than the audience lets them.

## Predicting without a secret

A hidden component is absent on that client. Test for it before reading it. A missing reserve price doesn't
mean the reserve is zero. Keep the public auction clock running everywhere, calculate the sale where the
reserve exists, and announce the result on a [verified event](events.md).

Keep the presence check close to the work that needs the secret. For example, if only the hacker sees a laser
grid, skipping the whole tick when the grid is missing also skips the thief's public movement and timers.
Run those independently. Let the grid decide whether to raise the alarm and expose only the intended result.
Every public change that depends on a secret can cost a correction on a machine without it.

In the network status, **repairs** counts corrections applied to a player's projection. One repair can cover
several ticks. **Ticks run again** (`againTicks` or `again_ticks`) counts prediction work repeated after
corrections or wrong guesses. Both can grow with zero **world resends** (replacement worlds) and zero
**resyncs** (recovery from a full-world hash mismatch). If one role repeats far more ticks, look for public
work behind a check for a component that role lacks.

## Comparing hashes

Time travel hashes the world held on this machine at the shown tick. In a full-world match, compare the same
match and build after both peers have verified the chosen tick. Check that both actually show that tick.

With visibility, the server keeps private rules and each guest holds a projection. The network checks that
guest against the server's projection for that player. The host and guest can have different time travel
hashes even when everyone sees every object. Turning off hiding at runtime leaves the projection code in place.
Compare confirmed public results at the same tick and check each role's access separately. For a full-world
control, build both peers without visibility references.

## Good to know

- **The host sees everything.** A player who hosts runs the match on their machine, so it has every object (as does the
  editor's Play, playing alone). Test what is hidden with a second machine, and use a [dedicated server](network.md#dedicated-servers)
  where no player should hold the whole match. In a game where one side must not see the other (a seeker and
  hiders), the host shouldn't play on that side, or the match should run on a dedicated server, where no player is
  the host.
- **No host migration.** No player holds the whole world, so a game that hides state can't hand the match to another
  player when the host leaves ([When the host leaves](network.md#when-the-host-leaves)).
- **Commands run on the server alone** in a game that hides state. What the match shows a machine (its local events,
  its `View` lambdas) is sent to it from the server, for the objects it may see: a hidden object's events never reach a
  player who can't see it.
