<!-- Written by the framework's docs tool from its shared page time-scale.md: edit that page and write it again, not this file. -->

# The match clock, pausing and slow motion

Simulated code reads the **match's own clock** on `Match`: every machine sees the same tick, the same tick length,
and the same match time. Setting the match's time scale to `0` pauses the match on every machine, `1` resumes it,
and a value between `0` and `1` slows it down. Like any simulated field, the match's scale is rolled back and
replayed with the match, kept in snapshots, and checked every tick.

## Pausing, slow motion and reading the clock

A pause or slow-motion button sends a command so every machine changes the scale on the same tick. Once any simulated
code in the game writes the scale, the match tracks scaled time, scaled delta, fixed-step time and unscaled clocks; a
game that never writes the scale pays nothing for it.

```ts
import { command, Match, simulate, Simulated, type i32, type Sender } from "@purrnet/cheetah";

export class MatchClock extends Simulated {
    step = 0;
    fixedStep = 0;
    now = 0;
    fixedNow = 0;
    unscaledStep = 0;
    unscaledNow = 0;
    scale = 1;
    ticks: i32 = 0;
    rawDt = 0;
    rawT = 0;

    @command pause(_sender: Sender) { Match.timeScale = 0; }
    @command slow(_sender: Sender) { Match.timeScale = 0.5; }
    @command resume(_sender: Sender) { Match.timeScale = 1; }

    @simulate sample() {
        this.step = Match.deltaTime;
        this.fixedStep = Match.fixedDeltaTime;
        this.now = Match.time;
        this.fixedNow = Match.fixedTime;
        this.unscaledStep = Match.unscaledDeltaTime;
        this.unscaledNow = Match.unscaledTime;
        this.scale = Match.timeScale;
        this.ticks = Match.tick;
        this.rawDt = Match.dt;
        this.rawT = Match.t;
    }
}
```

## Clock members

Every engine has the same ten members on `Match`, in its own casing.

| Member | Type | Meaning |
|---|---|---|
| `Match.deltaTime` | `float` / `f32` | Tick length times `Match.timeScale` (0 while paused; whole step length in physics touch handlers and Unity's `FixedUpdate`) |
| `Match.fixedDeltaTime` | `float` / `f32` | Length of a tick (and fixed step) in seconds, whatever `Match.timeScale` is |
| `Match.time` | `float` / `f32` | Match time in seconds, scaled by `Match.timeScale` (`fixedTime` on the fixed side) |
| `Match.fixedTime` | `float` / `f32` | Match time at the last fixed step in seconds |
| `Match.unscaledDeltaTime` | `float` / `f32` | Unscaled tick length in seconds (only in a match that sets `Match.timeScale`) |
| `Match.unscaledTime` | `float` / `f32` | Unscaled match time in seconds (only in a match that sets `Match.timeScale`) |
| `Match.timeScale` | `float` / `f32` | The match's time scale (get/set; `0` pauses, `1` is full speed, `0..1` slows; `1` when never set) |
| `Match.tick` | `int` / `i32` | Current tick number, counting from `0` |
| `Match.dt` | `float` / `f32` | Raw length of a tick in seconds (unscaled) |
| `Match.t` | `float` / `f32` | Raw seconds since the match started (unscaled) |

## Rules and limits

- **Zero cost when unused**: a game whose simulated code never sets the time scale allocates no clock state and runs no
  fixed-step check. Reading the unscaled clocks in such a game is refused with an error telling you to use the regular
  `deltaTime`/`time` (`delta_time`/`time`, `DeltaTime`/`Time`), since there is nothing they would differ from.
- **Range `0` to `1`**: negative values, `NaN`, and values above `1` written as constants are refused at build time;
  runtime values below `0`, `NaN`, or above `100` keep the previous scale, and values above `1` are clamped to `1` for
  now (faster than `1` would run more than one fixed physics step per tick).
- **Physics and waits**: while paused (`0`), per-tick methods still run with a `0` scaled delta, commands and events
  still arrive (so a command can resume the match), the physics step is held, and timed waits pause until resumed.
- **Real seconds while slowed**: to time something in seconds the scale doesn't stretch (slow motion that lasts three
  seconds), add up the unscaled delta (`unscaledDeltaTime`, `unscaled_delta_time`, `UnscaledDeltaTime`) or compare the
  unscaled time.
