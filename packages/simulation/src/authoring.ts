// What simulated TypeScript is written with (notes/three/typescript.md): a class that extends Simulated is one of the
// match's kinds of entity. Its fields are the match's state, its marked methods run in the match's ticks (lowered to
// Purr by @purrnet/vite), and on the page an object of the class is one entity of the match, its fields read live.

import type { Chunk } from "./chunks.js";
import { described, PurrError } from "./errors.js";
import { Quat, Vec2, Vec3, type f32, type i32 } from "./math.js";
import type { Component, Command, Entity, Game, Singleton } from "./types.js";

declare const playerBrand: unique symbol;

/** One of the match's players (1 on), as the match keeps it; `noPlayer` (0) is none. */
export type PlayerID = number & { readonly [playerBrand]: true };

/** No player: an entity no player owns, the server. */
export const noPlayer = 0 as PlayerID;

/**
 * A command's last parameter, `sender: Sender` (or `sender?: Sender` when called directly from the page): the player
 * who sent it, which the match is handed. A command either takes a `Sender` or is marked `@withOwnership`.
 */
export type Sender = PlayerID;

/** The match's clock, waits, and match-wide events, in simulated code. */
export const Match: {
    /** Sends `event` to the whole match: heard by static `@on(...)` methods. Simulated code's. */
    send<E extends MatchEvent>(event: abstract new () => E, values?: EventValues<E>): void;
    /** The tick's length in seconds, scaled by `Match.timeScale` (and the fixed step's length in physics touch handlers). Read in simulated code. */
    readonly deltaTime: f32;
    /** The length of a tick (and fixed step) in seconds, whatever `Match.timeScale` is. Read in simulated code. */
    readonly fixedDeltaTime: f32;
    /** The match's time in seconds since it started, scaled by `Match.timeScale`. Read in simulated code. */
    readonly time: f32;
    /** The match's time at the last fixed step in seconds. Read in simulated code. */
    readonly fixedTime: f32;
    /** The tick's unscaled length in seconds, in a match that sets `Match.timeScale`. Read in simulated code. */
    readonly unscaledDeltaTime: f32;
    /** The match's unscaled time in seconds since it started, in a match that sets `Match.timeScale`. Read in simulated code. */
    readonly unscaledTime: f32;
    /** The match's time scale (0 pauses, 1 is normal speed, between slows). Read or write in simulated code. */
    timeScale: f32;
    /** The match's current tick number, counting from 0: Purr's `Time.tick`. Read in simulated code. */
    readonly tick: i32;
    /** The length of a tick in seconds: Purr's `Time.dt`. Read in simulated code. */
    readonly dt: f32;
    /** The seconds since the match started: Purr's `Time.t`. Read in simulated code. */
    readonly t: f32;
    /** Waits `seconds` of the match's time (whole ticks, held by `Match.timeScale`). In `async` simulated methods. */
    wait(seconds: f32): Promise<void>;
    /** Waits one tick of the match. In `async` simulated methods. */
    nextTick(): Promise<void>;
} = Object.freeze({
    send<E extends MatchEvent>(_event: abstract new () => E, _values?: EventValues<E>): void {
        throw simulatedOnly("Match.send(...)", "a change to the match");
    },
    get deltaTime(): never { throw simulatedOnly("Match.deltaTime", "the length of a tick, read in simulated code"); },
    get fixedDeltaTime(): never { throw simulatedOnly("Match.fixedDeltaTime", "the length of a fixed step, read in simulated code"); },
    get time(): never { throw simulatedOnly("Match.time", "the match's time, read in simulated code"); },
    get fixedTime(): never { throw simulatedOnly("Match.fixedTime", "the match's time at the last fixed step, read in simulated code"); },
    get unscaledDeltaTime(): never { throw simulatedOnly("Match.unscaledDeltaTime", "the tick's unscaled length, read in simulated code"); },
    get unscaledTime(): never { throw simulatedOnly("Match.unscaledTime", "the match's unscaled time, read in simulated code"); },
    get timeScale(): never { throw simulatedOnly("Match.timeScale", "the match's time scale, read in simulated code"); },
    set timeScale(_value: f32) { throw simulatedOnly("Match.timeScale", "the match's time scale, set in simulated code"); },
    get tick(): never { throw simulatedOnly("Match.tick", "the match's tick, read in simulated code"); },
    get dt(): never { throw simulatedOnly("Match.dt", "the length of a tick, read in simulated code"); },
    get t(): never { throw simulatedOnly("Match.t", "the seconds since the match started, read in simulated code"); },
    wait(_seconds: f32): Promise<void> { throw simulatedOnly("Match.wait(...)", "a wait in an async simulated method"); },
    nextTick(): Promise<void> { throw simulatedOnly("Match.nextTick()", "a wait in an async simulated method"); },
});

