import type { Chunk } from "./chunks.js";
import type { FieldAt } from "./values.js";
/** Compile a synchronous static method, callable without starting a simulation. */
export declare function native(_method: Function, context: ClassMethodDecoratorContext): void;
import { Quat, Vec2, Vec3, type f32, type i32 } from "./math.js";
import type { Component, Command, Entity, Game, Singleton } from "./types.js";
declare const playerBrand: unique symbol;
/** A player's number in the match, from 1. `noPlayer` (0) means none. */
export type PlayerID = number & {
    readonly [playerBrand]: true;
};
/** No player. The owner of an entity that belongs to the server. */
export declare const noPlayer: PlayerID;
/**
 * The player who sent a command, as its last parameter: `sender: Sender`, or `sender?: Sender` when the page calls it.
 * A command needs either this or `@withOwnership`.
 */
export type Sender = PlayerID;
/** The match's clock, waits and match-wide events. Only in simulated code. */
export declare const Match: {
    /** Sends `event` to the whole match, heard by static `@on(...)` methods. */
    send<E extends MatchEvent>(event: abstract new () => E, values?: EventValues<E>): void;
    /** Length of this tick in seconds, scaled by `Match.timeScale`. In physics touch handlers, length of the fixed step. */
    readonly deltaTime: f32;
    /** Length of a tick in seconds, ignoring `Match.timeScale`. */
    readonly fixedDeltaTime: f32;
    /** Seconds since the match started, scaled by `Match.timeScale`. */
    readonly time: f32;
    /** Match time at the last fixed step, in seconds. */
    readonly fixedTime: f32;
    /** Unscaled length of this tick in seconds. */
    readonly unscaledDeltaTime: f32;
    /** Unscaled seconds since the match started. */
    readonly unscaledTime: f32;
    /** Speed of the match. 0 pauses, 1 is normal speed, and values between slow it down. */
    timeScale: f32;
    /** The current tick, counting from 0. */
    readonly tick: i32;
    /** Length of a tick in seconds. */
    readonly dt: f32;
    /** Seconds since the match started. */
    readonly t: f32;
    /** Waits `seconds` of match time, rounded to whole ticks. Use it in `async` simulated methods. */
    wait(seconds: f32): Promise<void>;
    /** Waits one tick. Use it in `async` simulated methods. */
    nextTick(): Promise<void>;
    /** Ends the match for everyone, once this tick is over. Its result is what the `@matchResult` static holds then. */
    finish(): void;
};
/** Built-in events to hear with `@on(Events.X)`. */
export declare namespace Events {
    /** The match started, before any player joined. Needs a static method: `@on(Events.Started) static start()`. */
    class Started {
        private readonly started;
    }
    /** The entity spawned. Others spawned with it may not be ready yet. */
    class EarlySpawned {
        private readonly early;
    }
    /** The entity spawned, after `EarlySpawned` ran on everything spawned with it. */
    class Spawned {
        private readonly spawned;
    }
    /** The entity is being destroyed. */
    class Destroyed {
        private readonly destroyed;
    }
    /** A player joined the match. */
    class PlayerJoined {
        readonly player: PlayerID;
        /** Whether they were in this match before. False for somebody new, even one given the number of a player who left. */
        readonly rejoined: boolean;
    }
    /** A player left the match. */
    class PlayerLeft {
        readonly player: PlayerID;
    }
    /**
     * This machine started showing the entity, because it spawned, this machine joined late or a rollback brought it back.
     * Use it with `@local`: `@on(Events.Shown) @local shown()`.
     */
    class Shown {
        private readonly shown;
    }
    /**
     * This machine stopped showing the entity, which wasn't destroyed: a rollback took it back, say. One that is destroyed has
     * `Events.Destroyed` instead, so free in both what `Events.Shown` made. Use it with `@local`.
     */
    class Hidden {
        private readonly hidden;
    }
}
/** A button or key, as of this tick. */
export interface Button {
    /** Held at any point since the last tick, so quick taps aren't missed. */
    readonly pressed: boolean;
    /** Pressed this tick. */
    readonly down: boolean;
    /** Released this tick. */
    readonly up: boolean;
}
export interface Keyboard {
    readonly a: Button;
    readonly b: Button;
    readonly c: Button;
    readonly d: Button;
    readonly e: Button;
    readonly f: Button;
    readonly g: Button;
    readonly h: Button;
    readonly i: Button;
    readonly j: Button;
    readonly k: Button;
    readonly l: Button;
    readonly m: Button;
    readonly n: Button;
    readonly o: Button;
    readonly p: Button;
    readonly q: Button;
    readonly r: Button;
    readonly s: Button;
    readonly t: Button;
    readonly u: Button;
    readonly v: Button;
    readonly w: Button;
    readonly x: Button;
    readonly y: Button;
    readonly z: Button;
    readonly digit0: Button;
    readonly digit1: Button;
    readonly digit2: Button;
    readonly digit3: Button;
    readonly digit4: Button;
    readonly digit5: Button;
    readonly digit6: Button;
    readonly digit7: Button;
    readonly digit8: Button;
    readonly digit9: Button;
    readonly space: Button;
    readonly enter: Button;
    readonly escape: Button;
    readonly tab: Button;
    readonly backspace: Button;
    readonly insert: Button;
    readonly delete: Button;
    readonly home: Button;
    readonly end: Button;
    readonly pageUp: Button;
    readonly pageDown: Button;
    readonly upArrow: Button;
    readonly downArrow: Button;
    readonly leftArrow: Button;
    readonly rightArrow: Button;
    readonly leftShift: Button;
    readonly rightShift: Button;
    readonly leftCtrl: Button;
    readonly rightCtrl: Button;
    readonly leftAlt: Button;
    readonly rightAlt: Button;
    readonly capsLock: Button;
    readonly f1: Button;
    readonly f2: Button;
    readonly f3: Button;
    readonly f4: Button;
    readonly f5: Button;
    readonly f6: Button;
    readonly f7: Button;
    readonly f8: Button;
    readonly f9: Button;
    readonly f10: Button;
    readonly f11: Button;
    readonly f12: Button;
    readonly minus: Button;
    readonly equals: Button;
    readonly leftBracket: Button;
    readonly rightBracket: Button;
    readonly backslash: Button;
    readonly semicolon: Button;
    readonly quote: Button;
    readonly comma: Button;
    readonly period: Button;
    readonly slash: Button;
    readonly backquote: Button;
    readonly numpad0: Button;
    readonly numpad1: Button;
    readonly numpad2: Button;
    readonly numpad3: Button;
    readonly numpad4: Button;
    readonly numpad5: Button;
    readonly numpad6: Button;
    readonly numpad7: Button;
    readonly numpad8: Button;
    readonly numpad9: Button;
    readonly numpadEnter: Button;
    readonly numpadPlus: Button;
    readonly numpadMinus: Button;
    readonly numpadMultiply: Button;
    readonly numpadDivide: Button;
    readonly numpadPeriod: Button;
}
export interface Mouse {
    /** Position on the game's element in pixels, from the bottom left (`y` goes up). */
    readonly position: import("./math.js").Vec2;
    readonly delta: import("./math.js").Vec2;
    readonly scroll: import("./math.js").Vec2;
    readonly left: Button;
    readonly right: Button;
    readonly middle: Button;
    readonly back: Button;
    readonly forward: Button;
}
export interface Gamepad {
    readonly connected: boolean;
    readonly leftStick: import("./math.js").Vec2;
    readonly rightStick: import("./math.js").Vec2;
    readonly leftTrigger: f32;
    readonly rightTrigger: f32;
    readonly buttonSouth: Button;
    readonly buttonEast: Button;
    readonly buttonWest: Button;
    readonly buttonNorth: Button;
    readonly leftShoulder: Button;
    readonly rightShoulder: Button;
    readonly leftStickButton: Button;
    readonly rightStickButton: Button;
    readonly start: Button;
    readonly select: Button;
    readonly dpad: {
        readonly up: Button;
        readonly down: Button;
        readonly left: Button;
        readonly right: Button;
    };
}
export interface Pointer {
    readonly position: import("./math.js").Vec2;
    readonly delta: import("./math.js").Vec2;
    readonly press: Button;
    /** True when the pointer is a touch. */
    readonly touch: boolean;
}
/** A ray in the world: where it starts and the way it goes (a unit vector). */
export interface Ray {
    readonly origin: import("./math.js").Vec3;
    readonly direction: import("./math.js").Vec3;
    /**
     * Where the ray meets the level plane `y = height`, or `null` where it never does: it points away from the plane,
     * runs level with it, or the page hasn't said which camera it draws with yet (as Unity's `Plane.Raycast` gives
     * false). Check it before using it: `const p = ray.pointAtHeight(0); if (p) this.aim = p;`.
     */
    pointAtHeight(height: f32): import("./math.js").Vec3 | null;
}
/**
 * The camera the page draws the game with, as the player's own machine has it each tick (with `@purrnet/three`, the
 * camera the scene was last drawn with). What `sample` works out with it is sent as the player's input, so every
 * machine uses the owner's answer.
 */
