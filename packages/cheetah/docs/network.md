<!-- Written by the framework's docs tool from its shared page network.md: edit that page and write it again, not this file. -->

# Where a match is played

Pressing Play starts a match on this machine, with this machine as its host. `Session` opens that match to others,
joins theirs and leaves. These are plain calls, made from a menu's buttons:

```ts
import { Session } from "@purrnet/cheetah";

const code = document.querySelector<HTMLInputElement>("#code")!;
const room = document.querySelector("#room")!;

document.querySelector("#host")!.addEventListener("click", () => Session.open());          // others can join
document.querySelector("#join")!.addEventListener("click", () => Session.join(code.value)); // join the match with that code
document.querySelector("#leave")!.addEventListener("click", () => Session.leave());        // leave it
document.querySelector("#alone")!.addEventListener("click", () => Session.start());        // a match of this page's own again

function show() {
    room.textContent = Session.room;               // what others join with
    requestAnimationFrame(show);
}
requestAnimationFrame(show);
```

The room is empty until the match is open: show it every frame, not on the line after the call.

A page joins by room code. For a manual join, call `await Simulation.load(game)` before `Session.join(code)`.
A page playing solo goes from `"connecting"` to `"connected"` with `sim.status.server === true`. A guest is
`"connected"` with `server === false`. During host migration the new host can briefly be `"connecting"` again.

After `Session.leave()` or a refused join, `sim.status.state` is `"offline"` and there are no match entities.
Use `Session.onDisconnected` to show the reason. Call `Session.start()` to play solo again.

The host also decides who stays:

| C# | GDScript | TypeScript | What it does |
|---|---|---|---|
| `Session.Kick(player, message)` | `Session.kick(player, message)` | `Session.kick(player, message)` | Removes a player. They hear `Kicked` and your message |
| `Session.KickAll(message)` | `Session.kick_all(message)` | `Session.kickAll(message)` | Removes every player on another machine |
| `Session.Ban(player, message)` | `Session.ban(player, message)` | `Session.ban(player, message)` | Removes a player and keeps them out for the rest of the match |
| `Session.Unban(player)` | `Session.unban(player)` | `Session.unban(player)` | Lets a banned player join again |
| `Session.Close()` | `Session.close()` | `Session.close()` | Nobody new joins. Players already in it stay |
| `Session.End()` | `Session.end()` | `Session.end()` | Ends the match for everyone |

A machine that leaves a match, is removed from one or can't join one hears why: see
[Show why a join failed](who-joins.md#show-why-a-join-failed).

## How many can play

`purr({ maxPlayers: 8 })` in `vite.config.ts`.

Every machine in a match needs a build with the same number. The game's other settings are in
[A game's settings](settings.md).

## Rooms on PurrNet's relay

Call `Session.open()` with the default transport to open a room on PurrNet's relay.

A player anywhere can join with the room code. Nobody needs to forward a port.

Until you link your PurrNet project, rooms are on PurrNet's shared test relay, which is not for a released game.

Give the project's key as the page loads the game: `Simulation.load(game, { projectKey: "..." })`.

## Your own network, no relay

A page can't listen on a port: browsers meet through a relay.

On the internet, a host behind a router forwards the port (UDP) and gives its public address out by hand: a machine
doesn't know its own.

## The same build on both sides

A match is joined only by a build of the same scripts and scenes: after a change, build the game again. A join that is
refused says why ([When a join is refused](refused-join.md)).

## Joining late

Someone who joins in the middle gets the match as it is at once. Events that happened before they came don't run again
on their machine, so draw what lasts (an open door) from a field, not from an event.

## Returning players and level changes

Keep inventory and the current level in simulated state. A local scene change affects only that machine.

A player who comes back is a new claim on what they had. Have the host check who they are before it gives it back: a
name or a seat number the client sends could be anyone's. An authenticator does that, and makes one account one player
of the match ([Who may join a match](who-joins.md)).

## When the host leaves

The match ends for everyone, and each player hears `ServerLeft`, unless host migration is on. Then another player's
machine becomes the host and the match goes on, with everyone's state and player number kept.

`purr({ hostMigration: true })` in `vite.config.ts`. It works in relay rooms.

No player holds the whole world in a game that hides state from players, so host migration doesn't go with
[Visibility](visibility.md) or [chunks](chunks.md).

## Dedicated servers

A dedicated server runs the match with no engine and no player in it, where players reach it.

Build and start it from the project's folder:

```sh
npx purr-server build                 # dist/server/<name>-server
npx purr-server run --port 7777       # builds and starts it, and prints its room
```

`--release` builds the server that `vite build`'s pages join. Without it, `vite dev`'s pages join it. `--linux` builds a
Linux server on any system. The server prints its room, which pages join.

A Linux server can be built on any system. It runs on Ubuntu 20.04, Debian 11 and newer with nothing to install.
After copying it there from Windows, run `chmod +x` on it once.

Start it with `--port <n>`, `--anonymous` (anyone may make and join matches; a game with an
[authenticator](who-joins.md) asks that instead, and needs no `--anonymous`) and `--udp-only` (direct UDP, without a
room on the relay). `--help` lists the rest.

The first player asks the server for a match with `/0`, and the others join that match by the room it names:

```ts
import { Session } from "@purrnet/cheetah";

export function first(serverRoom: string) {
    Session.join(`${serverRoom}/0`);                // the room the server printed. /0 makes a match: Session.room then names it
}

export function others(room: string) {
    Session.join(room);                             // the others, with that name
}
```

A join without `/<match>` gets no match.