/** The match's moments a method hears with `@on(Events.X)`. */
export namespace Events {
    /** The match began: before any player joined. Heard by a static method (`@on(Events.Started) static start()`). */
    export class Started { private declare readonly started: never; }
    /** The entity was made, and the rest made with it may not be set up yet. */
    export class EarlySpawned { private declare readonly early: never; }
    /** The entity was made, after every EarlySpawned of what was made with it. */
    export class Spawned { private declare readonly spawned: never; }
    /** The entity is being destroyed. */
    export class Destroyed { private declare readonly destroyed: never; }
    /** A player joined the match. */
    export class PlayerJoined { declare readonly player: PlayerID; }
    /** A player left the match. */
    export class PlayerLeft { declare readonly player: PlayerID; }
    /**
     * This machine starts showing the entity: it was made, or this machine joined late, or a rollback brought it back.
     * Heard by `@on(Events.Shown) @local shown()`.
     */
    export class Shown { private declare readonly shown: never; }
    /** This machine stops showing the entity: it was destroyed, or a rollback took it back. `@on(Events.Hidden) @local`. */
    export class Hidden { private declare readonly hidden: never; }
}

/** A button of a device, as the tick saw it. */
export interface Button {
    /** Held: down at any point since the last tick, so a quick tap is never missed. */
    readonly pressed: boolean;
    /** Went down this tick. */
    readonly down: boolean;
    /** Went up this tick. */
    readonly up: boolean;
}

export interface Keyboard {
    readonly a: Button; readonly b: Button; readonly c: Button; readonly d: Button; readonly e: Button;
    readonly f: Button; readonly g: Button; readonly h: Button; readonly i: Button; readonly j: Button;
    readonly k: Button; readonly l: Button; readonly m: Button; readonly n: Button; readonly o: Button;
    readonly p: Button; readonly q: Button; readonly r: Button; readonly s: Button; readonly t: Button;
    readonly u: Button; readonly v: Button; readonly w: Button; readonly x: Button; readonly y: Button;
    readonly z: Button;
    readonly digit0: Button; readonly digit1: Button; readonly digit2: Button; readonly digit3: Button;
    readonly digit4: Button; readonly digit5: Button; readonly digit6: Button; readonly digit7: Button;
    readonly digit8: Button; readonly digit9: Button;
    readonly space: Button; readonly enter: Button; readonly escape: Button; readonly tab: Button;
    readonly backspace: Button; readonly insert: Button; readonly delete: Button; readonly home: Button;
    readonly end: Button; readonly pageUp: Button; readonly pageDown: Button;
    readonly upArrow: Button; readonly downArrow: Button; readonly leftArrow: Button; readonly rightArrow: Button;
    readonly leftShift: Button; readonly rightShift: Button; readonly leftCtrl: Button; readonly rightCtrl: Button;
    readonly leftAlt: Button; readonly rightAlt: Button; readonly capsLock: Button;
    readonly f1: Button; readonly f2: Button; readonly f3: Button; readonly f4: Button; readonly f5: Button;
    readonly f6: Button; readonly f7: Button; readonly f8: Button; readonly f9: Button; readonly f10: Button;
    readonly f11: Button; readonly f12: Button;
    readonly minus: Button; readonly equals: Button; readonly leftBracket: Button; readonly rightBracket: Button;
    readonly backslash: Button; readonly semicolon: Button; readonly quote: Button; readonly comma: Button;
    readonly period: Button; readonly slash: Button; readonly backquote: Button;
    readonly numpad0: Button; readonly numpad1: Button; readonly numpad2: Button; readonly numpad3: Button;
    readonly numpad4: Button; readonly numpad5: Button; readonly numpad6: Button; readonly numpad7: Button;
    readonly numpad8: Button; readonly numpad9: Button; readonly numpadEnter: Button; readonly numpadPlus: Button;
    readonly numpadMinus: Button; readonly numpadMultiply: Button; readonly numpadDivide: Button;
    readonly numpadPeriod: Button;
}

export interface Mouse {
    /** Where it is on the game's element, in pixels from its bottom left (`y` increases upward). */
    readonly position: import("./math.js").Vec2;
    readonly delta: import("./math.js").Vec2;
    readonly scroll: import("./math.js").Vec2;
    readonly left: Button; readonly right: Button; readonly middle: Button;
    readonly back: Button; readonly forward: Button;
}

export interface Gamepad {
    readonly connected: boolean;
    readonly leftStick: import("./math.js").Vec2;
    readonly rightStick: import("./math.js").Vec2;
    readonly leftTrigger: f32;
    readonly rightTrigger: f32;
    readonly buttonSouth: Button; readonly buttonEast: Button; readonly buttonWest: Button;
    readonly buttonNorth: Button; readonly leftShoulder: Button; readonly rightShoulder: Button;
    readonly leftStickButton: Button; readonly rightStickButton: Button;
    readonly start: Button; readonly select: Button;
    readonly dpad: { readonly up: Button; readonly down: Button; readonly left: Button; readonly right: Button };
}

export interface Pointer {
    readonly position: import("./math.js").Vec2;
    readonly delta: import("./math.js").Vec2;
    readonly press: Button;
    /** The pointer is a touch. */
    readonly touch: boolean;
}

/** The devices of the machine whose input it is, as `sample` reads them. */
export interface Devices {
    readonly keyboard: Keyboard;
    readonly mouse: Mouse;
    readonly gamepad: Gamepad;
    readonly pointer: Pointer;
}

/**
 * A player's input: its fields are what `sample` reads of the player's devices each tick, on their machine, and a
 * simulated method that takes it (`@simulate run(controls: Controls)`) runs with the input of the entity's owner.
 */
export abstract class Input {
    /** Reads this tick's devices into the fields. Runs on the player's own machine. */
    abstract sample(devices: Devices): void;
}