export interface Camera {
    /**
     * Where the camera is in the world, as a Three.js camera's world position. This and the members below read the
     * camera every input carries (`PlayerCamera`), as this frame's: rounded to a tenth of a millimetre and 1/16777216
     * of a turn, so the input's fields set from them are what any machine's `PlayerCamera.of` agrees with.
     */
    readonly position: import("./math.js").Vec3;
    /** The way it's turned in the world: it looks along its own -z, as a Three.js camera's world quaternion. */
    readonly quaternion: import("./math.js").Quat;
    /** The vertical field of view in degrees, as a Three.js PerspectiveCamera's `fov`; 0 for an orthographic one. */
    readonly fov: f32;
    /** Width over height. */
    readonly aspect: f32;
    readonly near: f32;
    readonly far: f32;
    /**
     * The way it looks in the world, a unit vector: its own -z, as Three.js's `camera.getWorldDirection(target)`, given
     * rather than written into a target since a `Vec3` is a value.
     */
    getWorldDirection(): import("./math.js").Vec3;
    /** The ray from the camera through the pointer (the mouse, or the finger on a touchscreen). */
    pointerRay(): Ray;
    /**
     * The place in the world at `screenPoint` (pixels from the bottom left, as `mouse.position`), `depth` along the
     * camera's view from the camera.
     */
    screenToWorld(screenPoint: import("./math.js").Vec2, depth: f32): import("./math.js").Vec3;
}
/** The game's screen on the player's machine: the canvas, or the page's window. */
export interface Screen {
    /** In pixels, as `mouse.position` counts them. */
    readonly width: f32;
    readonly height: f32;
}
/** The player's devices, read in an input's `sample`. */
export interface Devices {
    readonly keyboard: Keyboard;
    readonly mouse: Mouse;
    readonly gamepad: Gamepad;
    readonly pointer: Pointer;
    /** The camera the page draws with, on this player's machine. */
    readonly camera: Camera;
    readonly screen: Screen;
}
/**
 * Where something that's tracked is and how it's turned: a headset, a hand, a controller. In an input it takes about a
 * third of what a `Vec3` and a `Quat` do to send, and while a player's input is late the others see it go on moving for
 * a moment and then stay, instead of stopping dead or going back to its default. Its place is rounded to a tenth of a
 * millimetre (`@precision` for coarser) and its turn to about a hundredth of a degree.
 */
