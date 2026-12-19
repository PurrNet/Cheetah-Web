<!-- Written by the framework's docs tool from its shared page testing.md: edit that page and write it again, not this file. -->

# Testing your game

A test plays the match as a player would: it starts the match, presses keys, lets ticks run and reads what the match
did. The match runs the same way in a test as in Play, so what a test reads is what a player gets.
The web examples use the starter's `Runner`. The other examples play [the arena shooter](shooter.md).

A web game's match runs in its page. A test plays the game the way a player does: the built page in a real browser,
with no window, real key presses, and the match read back on the page through the `Simulation` that `Simulation.load`
returned, as the page's HUD reads it. There is no separate simulator to drive from Node: the page's own loop calls
`sim.frame()`, the match ticks by the clock, and a test waits for the state it expects.

The examples use the starter's (`npm create purr`) `Runner`, one per player, moved with WASD, and
[Playwright](https://playwright.dev); any tool that drives Chrome headless works the same way.

## 1. Let the test read the match

Add a few lines to the page: the URL says what this page does, and `window.check()` gives the test plain values.

```ts
import * as THREE from "three";
import { Session } from "@purrnet/cheetah";
import { Simulation } from "@purrnet/three";
import { game } from "./game/game.js";
import { Runner } from "./runner.js";

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
const renderer = new THREE.WebGLRenderer();
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);

// Test hooks: ?desync checks every tick, ?host opens a room, ?join=CODE joins one, ?relay=ws://... meets on that relay
const params = new URLSearchParams(location.search);
const relay = params.get("relay");
export const sim = await Simulation.load(game, {
    scene,
    canvas: renderer.domElement,
    desyncCheck: params.has("desync"),
    timeTravel: { keepSeconds: 10 },   // the last ten seconds kept for time travel, from the first tick
    ...(relay ? { relay } : {}),
});
if (params.has("host")) Session.open();
// Simulation.load already handled ?join=. Use a separate parameter for a manual join.

// What a test reads: plain values, as of the last frame
Object.assign(window, {
    // Test build only. A test can inspect an agreed past tick while frames keep running.
    sim,
    check: () => ({
        status: sim.status,
        runners: sim.entities(Runner).map((r) => ({ x: r.position.x, z: r.position.z, mine: r.isOwner })),
        joined: Runner.joined,
    }),
});

renderer.setAnimationLoop(() => {
    sim.frame();
    renderer.render(scene, camera);
});
```

- `sim.entities(Runner)` gives each runner's fields, `position`, `owner` and `isOwner`, as of the last frame.
- A class's `static` fields are read through the class: `Runner.joined`.
- `sim.status` says whether this machine is in a match (`state`), which player it is (`player`, from 1), whether it is
  the host (`server`) and the room's code (`room`).
- `desyncCheck: true` runs every tick twice and reports a field that comes out differently as an error in the console.
  A test that fails on console errors (below) then fails on code that isn't the same on every machine.

## 2. Build and serve it

```bash
npm install -D playwright
npx playwright install chromium
npm run build
```

The test serves `dist/` with Vite's own preview server, which `@purrnet/vite` gives the headers the game's WebAssembly
needs. `npm run dev` works as well, and rebuilds as you save.

## 3. Drive it with real keys

`tests/play.mjs`: two machines in one room, the guest holds D, and the host sees its runner move.

```js
// node tests/play.mjs, after npm run build: two machines, a real key, the match checked on both
import { chromium } from "playwright";
import { preview } from "vite";

const server = await preview({ preview: { port: 4173, strictPort: true } });
const url = "http://localhost:4173/";
const launch = () => chromium.launch({ args: ["--mute-audio", "--enable-unsafe-swiftshader"] });
const errors = [];

async function open(browser, query) {
    const page = await browser.newPage();
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(url + query);
    await page.waitForFunction(() => typeof window.check === "function");
    return page;
}
const read = (page) => page.evaluate(() => window.check());

// One browser per machine: a tab in the background stops its frames, and with them its input
const one = await launch(), two = await launch();
try {
    const host = await open(one, "?host&desync");
    await host.waitForFunction(() => window.check().status.room !== "", null, { timeout: 30000 });
    const code = (await read(host)).status.room;
    const guest = await open(two, `?join=${code}&desync`);
    await guest.waitForFunction(() => window.check().status.state === "connected" && !window.check().status.server, null, { timeout: 30000 });
    for (const page of [host, guest]) {
        await page.waitForFunction(() => window.check().runners.length === 2 && window.check().runners.some((r) => r.mine));
    }

    // The guest holds D for half a second: its runner goes right on both machines
    const start = (await read(guest)).runners.find((r) => r.mine).x;
    await guest.keyboard.down("KeyD");
    await guest.waitForTimeout(500);
    await guest.keyboard.up("KeyD");
    await host.waitForFunction((x) => window.check().runners.some((r) => !r.mine && r.x > x + 1), start);

    if (errors.length) throw new Error(`the pages logged errors:\n${errors.join("\n")}`);
    console.log("ok: two machines, one room, the guest's move seen by the host");
} finally {
    await one.close();
    await two.close();
    await server.close();
}
```

- **Keys** are named as `KeyboardEvent.code` names them (`KeyW`, `ArrowLeft`, `Space`, `ShiftLeft`), which is how
  the game's `devices.keyboard` reads them. A key held across frames moves for as long as it's held; a press and
  release between two frames (`page.keyboard.press("Space")`) still counts as a `down` for the next tick.
- **The mouse**: `page.mouse.move(x, y)`, `page.mouse.down()`, `page.mouse.up()`, in the page's pixels. The game
  reads `devices.mouse.position` on the canvas, from its bottom left.
- **Wait for state, not for time.** Ticks run by the clock, so a slow machine runs fewer frames in a second:
  `page.waitForFunction(...)` until the value is there, with a time limit, rather than a fixed sleep and a check.
- **One page alone** is a match of one player (no `?host`): enough for most of a game's rules.

## Two machines

- **One browser per machine.** Launch the browser once per machine, as above. Two tabs of one browser are two
  machines only while both are in front: a tab in the background stops `requestAnimationFrame`, so its `sim.frame()`,
  its ticks and its input stop with it.
- **The relay.** Rooms go through PurrLay, PurrNet's relay. Without a `projectKey` in `Simulation.load`, a room uses
  PurrLay's anonymous development relay: nothing to set up, but the test needs the internet. A test with no internet
  runs a relay of its own: start `npx purr-relay` (it comes with `@purrnet/vite`, and prints its address first, like
  `ws://192.168.1.20:5280`), and give both pages that address, `?host&relay=ws://...` and `?join=CODE&relay=ws://...`
  with the hooks above. With `PURR_HIDDEN=1` it listens on this machine alone and prints `ws://127.0.0.1:5280`;
  `PORT=0` gives it any free port.
- **The guest joins with the host's code**: wait until the host's `status.room` isn't empty, then open the guest with
  it. The guest is connected when its `status.state` is `"connected"`; both machines have seen each other when each
  sees the other's entity.

### Compare a full-world snapshot

Have the game report the tick of a shared milestone from a verified event on each page. Once both
have confirmed it, pass that tick to both pages while it is still in their histories. For example,
add this helper to the Playwright script and call it on the host and guest before closing them.

```js
async function hashAt(page, tick) {
    try {
        await page.evaluate((t) => {
            const s = window.sim;
            if (t < s.travel.kept || t > s.travel.last || !s.pause() || !s.showTick(t))
                throw new Error("Cannot inspect tick " + t);
        }, tick);
        await page.waitForFunction((t) => window.sim.travel.shown === t, tick, { timeout: 5000 });
        return await page.evaluate(() => window.sim.travel.hash);
    } finally {
        await page.evaluate(() => { if (window.sim.travel.paused) window.sim.resume(); });
    }
}

async function compare(host, guest, tick) {
    const [a, b] = await Promise.all([hashAt(host, tick), hashAt(guest, tick)]);
    if (!a || a !== b) throw new Error(`Tick ${tick}: host ${a}, guest ${b}`);
}
```

For games with hidden state, check the shared fields and what each player is allowed to see instead.

## What a test may run headless

You can test the game, its input, rooms on the relay, Three.js drawing and screenshots (`page.screenshot()`).
If your browser already provides WebGL, omit the software rendering flag in the example. Pass `--mute-audio`
so a test makes no sound. A test never needs a visible window, and on a machine that builds other things it shouldn't
open one.

A way to run the match from Node without a browser isn't built, nor two players on one machine: each machine is one
player.

The calls below are on `sim`, and `Simulation.load` takes two of them as options at the start (`desyncCheck` and
`timeTravel`, above).

## Find what doesn't agree: the desync check

Two machines that disagree are corrected by the server, which a player sees as a jump. The desync check runs every
tick twice and names the field that came out otherwise. A game whose simulated code is right has none. It costs time,
so turn it on to look for something, or in a test: code that isn't the same on every machine shows up there
before it shows up between two.

```ts
sim.setDesyncCheck(true);
```

## Save and restore the match

A checkpoint is the whole match as bytes. Loading it goes back to it, on this machine.

```ts
const saved = sim.saveCheckpoint();          // null when it can't
// ... the match goes on ...
const restored = saved !== null && sim.loadCheckpoint(saved);
```

A checkpoint loads after the game's code has changed too: fields are matched by name.

After `loadCheckpoint`, read fields at the next `sim.frame()`.

## Recording, replaying and going back in time

On the machine that runs the match, the runner can record every tick, show an earlier one again, and replay a
recording while it checks that each tick comes out the same: the world after each replayed tick has the hash it had
when it was played.

Compare hashes across machines only for the same verified tick of the same full world. With visibility filtering,
the server holds private state and each player can have a different world. Compare the public fields that should
agree and check separately that private data stays hidden. A zero live hash is insufficient evidence of agreement.
Pause and select a tick kept by both machines before reading the hash.

A test does it through `sim`:

```ts
sim.setTimeTravel(10);                       // keep the last ten seconds (or `timeTravel` in Simulation.load)
// ... play something ...
sim.pause();
const recording = sim.recording()!;          // the match from its start, null with nothing recorded
sim.showTick(sim.travel.last);
const played = sim.travel.hash;              // the world after the last tick

sim.replay(recording);
sim.showTick(sim.travel.last);               // every tick up to it is made again and checked
sim.frame();
const travel = sim.travel;
// travel.differs: the first tick that came out otherwise, 0 for none
// travel.unreadable: the first tick this build couldn't replay, 0 for none
// travel.hash === played

sim.endReplay();                             // back to the match, paused where it was
sim.resume();
```

| Call | What it does |
|---|---|
| `sim.setTimeTravel(seconds)` | how many seconds of the latest ticks are kept, 0 for none |
| `sim.pause()`, `sim.resume()` | stops the match at its latest tick, and lets it go on. While a recording shows: stops and plays it |
| `sim.step()` | one tick on |
| `sim.showTick(tick)` | shows the world after `tick` ticks |
| `sim.continueFromHere()` | the match goes on from the tick shown, and the ticks after it are gone |
| `sim.recording()` | the match's recording (`.purrrec`) as bytes, `null` with nothing recorded |
| `sim.replay(bytes)` | shows a recording from its first tick, paused; the match waits |
| `sim.endReplay()` | back to the match, paused where it was |

Each that returns a `boolean` returns `false` when it can't be done. `sim.travel` says where it is: `state` (`"off"`,
`"none"`, `"live"`, `"paused"` or `"replay"`), `first`, `kept`, `last`, `shown`, `hash` (the selected snapshot), and while replaying `checked`, `differs` (with `expected` and `got`), `unreadable`
and `otherBuild`. `why` says why the match can't pause, and `refused` why the last recording wasn't taken.

With players of other machines in the match, pausing stops only what this machine shows: the match goes on behind it,
and resuming shows its latest tick.

While it does, `background` is true.