/** A method that runs in each tick of the match, on every machine, for each matching entity, or once for a static method without components. */
export function simulate(_method: Function, _context: ClassMethodDecoratorContext): void {}

/** A method that runs when the match hears `event`: static methods can select entities by component. */
export function on<E>(_event: abstract new (...args: never[]) => E):
    <First extends E | Simulated | PhysicsComponent>(
        method: (this: never, first: First, ...components: never[]) => void,
        context: ClassMethodDecoratorContext,
    ) => void {
    return () => {};
}

/**
 * A method that runs when `field` on this simulated class changes value.
 * Takes `()`, `(newValue)`, or `(oldValue, newValue)`.
 * Add `@local` (and optionally `@verified`) to run on this machine instead of in the match.
 */
export function onChanged(_field: string):
    (method: Function, context: ClassMethodDecoratorContext) => void {
    return () => {};
}

/**
 * A player's action, which the page calls on an entity (`runner.goTo(at)`): sent to the server and run in the match's
 * tick on every machine. Takes `sender: Sender` (or `sender?: Sender`) or is marked `@withOwnership`.
 */
export function command(_method: Function, _context: ClassMethodDecoratorContext): void {}

/** With `@command`: only the player who owns the entity may send this command. */
export function withOwnership(_method: Function, _context: ClassMethodDecoratorContext): void {}

/** Instance views receive the model. Static views receive matching components once per entity each frame. */
export function view(_method: Function, _context: ClassMethodDecoratorContext): void {}

/**
 * This machine's alone. On a field: never in the match, sent, rolled back or hashed; a view may write it. On a method
 * marked `@on(...)`: it runs on this machine as it hears the event (`@on(Hit) @local flash(hit: Hit)`), to show it.
 */
export function local(_member: undefined | Function, _context: ClassFieldDecoratorContext | ClassMethodDecoratorContext): void {}

/** Ease prediction corrections on a number, Vec2 or Vec3 in views. Simulation reads stay exact. */
export function position(_member: undefined, _context: ClassFieldDecoratorContext): void {}

/** Ease corrections and interpolate along the shortest arc on a Quat or an angle in radians. */
export function rotation(_member: undefined, _context: ClassFieldDecoratorContext): void {}

/**
 * With `@on(...) @local`: the method hears the event once the server confirmed the tick it happened in, never a
 * prediction a rollback takes back (`@on(Died) @local @verified showDeath(d: Died)`).
 */
export function verified(_method: Function, _context: ClassMethodDecoratorContext): void {}

declare const stageBrand: unique symbol;

/** A part of the tick that `@before` and `@after` name: `Stages.Tick`. */
export interface Stage { readonly [stageBrand]: true }

/** The tick's parts, which `@before(Stages.Tick)` and `@after(Stages.Tick)` order a method against. */
export namespace Stages {
    /** Every @simulate method: `@before(Stages.Tick)` runs before all of them, `@after(Stages.Tick)` after. */
    export const Tick = Object.freeze({}) as Stage;
    /** The physics step (Box3D or Box2D): `@before(Stages.Physics)` runs before it, `@after(Stages.Physics)` after. */
    export const Physics = Object.freeze({}) as Stage;
}

/**
 * What `@before` and `@after` take: a method (`Wolf.prototype.move`), a simulated class (`Sheep`), or `Stages.Tick`;
 * or an arrow that gives one (`() => Ball.prototype.first`), for the class it's written in or one declared below.
 */
export type OrderTarget = Function | Stage | (() => Function | Stage);

/**
 * The method runs after each it names, in the tick: a @simulate method after another (`Wolf.prototype.move`, or
 * `() => Ball.prototype.first` for one of its own class), after every @simulate method of a class (`Sheep`), or after
 * every other one (`Stages.Tick`); an `@on(X)` method after another of X. Where it isn't said, two methods run in the
 * order they're written.
 */
export function after(..._what: readonly OrderTarget[]): (method: Function, context: ClassMethodDecoratorContext) => void {
    return () => {};
}

/** The method runs before each it names, as `@after` says. */
export function before(..._what: readonly OrderTarget[]): (method: Function, context: ClassMethodDecoratorContext) => void {
    return () => {};
}

/** What a `View(() => ...)` is written with. */
export interface ViewOptions {
    /** Run once the server confirmed the tick, never as predicted. */
    readonly verified?: boolean;
}

/**
 * This machine's, where it happens: in simulated code, `View(() => sound.play())` runs the function on each machine
 * once the tick has run there, as predicted (`View({ verified: true }, () => ...)` runs once the server confirmed the
 * tick). What it reads of the match (`this.hp`, a local) is copied at that line.
 */
export function View(show: () => void): void;
export function View(options: ViewOptions, show: () => void): void;
export function View(_first: (() => void) | ViewOptions, _second?: () => void): void {
    throw simulatedOnly("View(() => ...)", "a line of simulated code that this machine shows");
}

/**
 * Something that happened in the match, which code hears with `@on(Hit)`: a class that extends MatchEvent, its fields
 * what it carries. Simulated code sends it (`target.send(Hit, { damage: 2 })`, or `Match.send(Hit, { ... })` to the
 * whole match), and each machine shows it with an `@on(Hit) @local` method.
 */