export interface TrackedTransform {
    position: Vec3;
    rotation: Quat;
}
/**
 * A player's camera, as their input says: every input carries the camera its player's page draws with, rounded to a
 * tenth of a millimetre and 1/16777216 of a turn, so any machine knows what each player sees. Read it with
 * `PlayerCamera.of(player)` in a `@simulate`, `@on` or `@command` method's own body (not a method it calls); a remote
 * player's is as late as their input.
 */
export declare class PlayerCamera {
    /** Where the camera is in the world. */
    readonly position: Vec3;
    /** The way it's turned in the world: it looks along its own -z, as a Three.js camera. */
    readonly quaternion: Quat;
    /** The vertical field of view in degrees, as a Three.js PerspectiveCamera's `fov`; 0 for an orthographic one. */
    readonly fov: f32;
    /** Width over height. */
    readonly aspect: f32;
    readonly near: f32;
    readonly far: f32;
    readonly orthographic: boolean;
    /** Half the height an orthographic camera sees, `(top - bottom) / 2 / zoom`; 0 for a perspective one. */
    readonly size: f32;
    private constructor();
    /** `player`'s camera, from their input in the match: zeros before their page has drawn. */
    static of(_player: PlayerID): PlayerCamera;
}
/**
 * A player's input. Its `sample(devices: Devices)` fills its fields from the player's devices each tick, on their
 * machine, starting from what the page last set with `sim.setInput(controls)`. Leave `sample` out if the page sets every
 * field. A method like `@simulate run(controls: Controls)` gets the input of the entity's owner.
 */
export declare abstract class Input {
    /** Never set. Tells an input from other objects for TypeScript. */
    readonly __input?: never;
}
/** Runs every tick on every machine, for each matching entity. A static method without component parameters runs once. */
export declare function simulate(_method: Function, _context: ClassMethodDecoratorContext): void;
/** Runs when the match hears `event`. Static methods can pick entities with component parameters. */
export declare function on<E>(_event: abstract new (...args: never[]) => E): <First extends E | Simulated | PhysicsComponent>(method: (this: never, first: First, ...components: never[]) => void, context: ClassMethodDecoratorContext) => void;
/**
 * Runs when `field` changes. Takes `()`, `(newValue)` or `(oldValue, newValue)`.
 * Add `@local` to run on this machine only, and `@verified` to wait for the server.
 */
export declare function onChanged(_field: string): (method: Function, context: ClassMethodDecoratorContext) => void;
/**
 * An action the page calls on an entity, like `runner.goTo(at)`. It's sent to the server and runs in the match on every
 * machine. Needs `sender: Sender`, `sender?: Sender` or `@withOwnership`.
 */
export declare function command(_method: Function, _context: ClassMethodDecoratorContext): void;
/** Include this command in development builds and list it in the console. */
export declare function dev(_method: Function, _context: ClassMethodDecoratorContext): void;
/** With `@command`: only the entity's owner may send it. */
export declare function withOwnership(_method: Function, _context: ClassMethodDecoratorContext): void;
/**
 * With `@command`: keeps it on the server. No other player gets what it was called with, even one who sees its entity.
 * They get its results, of what they can see. In a game that hides nothing it changes nothing.
 */
export declare function secret(_method: Function, _context: ClassMethodDecoratorContext): void;
/** Runs every frame on this machine. Instance methods get the entity's model. Static methods get matching components. */
export declare function view(_method: Function, _context: ClassMethodDecoratorContext): void;
/**
 * Only on this machine. A `@local` field is never sent, rolled back or hashed. With `@on(...)`, the method runs on this
 * machine when it hears the event: `@on(Hit) @local flash(hit: Hit)`.
 */
export declare function local(_member: undefined | Function, _context: ClassFieldDecoratorContext | ClassMethodDecoratorContext): void;
/**
 * On an input's field: while another player's input is late and guessed, the guess keeps this field as it was last,
 * however long it goes on. For where something is or which one (an aim, a weapon chosen): `@absolute at = Vec3.zero`.
 */
export declare function absolute(_member: undefined, _context: ClassFieldDecoratorContext): void;
/**
 * On an input's field: while another player's input is late and guessed, the guess has this field at its default from
 * the first tick, so a jump isn't held down for others: `@dontExtrapolate jump = false`.
 */
export declare function dontExtrapolate(_member: undefined, _context: ClassFieldDecoratorContext): void;
/**
 * On an input's field: each `sim.setInput` adds to it, and the next tick takes the whole sum. For what happened rather
 * than how something is: how far the mouse moved, `@accumulate look = Vec2.zero`, or a tap, `@accumulate jump = false`,
 * which is true if any was. After `setInput` the field is zero (or false) in your object, so add to it in your event
 * handlers and never reset it. A tick whose input is late has zero, and a later one has what it missed, so each is in
 * one tick.
 */
export declare function accumulate(_member: undefined, _context: ClassFieldDecoratorContext): void;
/**
 * On an input's `TrackedTransform`: how finely its place is sent, in metres from 0.0001 (what it has without this) to
 * 0.1. Coarser takes less to send, and its turn is rounded more too: `@precision(0.001) leftHand: TrackedTransform = ...`.
 */