export abstract class MatchEvent {
    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "An event";
            throw new PurrError("PWB0015", `${name} is one of the match's events, which simulated code sends ` +
                `(target.send(${name}, { ... }) or Match.send(${name}, { ... })); the page hears it in an @on(${name}) @local method`);
        }
    }
}

/** What an event is sent with: its fields. */
export type EventValues<E> = Partial<{ -readonly [K in keyof E as E[K] extends Function ? never : K]: E[K] }>;

/** What a simulated class's static `spawn` takes: its fields, and where it is and who owns it. */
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

/** A simulated class's fields (its methods and Simulated's own members left out). */
export type FieldsOf<T> = { -readonly [K in keyof T as K extends keyof Simulated ? never
    : T[K] extends Function ? never : K]: T[K] };

/** A class that extends Simulated. */
export type SimulatedClass<T extends Simulated = Simulated> = (abstract new () => T) & typeof Simulated;

/** @internal What the build binds to a simulated class: its parts in the game's module (bindSimulated). */
export interface SimulatedInfo {
    readonly name: string;
    readonly game: Game;
    readonly component: Component;
    readonly statics: Singleton | null;
    /** Each field, its name in TypeScript to its name in the game (a Purr keyword gets a _); so too below. */
    readonly fields: Readonly<Record<string, string>>;
    readonly staticFields: Readonly<Record<string, string>>;
    readonly commands: Readonly<Record<string, { readonly command: Command; readonly values: Readonly<Record<string, string>> }>>;
    readonly views: readonly string[];
    readonly staticViews?: readonly { readonly method: string; readonly components: readonly string[] }[];
    /** Its `@on(...) @local` methods: the event's name in the game, and whether the method is static. */
    readonly heard: readonly HeardInfo[];
    /** Its `View(() => ...)`s: each one's event in the game, and the method the build made of it. */
    readonly shown: readonly HeardInfo[];
}

/** @internal One method of the page's that hears an event of the game's. */
export interface HeardInfo {
    readonly components?: readonly string[];
    readonly eventParam?: boolean;
    readonly event: string;
    readonly method: string;
    readonly isStatic: boolean;
    /** Heard once the server confirmed the tick (the verified record), not as predicted. */
    readonly verified: boolean;
    /** Present for `@onChanged(field) @local`: number of callback arguments (`0`, `1` for `(newValue)`, or `2` for `(oldValue, newValue)`). */
    readonly changedParams?: 0 | 1 | 2;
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
    matchesGame(game: Game): boolean;
    valuesOf(entity: object, component: Component): Record<string, unknown> | undefined;
    valuesByName(entity: object, componentName: string): Record<string, unknown> | undefined;
    singleValues(singleton: Singleton): Record<string, unknown> | undefined;
    singleValuesByName(singletonName: string): Record<string, unknown> | undefined;
    parentOf(entity: object): Entity | null;
    localPlaceOf(entity: object): { localPosition: Vec3; localRotation: Quat; localScale: Vec3 } | undefined;
    placeOf(entity: object): { position: Vec3; rotation: Quat } | undefined;
    ownerOf(entity: object): number;
    isOwner(entity: object): boolean;
    isAlive(entity: object): boolean;
    sendCommand(command: Command, values: Record<string, unknown>, entity: object): void;
    /** A value as the page has it: one of the match's entities is the object of its simulated class. */
    pageValue(value: unknown): unknown;
    /** The live Simulated instance for a given entity and class. */
    simulatedFor<T extends Simulated>(type: abstract new () => T, entity: object): T;
}

/** @internal Tag for built-in physics component instances used inside `defineEntity({ ... })`. */
export const PHYSICS_COMPONENT: unique symbol = Symbol("purr.physicsComponent");

/** A built-in component instance (such as `new Physics3D.Body(...)` or `new Physics2D.BoxCollider(...)`) placed in `defineEntity`. */
export interface PhysicsComponent<O = object> {
    readonly [PHYSICS_COMPONENT]: string;
    /** @internal Carries the option type for `defineEntity(...).spawn(...)` overrides. */
    readonly __override?: O;
}

/** A handle to one of the match's entities (a spawned `defineEntity` instance, a joint, or a `Simulated` object). */
export interface EntityHandle extends Entity {
    position: Vec3;
    rotation: Quat;
    readonly owner: PlayerID;
    readonly isOwner: boolean;
    /** Whether the entity is still alive. In simulated code, requires a typed `Simulated` or `defineEntity` reference; on the page, works on any `EntityHandle`. */
    readonly alive: boolean;
    send<E extends MatchEvent>(event: abstract new () => E, values?: EventValues<E>): void;
    giveOwnership(player: PlayerID): void;
    removeOwnership(): void;
    /** Cuts view interpolation and correction smoothing for this entity on this tick (teleports, respawns). Simulated code's. */
    snap(): void;
    destroy(): void;
}

/** Anything that identifies an entity in simulated code (for joints, query `ignore`, and `inside(sensor)`). */
export type EntityTarget = Simulated | EntityHandle | PhysicsComponent;

/** One slot of a `defineEntity({ ... })` bundle: a `Simulated` class or a built-in component instance. */
export type EntitySlot = (abstract new () => Simulated) | PhysicsComponent;

/** The named components that make up an entity bundle in `defineEntity({ ... })`. */
export type EntityDefinition = Record<string, EntitySlot>;

/** What one slot of `defineEntity` reads as on an entity instance. */
export type ResolvedSlot<S> = S extends abstract new () => infer T ? T : S;

/** What one slot of `defineEntity` accepts as spawn overrides. */
export type SlotOverride<S> =
    S extends abstract new () => infer T ? Partial<FieldsOf<T>>
    : S extends PhysicsComponent<infer O> ? O
    : Record<string, unknown>;

/** What `EntityDef.spawn(overrides?)` takes: optional per-slot overrides plus initial pose and owner. */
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

/** One live entity of a `defineEntity` bundle: returned by `spawn` in simulated code and by `sim.entities(Def)` on the page. */
export type EntityInstance<D extends EntityDefinition = EntityDefinition> = EntityHandle & {
    readonly [K in keyof D]: ResolvedSlot<D[K]>;
};

/** A reusable entity bundle made by `defineEntity({ ... })`. */
export interface DefinedEntity<D extends EntityDefinition = EntityDefinition> {
    readonly components: D;
    /** Makes one in the match, at the end of the tick, with optional overrides. Simulated code's. */
    spawn(values?: EntitySpawnValues<D>): EntityInstance<D>;
    /** Every entity of this bundle in the match. Simulated code's; the page reads `sim.entities(Def)`. */
    findAll(): EntityInstance<D>[];
}

/** @internal One slot of a bound `defineEntity` bundle. */
export interface DefinedEntitySlotInfo {
    readonly key: string;
    readonly kind: "simulated" | "component";
    readonly simulated?: abstract new () => Simulated;
    readonly componentName?: string;
    readonly body?: "3d" | "2d";
}

/** @internal What `@purrnet/vite`'s build binds to a `defineEntity` bundle. */
export interface DefinedEntityInfo {
    readonly name: string;
    readonly game: Game;
    readonly component: Component;
    readonly slots: readonly DefinedEntitySlotInfo[];
    readonly views: readonly { readonly simulated: abstract new () => Simulated; readonly names: readonly string[] }[];
}

/** @internal */
export const SIMULATED: unique symbol = Symbol("purr.simulated");
/** @internal */
export const DEFINED_ENTITY: unique symbol = Symbol("purr.definedEntity");
const IS_DEFINED_ENTITY: unique symbol = Symbol("purr.isDefinedEntity");
const EVENT: unique symbol = Symbol("purr.event");
const ENTITY: unique symbol = Symbol("purr.entity");
const HOST: unique symbol = Symbol("purr.host");

let making = false;
let hosts: SimulatedHost[] = [];

/**
 * One of the match's kinds of entity. Its fields are the match's state: the same on every machine, rolled back and
 * hashed. Methods marked `@simulate`, `@on(...)` and `@command` run in the match; `@view` methods and `@local` fields
 * are this machine's. On the page, an object of the class is one of the match's entities (`sim.entities(Runner)`), its
 * fields read as the last frame showed them.
 */
export abstract class Simulated {
    /** @internal */
    declare readonly [ENTITY]: object;
    /** @internal */
    declare readonly [HOST]: SimulatedHost;

    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "A simulated class";
            throw new PurrError("PWB0015", `${name} is one of the match's entities, which the match makes: spawn one ` +
                `in simulated code (${name}.spawn({ ... })), and read the page's with sim.entities(${name})`);
        }
    }

    get parent(): Simulated | Entity | null { return this[HOST].parentOf(this[ENTITY]); }
    setParent(_parent: Simulated | Entity | null, _worldPositionStays = true): void {
        throw simulatedOnly("setParent(...)", "a change to the match");
    }

    get localPosition(): Vec3 { return this[HOST].localPlaceOf(this[ENTITY])?.localPosition ?? Vec3.zero; }
    set localPosition(_: Vec3) { throw pageWrites(this, "localPosition"); }

    get localRotation(): Quat { return this[HOST].localPlaceOf(this[ENTITY])?.localRotation ?? Quat.identity; }
    set localRotation(_: Quat) { throw pageWrites(this, "localRotation"); }

    get localScale(): Vec3 { return this[HOST].localPlaceOf(this[ENTITY])?.localScale ?? Vec3.one; }
    set localScale(_: Vec3) { throw pageWrites(this, "localScale"); }

    /** Where it is. In simulated code it's set (`this.position = ...`); on the page it's where the last frame showed it. */
    get position(): Vec3 { return this[HOST].placeOf(this[ENTITY])?.position ?? Vec3.zero; }
    set position(_: Vec3) { throw pageWrites(this, "position"); }

    /** How it's turned. */
    get rotation(): Quat { return this[HOST].placeOf(this[ENTITY])?.rotation ?? Quat.identity; }
    set rotation(_: Quat) { throw pageWrites(this, "rotation"); }

    /** The player who owns it, `noPlayer` for none. */
    get owner(): PlayerID { return this[HOST].ownerOf(this[ENTITY]) as PlayerID; }

    /** It's this machine's player's. */
    get isOwner(): boolean { return this[HOST].isOwner(this[ENTITY]); }

    /** It was in the last frame: false once it's destroyed. */
    get alive(): boolean { return this[HOST].isAlive(this[ENTITY]); }

    /** @internal Simulation's Entity: never a local entity. */
    get local(): boolean { return false; }

    /** Sends it `event`, heard at the end of the tick by its class's `@on(...)` methods. Simulated code's. */
    send<E extends MatchEvent>(_event: abstract new () => E, _values?: EventValues<E>): void {
        throw simulatedOnly(`${nameOf(this.constructor)}.send(...)`, "a change to the match");
    }

    /** Gives ownership of this entity to `player`, at the end of the tick. Simulated code's. */
    giveOwnership(_player: PlayerID): void {
        throw simulatedOnly(`${nameOf(this.constructor)}.giveOwnership(...)`, "a change to the match");
    }

    /** Removes ownership of this entity, at the end of the tick. Simulated code's. */
    removeOwnership(): void {
        throw simulatedOnly(`${nameOf(this.constructor)}.removeOwnership()`, "a change to the match");
    }

    /** Cuts view interpolation and correction smoothing for this entity on this tick (teleports, respawns). Simulated code's. */
    snap(): void {
        throw simulatedOnly(`${nameOf(this.constructor)}.snap()`, "a change to the match");
    }

    /** Destroys it, at the end of the tick. Simulated code's. */
    destroy(): void { throw simulatedOnly(`${nameOf(this.constructor)}.destroy()`, "a change to the match"); }

    /** Makes one in the match, at the end of the tick, with these fields and place. Simulated code's. */
    static spawn<T extends Simulated>(this: abstract new () => T, _values?: SpawnValues<T>): T {
        throw simulatedOnly(`${nameOf(this)}.spawn(...)`, "a change to the match");
    }

    /** Every one of this class in the match. Simulated code's; the page reads `sim.entities(Runner)`. */
    static findAll<T extends Simulated>(this: abstract new () => T): T[] {
        throw simulatedOnly(`${nameOf(this)}.findAll()`, `the page reads sim.entities(${nameOf(this)})`);
    }
}