export declare function precision(_metres: number): (member: undefined, context: ClassFieldDecoratorContext) => void;
/** Smooths prediction corrections on a number, Vec2 or Vec3 in views. Simulated code still reads the exact value. */
export declare function position(_member: undefined, _context: ClassFieldDecoratorContext): void;
/** Smooths corrections on a Quat or an angle in radians in views, turning the short way. */
export declare function rotation(_member: undefined, _context: ClassFieldDecoratorContext): void;
/**
 * What the match came to, on one static of a type of your own: who won, the scores, the places.
 * `@matchResult static result: RaceResult = { winner: noPlayer, placements: [] }`
 *
 * Set or change it on any tick. What it holds when the match finishes is the result, and a replay of the match gives
 * the same one.
 */
export declare function matchResult(_member: undefined, _context: ClassFieldDecoratorContext): void;
/**
 * With `@on(...) @local`: waits until the server confirms the event, so it never runs for a wrong prediction.
 * `@on(Died) @local @verified showDeath(d: Died)`
 */
export declare function verified(_method: Function, _context: ClassMethodDecoratorContext): void;
/**
 * Long work off the page's thread, as building a terrain's heights: a `static async` method that returns what it made.
 * Its body is simulated code that has only what it is passed. Calling it starts it in the running game, and a `@view`
 * or the page's own code awaits it: `const heights = await Terrain.buildHeights(seed, 32)`. Never part of the match.
 * `@worker({ priority: "background" })` is the priority of every call of it that doesn't say its own.
 */
export declare function worker(method: Function, context: ClassMethodDecoratorContext): void;
export declare function worker(options: WorkerStartOptions): (method: Function, context: ClassMethodDecoratorContext) => void;
/**
 * Which work gets a free thread first: `"urgent"` before `"normal"` before `"background"`. Work that already runs is
 * never interrupted for it.
 */
export type WorkerPriority = "normal" | "urgent" | "background";
/** What `@worker({ ... })` and `Workers.start(worker, { ... }, ...)` take. */
export interface WorkerStartOptions {
    /** Without it: the worker's own (`@worker({ priority })`), which is `"normal"` where it says none. */
    readonly priority?: WorkerPriority;
}
/**
 * A worker's work that was started with `Workers.start`: awaited like a Promise (`const heights = await task`), and
 * stopped with `cancel()`.
 */
export interface WorkerTask<R> extends PromiseLike<R> {
    then<A = R, B = never>(done?: ((value: R) => A | PromiseLike<A>) | null, failed?: ((error: unknown) => B | PromiseLike<B>) | null): Promise<A | B>;
    catch<B = never>(failed?: ((error: unknown) => B | PromiseLike<B>) | null): Promise<R | B>;
    finally(after?: (() => void) | null): Promise<R>;
    /**
     * Stops the work: one that waits for a thread never starts, and one that runs stops soon. What awaits the task
     * never goes on (it isn't rejected), and a `@view async` that awaits it is called again. Does nothing once the
     * work is done or cancelled.
     */
    cancel(): void;
    /** Changes the priority of work that still waits for a thread. Does nothing once it runs, is done or is cancelled. */
    setPriority(priority: WorkerPriority): void;
}
/** Starts a class's `@worker` where a plain call isn't enough: with this call's own priority, and a task to cancel. */
export declare namespace Workers {
    /**
     * Starts `worker` with `values` and returns its task: `Workers.start(Terrain.buildHeights, { priority: "urgent" },
     * seed, 32)`. `{}` keeps the worker's own priority. The task is awaited like the plain call, and `task.cancel()`
     * stops it.
     */
    function start<A extends readonly unknown[], R>(worker: (...values: A) => Promise<R>, options: WorkerStartOptions, ...values: A): WorkerTask<R>;
}
export type WorkerHost = Pick<SimulatedHost, "startWork" | "workPriority" | "endWork">;
/** @internal One object's wait in a `@view async` method (ViewWaits). */
export interface ViewWait {
    pending: boolean;
    /** Counts the view's calls for this object, so a task an older call awaited can't end a newer call's wait. */
    serial: number;
    /** What ran when this call began, put back when it returns. */
    before: ViewWait | null;
    readonly forget: () => void;
    readonly done: () => void;
    readonly failed: (error: unknown) => void;
}
declare const stageBrand: unique symbol;
/** A part of the tick to use with `@before` and `@after`, like `Stages.Tick`. */
export interface Stage {
    readonly [stageBrand]: true;
}
/** Parts of the tick to use with `@before` and `@after`. */
export declare namespace Stages {
    /** All @simulate methods. `@before(Stages.Tick)` runs before them and `@after(Stages.Tick)` after. */
    const Tick: Stage;
    /** The physics step. `@before(Stages.Physics)` runs before it and `@after(Stages.Physics)` after. */
    const Physics: Stage;
    /** The animators' step, before the physics. `@after(Stages.Animation)` runs once this tick's animation has played. */
    const Animation: Stage;
}
/**
 * A method (`Wolf.prototype.move`), a simulated class (`Sheep`), a stage (`Stages.Tick`), or an arrow that returns one
 * (`() => Ball.prototype.first`). Use an arrow for the same class or one declared later in the file.
 */
export type OrderTarget = Function | Stage | (() => Function | Stage);
/**
 * Runs this method after others in the tick. Give it a method (`Wolf.prototype.move`), a class for all its @simulate
 * methods (`Sheep`), or `Stages.Tick` for every other one. An `@on(X)` method can only be ordered against others for X.
 * Without it, methods run in the order they're written.
 */