/**
 * A simulated or event class's name as its source says it: what the build bound it to, which a minifier leaves alone
 * (`Ball`, where the built page's class is `Y`); an unbound class's own.
 */
function nameOf(type: Function): string {
    const bound = type as { [SIMULATED]?: SimulatedInfo; [EVENT]?: EventInfo };
    return bound[SIMULATED]?.name ?? bound[EVENT]?.name ?? type.name;
}

function simulatedOnly(what: string, why: string): PurrError {
    return new PurrError("PWB0015", `${what} is simulated code's (${why}), and the page called it: the page reads the ` +
        "match and sends commands (`runner.goTo(at)`, a method marked @command), and the match changes itself");
}

function pageWrites(object: Simulated, field: string): PurrError {
    const name = nameOf(object.constructor);
    return new PurrError("PWB0015", `the page set ${name}'s ${field}, which is the match's: change it in simulated ` +
        `code, as a @command method the page calls; a model's own place is the page's to set (a child of the model)`);
}

/** @internal The class's info, or a refusal that says why it has none. */
export function simulatedInfo(type: unknown, asking: string): SimulatedInfo | null {
    if (typeof type !== "function" || !(type.prototype instanceof Simulated)) return null;
    const info = (type as unknown as { [SIMULATED]?: SimulatedInfo })[SIMULATED];
    if (!info) {
        throw new PurrError("PWB0016", `${asking} was given ${type.name}, which extends Simulated, and the build bound no ` +
            `game to it: vite.config.ts's plugins need purr() from @purrnet/vite, which builds the game from the ` +
            `simulated classes`);
    }
    return info;
}

/** @internal The object of `type` that stands for `entity` on `host`'s page: made once an entity. */
export function simulatedObject<T extends Simulated>(type: abstract new () => T, entity: object, host: SimulatedHost): T {
    making = true;
    try {
        const object = new (type as unknown as new () => T)();
        Object.defineProperty(object, ENTITY, { value: entity });
        Object.defineProperty(object, HOST, { value: host });
        return object;
    } finally {
        making = false;
    }
}

/** @internal The entity an object of a simulated class or defined entity stands for, or undefined for anything else. */
export function entityOfObject(value: unknown): object | undefined {
    if (value instanceof Simulated) return value[ENTITY];
    if (value && typeof value === "object" && ENTITY in value) return (value as { [ENTITY]: object })[ENTITY];
    return undefined;
}

/**
 * Defines a reusable entity as a bundle of components: pure `Simulated` state classes and built-in physics components
 * (`Physics3D.Body`, `Physics3D.BoxCollider`, `Physics2D.Body`, etc.). Declare at the top level of a module:
 *
 *   export const Crate = defineEntity({
 *       crate: CrateBehavior,
 *       body: new Physics3D.Body({ type: "dynamic" }),
 *       box: new Physics3D.BoxCollider({ size: new Vec3(1, 1, 1) }),
 *   });
 */
export function defineEntity<const D extends EntityDefinition>(components: D): DefinedEntity<D> {
    const def: DefinedEntity<D> & { [IS_DEFINED_ENTITY]: true } = {
        [IS_DEFINED_ENTITY]: true,
        components: Object.freeze({ ...components }) as D,
        spawn(_values?: EntitySpawnValues<D>): EntityInstance<D> {
            const info = (def as unknown as { [DEFINED_ENTITY]?: DefinedEntityInfo })[DEFINED_ENTITY];
            throw simulatedOnly(`${info?.name ?? "Entity"}.spawn(...)`, "a change to the match");
        },
        findAll(): EntityInstance<D>[] {
            const info = (def as unknown as { [DEFINED_ENTITY]?: DefinedEntityInfo })[DEFINED_ENTITY];
            const name = info?.name ?? "Entity";
            throw simulatedOnly(`${name}.findAll()`, `the page reads sim.entities(${name})`);
        },
    };
    return def;
}

/** @internal The defined entities bound so far. */
export const boundEntities: { readonly def: DefinedEntity; readonly info: DefinedEntityInfo }[] = [];

/** @internal What `@purrnet/vite`'s build adds after a `defineEntity` declaration. */
export function bindEntity(def: DefinedEntity, info: DefinedEntityInfo): void {
    Object.defineProperty(def, DEFINED_ENTITY, { value: Object.freeze(info) });
    boundEntities.push({ def, info });
}

/** @internal The defined entity's info, or a refusal if it wasn't bound by `@purrnet/vite`. */
export function entityInfo(value: unknown, asking: string): DefinedEntityInfo | null {
    if (!value || typeof value !== "object" || !(IS_DEFINED_ENTITY in value)) return null;
    const info = (value as { [DEFINED_ENTITY]?: DefinedEntityInfo })[DEFINED_ENTITY];
    if (!info) {
        throw new PurrError("PWB0016", `${asking} was given a defineEntity bundle, and the build bound no game to it: ` +
            "vite.config.ts's plugins need purr() from @purrnet/vite, which builds the game from the simulated TypeScript");
    }
    return info;
}

/** @internal Live page view of a physics Body component, normalizing `BodyType` and reading `CollisionFilter` if present. */
export function bodyView(host: SimulatedHost, entity: object, componentName: string, dim: "3d" | "2d"): Record<string, unknown> {
    const raw = host.valuesByName(entity, componentName);
    const out: Record<string, unknown> = raw ? { ...raw } : {};
    if (typeof out.type === "string") out.type = out.type.toLowerCase();
    const filterName = dim === "3d" ? "Box3D.CollisionFilter" : "Box2D.CollisionFilter";
    const filter = host.valuesByName(entity, filterName);
    if (filter) {
        out.layer = Number(filter.category ?? 1);
        out.mask = Number(filter.mask ?? -1);
        out.group = Number(filter.group ?? 0);
    }
    return Object.freeze(out);
}

/** @internal The live object of a `defineEntity` bundle that stands for `entity` on `host`'s page. */
export function definedEntityObject<D extends EntityDefinition>(
    info: DefinedEntityInfo, entity: object, host: SimulatedHost,
): EntityInstance<D> {
    const object: Record<PropertyKey, unknown> = {
        [ENTITY]: entity,
        [HOST]: host,
        get parent(): Entity | null { return host.parentOf(entity); },
        setParent(): never { throw simulatedOnly("setParent(...)", "a change to the match"); },
        get localPosition(): Vec3 { return host.localPlaceOf(entity)?.localPosition ?? Vec3.zero; },
        get localRotation(): Quat { return host.localPlaceOf(entity)?.localRotation ?? Quat.identity; },
        get localScale(): Vec3 { return host.localPlaceOf(entity)?.localScale ?? Vec3.one; },
        get position(): Vec3 { return host.placeOf(entity)?.position ?? Vec3.zero; },
        get rotation(): Quat { return host.placeOf(entity)?.rotation ?? Quat.identity; },
        get owner(): PlayerID { return host.ownerOf(entity) as PlayerID; },
        get isOwner(): boolean { return host.isOwner(entity); },
        get alive(): boolean { return host.isAlive(entity); },
        get local(): boolean { return false; },
        send(): never { throw simulatedOnly(`${info.name}.send(...)`, "a change to the match"); },
        giveOwnership(): never { throw simulatedOnly(`${info.name}.giveOwnership(...)`, "a change to the match"); },
        removeOwnership(): never { throw simulatedOnly(`${info.name}.removeOwnership()`, "a change to the match"); },
        snap(): never { throw simulatedOnly(`${info.name}.snap()`, "a change to the match"); },
        destroy(): never { throw simulatedOnly(`${info.name}.destroy()`, "a change to the match"); },
    };
    for (const slot of info.slots) {
        if (slot.kind === "simulated" && slot.simulated) {
            const cls = slot.simulated;
            Object.defineProperty(object, slot.key, {
                enumerable: true,
                get: () => host.simulatedFor(cls, entity),
            });
        } else if (slot.kind === "component" && slot.componentName) {
            const compName = slot.componentName;
            const body = slot.body;
            Object.defineProperty(object, slot.key, {
                enumerable: true,
                get: () => body ? bodyView(host, entity, compName, body)
                    : host.valuesByName(entity, compName),
            });
        }
    }
    return object as unknown as EntityInstance<D>;
}

/** @internal The classes bound so far, which the page's simulation hears events for. */
export const boundClasses: { readonly type: abstract new () => Simulated; readonly info: SimulatedInfo }[] = [];
/** @internal The event classes bound so far, by their name in the game. */
export const boundEvents = new Map<string, { readonly type: Function; readonly info: EventInfo }>();

/** @internal What @purrnet/vite's build adds after an event class: binds it to its name in the game. */
export function bindEvent(type: abstract new () => MatchEvent, info: EventInfo): void {
    Object.defineProperty(type, EVENT, { value: Object.freeze(info) });
    boundEvents.set(info.name, { type, info });
}