export declare function after(..._what: readonly OrderTarget[]): (method: Function, context: ClassMethodDecoratorContext) => void;
/** Runs this method before others in the tick. Takes the same targets as `@after`. */
export declare function before(..._what: readonly OrderTarget[]): (method: Function, context: ClassMethodDecoratorContext) => void;
/** Options for `View(() => ...)`. */
export interface ViewOptions {
    /** Wait until the server confirms the tick. */
    readonly verified?: boolean;
}
/**
 * Runs page code from simulated code: `View(() => sound.play())`. It runs on each machine after the tick, as predicted.
 * `View({ verified: true }, () => ...)` waits until the server confirms the tick. Values it reads, like `this.hp`, are
 * copied at that line.
 */
export declare function View(show: () => void): void;
export declare function View(options: ViewOptions, show: () => void): void;
/**
 * A View with a name: page code simulated code calls. `@viewCall playHit(amount: i32) { hitSound.play(); }`, called as
 * `this.playHit(3)`, `rival.playHit(1)` or, a static one, `Hud.flash(2)`, runs on each machine after the tick, on that
 * entity's object, with the arguments as that line had them. Page code that calls it runs it at once.
 * `@viewCall({ verified: true })` waits until the server confirms the tick.
 */
export declare function viewCall(method: Function, context: ClassMethodDecoratorContext): void;
export declare function viewCall(options: ViewOptions): (method: Function, context: ClassMethodDecoratorContext) => void;
/**
 * An event in the match. Extend it and add fields for its values. Simulated code sends it with
 * `target.send(Hit, { damage: 2 })` or `Match.send(Hit, { ... })`. Handle it with `@on(Hit)` in the match, or
 * `@on(Hit) @local` to show it on each machine.
 */