/** @internal An event as the page's handler is handed it: an object of its class, its fields as the game sent them. */
export function eventObject(type: Function, values: Readonly<Record<string, unknown>>): MatchEvent {
    // Made without its constructor, which refuses the page's own `new`
    const event = Object.create(type.prototype as object) as MatchEvent;
    for (const [field, value] of Object.entries(values)) Object.defineProperty(event, field, { value, enumerable: true });
    return Object.freeze(event);
}

/** @internal The running simulations, which a class's statics read. */
export function hostStarted(host: SimulatedHost): void { hosts.push(host); }
export function hostStopped(host: SimulatedHost): void { hosts = hosts.filter(h => h !== host); }

/**
 * @internal What @purrnet/vite's build adds after a simulated class: binds it to its component, singleton and commands
 * in the game's module, so the page reads its fields from the match and its commands are sent.
 */
export function bindSimulated(type: abstract new () => Simulated, info: SimulatedInfo): void {
    Object.defineProperty(type, SIMULATED, { value: Object.freeze(info) });
    boundClasses.push({ type, info });
    const proto = type.prototype as Record<string, unknown>;
    for (const [field, purr] of Object.entries(info.fields)) {
        Object.defineProperty(proto, field, {
            configurable: true,
            get(this: Simulated) { return this[HOST].pageValue(this[HOST].valuesOf(this[ENTITY], info.component)?.[purr]); },
            set(this: Simulated, _: unknown) { throw pageWrites(this, field); },
        });
    }
    for (const [field, purr] of Object.entries(info.staticFields)) {
        const fallback = (type as unknown as Record<string, unknown>)[field];
        Object.defineProperty(type, field, {
            configurable: true,
            get() {
                const host = hosts.find(h => h.matchesGame(info.game));
                const val = host && info.statics ? host.singleValues(info.statics)?.[purr] : undefined;
                return val !== undefined ? host!.pageValue(val) : fallback;
            },
            set(_: unknown) {
                throw new PurrError("PWB0015", `the page set ${info.name}.${field}, which is the match's: change it in ` +
                    "simulated code, as a @command method the page calls");
            },
        });
    }
    for (const [name, { command, values: named }] of Object.entries(info.commands)) {
        const values = Object.keys(named), sentAs = Object.values(named);
        Object.defineProperty(proto, name, {
            configurable: true,
            writable: true,
            value(this: Simulated, ...given: unknown[]) {
                if (!(this instanceof Simulated) || !this[HOST]) {
                    throw new PurrError("PWB0013", `${info.name}.${name} is a command, sent for one of the match's ` +
                        `entities: call it on one (\`runner.${name}(...)\`, from sim.entities(${info.name})), and it ` +
                        `was called on ${described(this)}`);
                }
                if (given.length > values.length) {
                    throw new PurrError("PWB0013", `${info.name}.${name} takes ${values.length ? values.join(", ") : "nothing"}` +
                        `, and was given ${given.length} values: injected parameters (such as Sender or component parameters like Physics3D.Body) are supplied by the match, not the page (mark them optional in TypeScript, e.g. \`sender?: Sender\`, \`body?: Physics3D.Body\`)`);
                }
                const sent: Record<string, unknown> = {};
                sentAs.forEach((value, i) => { if (given[i] !== undefined) sent[value] = given[i]; });
                this[HOST].sendCommand(command, sent, this[ENTITY]);
            },
        });
    }
}

/**
 * @internal After a live hot reload changes a component or static singleton's layout, define getters on existing
 * bound classes for any fields added in the reloaded schema so page code can read them without a full page reload.
 */
export function refreshSimulatedBindings(
    host: SimulatedHost,
    schemaTypes: readonly { readonly name: string; readonly fields: readonly { readonly name: string }[] }[],
): void {
    for (const { type, info } of boundClasses) {
        if (!host.matchesGame(info.game)) continue;
        const compSchema = schemaTypes.find(t => t.name === info.component.name);
        if (compSchema) {
            const proto = type.prototype as Record<string, unknown>;
            for (const f of compSchema.fields) {
                if (f.name.startsWith("_")) continue;
                if (f.name in proto) continue;
                const purrName = f.name;
                Object.defineProperty(proto, purrName, {
                    configurable: true,
                    get(this: Simulated) { return this[HOST].pageValue(this[HOST].valuesOf(this[ENTITY], info.component)?.[purrName]); },
                    set(this: Simulated, _: unknown) { throw pageWrites(this, purrName); },
                });
            }
        }
        const staticsName = info.statics?.name ?? `${info.name}Statics`;
        const staticsSchema = schemaTypes.find(t => t.name === staticsName);
        if (staticsSchema) {
            for (const f of staticsSchema.fields) {
                if (f.name.startsWith("_")) continue;
                if (f.name in type) continue;
                const purrName = f.name;
                Object.defineProperty(type, purrName, {
                    configurable: true,
                    get() {
                        const active = hosts.find(h => h.matchesGame(info.game));
                        const val = active ? active.singleValuesByName(staticsName)?.[purrName] : undefined;
                        return val !== undefined ? active!.pageValue(val) : undefined;
                    },
                    set(_: unknown) {
                        throw new PurrError("PWB0015", `the page set ${info.name}.${purrName}, which is the match's: change it in ` +
                            "simulated code, as a @command method the page calls");
                    },
                });
            }
        }
    }
}