export declare abstract class MatchEvent {
    constructor();
}
/** The values to send an event with. */
export type EventValues<E> = Partial<{
    -readonly [K in keyof E as E[K] extends Function ? never : K]: E[K];
}>;
/** What a simulated class's `spawn` takes: its fields, position, rotation and owner. */
export type SpawnValues<T> = Partial<FieldsOf<T>> & {
    readonly position?: Vec3;
    readonly rotation?: Quat;
    readonly parent?: Simulated | Entity | null;
    readonly localPosition?: Vec3;
    readonly localRotation?: Quat;
    readonly localScale?: Vec3;
    readonly owner?: PlayerID;
    readonly inChunk?: Chunk;
};
/** A simulated class's own fields, without its methods. */
export type FieldsOf<T> = {
    -readonly [K in keyof T as K extends keyof Simulated ? never : T[K] extends Function ? never : K]: T[K];
};
/** A class that extends Simulated. */
export type SimulatedClass<T extends Simulated = Simulated> = (abstract new (...args: never[]) => T) & Pick<typeof Simulated, keyof typeof Simulated>;
/** @internal Install compiled worker calls on either an ordinary class or a simulated class. */
export declare function bindWorkers(type: Function, info: Pick<SimulatedInfo, "workers" | "game" | "name">, standalone?: WorkerHost): void;
export interface SimulatedInfo {
    readonly workerHost?: WorkerHost;
    readonly name: string;
    readonly game: Game;
    readonly component: Component;
    readonly statics: Singleton | null;
    /** Each field, its name in TypeScript to its name in the game (a Purr keyword gets a _); so too below. */
    readonly fields: Readonly<Record<string, string>>;
    readonly staticFields: Readonly<Record<string, string>>;
    readonly commands: Readonly<Record<string, {
        readonly command: Command;
        readonly values: Readonly<Record<string, string>>;
    }>>;
    readonly views: readonly string[];
    /** `waits`: an `async` one, which isn't called again for an entity while its last call there waits. */
    readonly staticViews?: readonly {
        readonly method: string;
        readonly components: readonly AskedComponent[];
        readonly waits?: boolean;
    }[];
    /** Its own `@view async` methods: each isn't called again for an object while its last call there waits. */
    readonly waits?: readonly string[];
    /** Its getters and setters that do what only the match can, which the build left out. */
    readonly hidden?: readonly {
        readonly name: string;
        readonly isStatic: boolean;
        readonly get: boolean;
        readonly set: boolean;
    }[];
    /**
     * Its `@worker`s: the static method, the worker's name in the game, its values in the order they're passed, and
     * the priority of its calls where the mark says one that isn't normal.
     */
    readonly workers?: readonly {
        readonly method: string;
        readonly worker: string;
        readonly values: Readonly<Record<string, string>>;
        /** Those a call may leave out: `seed?: i32`, `seed: i32 = 2`. */
        readonly loose?: readonly string[];
        readonly priority?: "urgent" | "background";
    }[];
    /** Its `@on(...) @local` methods: the event's name in the game, and whether the method is static. */
    readonly heard: readonly HeardInfo[];
    /** Its `View(() => ...)`s: each one's event in the game, and the method the build made of it; and its `@viewCall`s. */
    readonly shown: readonly HeardInfo[];
}
/** @internal One method of the page's that hears an event of the game's. */
export interface HeardInfo {
    readonly components?: readonly AskedComponent[];
    readonly eventParam?: boolean;
    readonly event: string;
    readonly method: string;
    readonly isStatic: boolean;
    /** Heard once the server confirmed the tick (the verified record), not as predicted. */
    readonly verified: boolean;
    /** Present for `@onChanged(field) @local`: number of callback arguments (`0`, `1` for `(newValue)`, or `2` for `(oldValue, newValue)`). */
    readonly changedParams?: 0 | 1 | 2;
    /** Present for a `@viewCall` method among `shown`: the method is the class's own, handed this many values (a0 on). */
    readonly args?: number;
}
/** @internal What the build binds to an event class: its name in the game, and its fields'. */
export interface EventInfo {
    readonly name: string;
    readonly game: Game;
    readonly fields: Readonly<Record<string, string>>;
}
/** @internal What an object of a simulated class reads the match through: the running Simulation. */
export interface SimulatedHost {
    readonly game: Game;
    /** Incremented whenever the schema layout changes (hot reload), invalidating cached type numbers. */
    readonly schemaGen: number;
    matchesGame(game: Game): boolean;
    /** `component`'s field by its name in the game, for `fieldOf`: found once a schema (`schemaGen`). Throws for one the page isn't given. */
    fieldAt(component: Component, name: string): FieldAt | null;
    /** An entity's field as the last frame showed it, undefined where the entity hasn't the component or is gone. */
    fieldOf(entity: object, field: FieldAt | null): unknown;
    valuesByName(entity: object, componentName: string): Record<string, unknown> | undefined;
    /** One field of an entity's built-in component by its name in the game, or of what only this machine keeps of it (`local`). */
    componentField(entity: object, componentName: string, name: string): unknown;
    /** Every entity with a built-in component, by its name in the game. */
    entitiesOf(componentName: string): object[];
    singleValues(singleton: Singleton): Record<string, unknown> | undefined;
    singleValuesByName(singletonName: string): Record<string, unknown> | undefined;
    parentOf(entity: object): Entity | null;
    localPositionOf(entity: object): Vec3 | undefined;
    localRotationOf(entity: object): Quat | undefined;
    localScaleOf(entity: object): Vec3 | undefined;
    positionOf(entity: object): Vec3 | undefined;
    rotationOf(entity: object): Quat | undefined;
    ownerOf(entity: object): number;
    isOwner(entity: object): boolean;
    isAlive(entity: object): boolean;
    /** `entity`: none for a static one. */
    sendCommand(command: Command, values: Record<string, unknown>, entity?: object): void;
    /**
     * Starts the game's worker `worker` with `values`, by their names in the game, at `priority` (0 normal, 1 urgent,
     * 2 background); `asking` names the call in messages, and `written` each value as the method declares it, where
     * the game has another name for it. Throws where it can't start. `done` is called with what it
     * returned in the frame its result comes back, before that frame's views, or `failed` with why there is none.
     * Returns the work, for the two below.
     */
    startWork(worker: string, asking: string, values: Record<string, unknown>, written: Readonly<Record<string, string>>, priority: number, done: (value: unknown) => void, failed: (error: unknown) => void): object;
    /** Ends work that isn't done: one that waits never starts, one that runs stops soon, and neither `done` nor `failed` is called. */
    endWork(work: object): void;
    /** Changes the priority of work that still waits for a thread. */
    workPriority(work: object, priority: number): void;
    /** A value as the page reads it. Entities become objects of their simulated class. */
    pageValue(value: unknown): unknown;
    /** One of an entity's built-in components as the page reads it: `part` names the component that keeps one that is an entity of its own. */
    componentOf(entity: object, componentName: string, part?: string | null): object | undefined;
    /** The page's object for an entity and class. */
    simulatedFor<T extends Simulated>(type: abstract new (...args: never[]) => T, entity: object): T;
}
/** @internal Tag for built-in physics component instances used inside `defineEntity({ ... })`. */
export declare const PHYSICS_COMPONENT: unique symbol;
/** A built-in component, like `new Physics3D.Body(...)`, used in `defineEntity`. */
export interface PhysicsComponent<O = object> {
    readonly [PHYSICS_COMPONENT]: string;
    /** @internal Carries the option type for `defineEntity(...).spawn(...)` overrides. */
    readonly __override?: O;
}
/** An entity handle: a spawned `defineEntity` instance, a joint or a `Simulated` object. */
export interface EntityHandle extends Entity {
    position: Vec3;
    rotation: Quat;
    readonly owner: PlayerID;
    readonly isOwner: boolean;
    /** False once the entity is destroyed. Simulated code needs a typed reference. The page can use any handle. */
    readonly alive: boolean;
    send<E extends MatchEvent>(event: abstract new () => E, values?: EventValues<E>): void;
    giveOwnership(player: PlayerID): void;
    removeOwnership(): void;
    /** Skips view smoothing for this tick, for teleports and respawns. Only in simulated code. */
    snap(): void;
    destroy(): void;
}
/** Anything that names an entity in simulated code, for joints, a query's `ignore` and `inside(sensor)`. */
export type EntityTarget = Simulated | EntityHandle | PhysicsComponent;
/** One component in `defineEntity({ ... })`: a `Simulated` class or a built-in component. */
export type EntitySlot = (abstract new (...args: never[]) => Simulated) | PhysicsComponent;
/** The named components of an entity in `defineEntity({ ... })`. */
export type EntityDefinition = Record<string, EntitySlot>;
/** A component's type on an entity instance. */
export type ResolvedSlot<S> = S extends abstract new (...args: never[]) => infer T ? T : S;
/** The fields `spawn` can set on one component. */
export type SlotOverride<S> = S extends abstract new (...args: never[]) => infer T ? Partial<FieldsOf<T>> : S extends PhysicsComponent<infer O> ? O : Record<string, unknown>;
/** What `EntityDef.spawn(...)` takes: fields for each component, plus position, rotation and owner. */
export type EntitySpawnValues<D extends EntityDefinition> = {
    readonly [K in keyof D]?: SlotOverride<D[K]>;
} & {
    readonly position?: Vec3 | Vec2;
    readonly rotation?: Quat;
    readonly parent?: Simulated | Entity | null;
    readonly localPosition?: Vec3;
    readonly localRotation?: Quat;
    readonly localScale?: Vec3;
    readonly angle?: f32;
    readonly owner?: PlayerID;
    readonly inChunk?: Chunk;
};
/** A live entity made from `defineEntity`. Simulated code gets one from `spawn`, the page from `sim.entities(Def)`. */
export type EntityInstance<D extends EntityDefinition = EntityDefinition> = EntityHandle & {
    readonly [K in keyof D]: ResolvedSlot<D[K]>;
};
/** An entity declared with `defineEntity({ ... })`. */
export interface DefinedEntity<D extends EntityDefinition = EntityDefinition> {
    readonly components: D;
    /** Spawns one at the end of the tick. Only in simulated code. */
    spawn(values?: EntitySpawnValues<D>): EntityInstance<D>;
    /** Every entity made from this. Only in simulated code. The page uses `sim.entities(Def)`. */
    findAll(): EntityInstance<D>[];
}
/** @internal One slot of a bound `defineEntity` bundle. */
export interface DefinedEntitySlotInfo {
    readonly key: string;
    readonly kind: "simulated" | "component";
    readonly simulated?: abstract new (...args: never[]) => Simulated;
    readonly componentName?: string;
    /** For a collider that is an entity of its own (a wheel, a second one of a kind): the component that keeps it, null where the game keeps none. */
    readonly part?: string | null;
}
/** @internal A component a page's method asks for: its name in the game, or for a collider that is an entity of its own, both. */
export type AskedComponent = string | {
    readonly part: string;
    readonly of: string;
};
/** @internal What `@purrnet/vite`'s build binds to a `defineEntity` bundle. */
export interface DefinedEntityInfo {
    readonly name: string;
    readonly game: Game;
    readonly component: Component;
    readonly slots: readonly DefinedEntitySlotInfo[];
    readonly views: readonly {
        readonly simulated: abstract new (...args: never[]) => Simulated;
        readonly names: readonly string[];
    }[];
}
/** @internal */
export declare const SIMULATED: unique symbol;
/** @internal */
export declare const DEFINED_ENTITY: unique symbol;
declare const ENTITY: unique symbol;
declare const HOST: unique symbol;
/**
 * Base class for the match's entities. Its fields are match state: the same on every machine, rolled back and hashed.
 * `@simulate`, `@on(...)` and `@command` methods run in the match. `@view` methods and `@local` fields are only on this
 * machine. The page gets its objects from `sim.entities(Runner)`, with fields as of the last frame.
 */
export declare abstract class Simulated {
    /** @internal */
    readonly [ENTITY]: object;
    /** @internal */
    readonly [HOST]: SimulatedHost;
    constructor();
    get parent(): Simulated | Entity | null;
    setParent(_parent: Simulated | Entity | null, _worldPositionStays?: boolean): void;
    get localPosition(): Vec3;
    set localPosition(_: Vec3);
    get localRotation(): Quat;
    set localRotation(_: Quat);
    get localScale(): Vec3;
    set localScale(_: Vec3);
    /** World position. Set it in simulated code (`this.position = ...`). The page reads the last frame's. */
    get position(): Vec3;
    set position(_: Vec3);
    /** World rotation. Set it in simulated code. */
    get rotation(): Quat;
    set rotation(_: Quat);
    /** The player who owns it, or `noPlayer`. */
    get owner(): PlayerID;
    /** True if this machine's player owns it. */
    get isOwner(): boolean;
    /** False once it's destroyed. */
    get alive(): boolean;
    /** @internal Simulation's Entity: never a local entity. */
    get local(): boolean;
    /** Sends it `event`. Its class's `@on(...)` methods run at the end of the tick. Only in simulated code. */
    send<E extends MatchEvent>(_event: abstract new () => E, _values?: EventValues<E>): void;
    /**
     * Makes `player` the owner, and of its children too. The code that gives it reads the new owner at once, and the
     * rest of the match from the end of the tick. Only in simulated code.
     */
    giveOwnership(_player: PlayerID): void;
    /** Removes its owner at the end of the tick, and its children's with it. Only in simulated code. */
    removeOwnership(): void;
    /** Skips view smoothing for this tick, for teleports and respawns. Only in simulated code. */
    snap(): void;
    /** Destroys it at the end of the tick. Only in simulated code. */
    destroy(): void;
    /** Spawns one at the end of the tick with these fields: the whole entity, where a `defineEntity` has the class. Only in simulated code. */
    static spawn<T extends Simulated>(this: abstract new (...args: never[]) => T, _values?: SpawnValues<T>): T;
    /** Every entity of this class. Only in simulated code. The page uses `sim.entities(Runner)`. */
    static findAll<T extends Simulated>(this: abstract new (...args: never[]) => T): T[];
}
/**
 * A component of the project's .purr files, like `Duel.Player`. The page gets its objects from `sim.entities(Duel.Player)`,
 * with its fields as of the last frame. A command that takes the component is a method of it: `player.heal(20)`.
 */
export declare abstract class SharedComponent {
    /** @internal */
    readonly [ENTITY]: object;
    /** @internal */
    readonly [HOST]: SimulatedHost;
    constructor();
    /** The entity that has it: what `sim.on` gives as an event's target. */
    get entity(): Entity;
    /** False once its entity is destroyed. */
    get alive(): boolean;
    /** The player who owns its entity, or `noPlayer`. */
    get owner(): PlayerID;
    /** True if this machine's player owns its entity. */
    get isOwner(): boolean;
    /** Its entity's world position, as of the last frame. */
    get position(): Vec3;
    /** Its entity's world rotation, as of the last frame. */
    get rotation(): Quat;
}
/** @internal The class's info, or a refusal that says why it has none. */
export declare function simulatedInfo(type: unknown, asking: string): SimulatedInfo | null;
/** @internal What the build bound an event class to, or null for anything else. */
export declare function eventInfo(type: unknown, asking: string): EventInfo | null;
/** @internal A field of a simulated class, its own or a class's above it: the component that has it, and its name there. */
export interface ClassField {
    readonly component: Component;
    readonly purr: string;
}
/** @internal The fields a simulated class's objects have in the match, by their names in TypeScript: those of the classes above it first. */
export declare function fieldsOfClass(type: Function): ReadonlyMap<string, ClassField>;
/** @internal Whether a simulated class's fields are its own component's, by the same names: no class above it, no name a Purr keyword. */
export declare function fieldsAreComponents(type: Function): boolean;
/** @internal The object of `type` that stands for `entity` on `host`'s page: made once an entity. */
export declare function simulatedObject<T extends Simulated | SharedComponent>(type: abstract new (...args: never[]) => T, entity: object, host: SimulatedHost): T;
/** @internal The entity an object of a simulated class or defined entity stands for, or undefined for anything else. */
export declare function entityOfObject(value: unknown): object | undefined;
/**
 * Declares an entity made of components: `Simulated` classes and physics components like `Physics3D.Body`. Declare it at
 * the top level of a module:
 *
 *   export const Crate = defineEntity({
 *       crate: CrateBehavior,
 *       body: new Physics3D.Body({ type: "dynamic" }),
 *       box: new Physics3D.BoxCollider({ size: new Vec3(1, 1, 1) }),
 *   });
 *
 * `Crate.spawn({ ... })`, `new CrateBehavior()` and `CrateBehavior.spawn({ ... })` make one in simulated code. Where two or
 * more entities have the class, spawn the one you mean by its name.
 */
export declare function defineEntity<const D extends EntityDefinition>(components: D): DefinedEntity<D>;
/** @internal The defined entities bound so far. */
export declare const boundEntities: {
    readonly def: DefinedEntity;
    readonly info: DefinedEntityInfo;
}[];
/** @internal What `@purrnet/vite`'s build adds after a `defineEntity` declaration. */
export declare function bindEntity(def: DefinedEntity, info: DefinedEntityInfo): void;
/** @internal The defined entity's info, or a refusal if it wasn't bound by `@purrnet/vite`. */
export declare function entityInfo(value: unknown, asking: string): DefinedEntityInfo | null;
/** @internal The live object of a `defineEntity` bundle that stands for `entity` on `host`'s page. */
export declare function definedEntityObject<D extends EntityDefinition>(info: DefinedEntityInfo, entity: object, host: SimulatedHost): EntityInstance<D>;
/** @internal The classes bound so far, which the page's simulation hears events for. */
export declare const boundClasses: {
    readonly type: abstract new (...args: never[]) => Simulated;
    readonly info: SimulatedInfo;
}[];
/** @internal The event classes bound so far, by their name in the game. */
export declare const boundEvents: Map<string, {
    readonly type: Function;
    readonly info: EventInfo;
}>;
/** @internal What @purrnet/vite's build adds after an event class: binds it to its name in the game. */
export declare function bindEvent(type: abstract new () => MatchEvent, info: EventInfo): void;
/** @internal What the build says of an input class: its name in the game, and its fields, TypeScript's name to the game's. */
export interface InputInfo {
    readonly name: string;
    readonly game: Game;
    readonly fields: Readonly<Record<string, string>>;
}
/** @internal What @purrnet/vite's build adds after an input class, whose objects the page gives `sim.setInput`. */
export declare function bindInput(type: abstract new () => Input, info: InputInfo): void;
/** @internal What the build said of `input`'s class, or null for anything but an input's object. */
export declare function inputInfo(input: unknown): InputInfo | null;
/** @internal Makes the events of `type` the page's handlers are handed: objects of its class, whose constructor refuses the page's own `new`. */
export declare function eventMaker(type: Function): (fill: (event: Record<string, unknown>) => void) => MatchEvent;
/** @internal The running simulations, which a class's statics read. */
export declare function hostStarted(host: SimulatedHost): void;
export declare function hostStopped(host: SimulatedHost): void;
/** @internal A command for no entity, called on its class or its namespace: `Score.add(5)`, `Duel.restart()`. It goes to the page's match. */
export declare function sendsToMatch(asking: string, command: Command, named: Readonly<Record<string, string>>, more?: string): (...given: unknown[]) => void;
/**
 * @internal What @purrnet/vite's build adds after a simulated class: binds it to its component, singleton and commands
 * in the game's module, so the page reads its fields from the match and its commands are sent. A .purr component's too.
 */
export declare function bindSimulated(type: abstract new (...args: never[]) => Simulated | SharedComponent, info: SimulatedInfo): void;
/**
 * @internal Which objects a `@view async` method still waits for: it isn't called again for one until the Promise its
 * last call there returned is settled. What it rejects with is reported once, as an error nothing caught is.
 */
export declare class ViewWaits {
    private readonly states;
    waiting(of: object): boolean;
    /**
     * `of`'s view is about to be called: its call is the one that runs until `leave`, so a worker's task awaited in
     * it is known to be this call's. One state an object, so a frame's call makes no closure.
     */
    enter(of: object): ViewWait;
    /** The call `enter` began returned `returned` (nothing where it threw): a Promise is waited for. */
    leave(wait: ViewWait, returned: unknown): void;
}
/**
 * @internal After a live hot reload changes a component or static singleton's layout, define getters on existing
 * bound classes for any fields added in the reloaded schema so page code can read them without a full page reload.
 */
export declare function refreshSimulatedBindings(host: SimulatedHost, schemaTypes: readonly {
    readonly name: string;
    readonly fields: readonly {
        readonly name: string;
    }[];
}[]): void;
export {};
//# sourceMappingURL=authoring.d.ts.map