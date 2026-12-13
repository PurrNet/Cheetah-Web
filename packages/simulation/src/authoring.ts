// What simulated TypeScript is written with (notes/three/typescript.md): a class that extends Simulated is one of the
// match's kinds of entity. Its fields are the match's state, its marked methods run in the match's ticks (lowered to
// Purr by @purrnet/vite), and on the page an object of the class is one entity of the match, its fields read live.

import type { Chunk } from "./chunks.js";
import { described, PurrError } from "./errors.js";
import { Quat, Vec2, Vec3, type f32, type i32 } from "./math.js";
import type { Component, Command, Entity, Game, Singleton } from "./types.js";

declare const playerBrand: unique symbol;

/** A player's number in the match, from 1. `noPlayer` (0) means none. */
export type PlayerID = number & { readonly [playerBrand]: true };

/** No player. The owner of an entity that belongs to the server. */
export const noPlayer = 0 as PlayerID;

/**
 * The player who sent a command, as its last parameter: `sender: Sender`, or `sender?: Sender` when the page calls it.
 * A command needs either this or `@withOwnership`.
 */
export type Sender = PlayerID;

/** The match's clock, waits and match-wide events. Only in simulated code. */
export const Match: {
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
    /** Unscaled length of this tick in seconds. Only in a match that sets `Match.timeScale`. */
    readonly unscaledDeltaTime: f32;
    /** Unscaled seconds since the match started. Only in a match that sets `Match.timeScale`. */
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
} = Object.freeze({
    send<E extends MatchEvent>(_event: abstract new () => E, _values?: EventValues<E>): void {
        throw simulatedOnly("Match.send(...)");
    },
    get deltaTime(): never { throw simulatedOnly("Match.deltaTime", "Read it in a simulated method."); },
    get fixedDeltaTime(): never { throw simulatedOnly("Match.fixedDeltaTime", "Read it in a simulated method."); },
    get time(): never { throw simulatedOnly("Match.time", "Read it in a simulated method."); },
    get fixedTime(): never { throw simulatedOnly("Match.fixedTime", "Read it in a simulated method."); },
    get unscaledDeltaTime(): never { throw simulatedOnly("Match.unscaledDeltaTime", "Read it in a simulated method."); },
    get unscaledTime(): never { throw simulatedOnly("Match.unscaledTime", "Read it in a simulated method."); },
    get timeScale(): never { throw simulatedOnly("Match.timeScale", "Read it in a simulated method."); },
    set timeScale(_value: f32) { throw simulatedOnly("Match.timeScale", "Set it in a simulated method."); },
    get tick(): never { throw simulatedOnly("Match.tick", "Read it in a simulated method."); },
    get dt(): never { throw simulatedOnly("Match.dt", "Read it in a simulated method."); },
    get t(): never { throw simulatedOnly("Match.t", "Read it in a simulated method."); },
    wait(_seconds: f32): Promise<void> { throw simulatedOnly("Match.wait(...)", "Await it in an async simulated method."); },
    nextTick(): Promise<void> { throw simulatedOnly("Match.nextTick()", "Await it in an async simulated method."); },
});

/** Built-in events to hear with `@on(Events.X)`. */
export namespace Events {
    /** The match started, before any player joined. Needs a static method: `@on(Events.Started) static start()`. */
    export class Started { private declare readonly started: never; }
    /** The entity spawned. Others spawned with it may not be ready yet. */
    export class EarlySpawned { private declare readonly early: never; }
    /** The entity spawned, after `EarlySpawned` ran on everything spawned with it. */
    export class Spawned { private declare readonly spawned: never; }
    /** The entity is being destroyed. */
    export class Destroyed { private declare readonly destroyed: never; }
    /** A player joined the match. */
    export class PlayerJoined { declare readonly player: PlayerID; }
    /** A player left the match. */
    export class PlayerLeft { declare readonly player: PlayerID; }
    /**
     * This machine started showing the entity, because it spawned, this machine joined late or a rollback brought it back.
     * Use it with `@local`: `@on(Events.Shown) @local shown()`.
     */
    export class Shown { private declare readonly shown: never; }
    /** This machine stopped showing the entity, because it was destroyed or rolled back. Use it with `@local`. */
    export class Hidden { private declare readonly hidden: never; }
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
    /** Position on the game's element in pixels, from the bottom left (`y` goes up). */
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
    /** True when the pointer is a touch. */
    readonly touch: boolean;
}

/** The player's devices, read in an input's `sample`. */
export interface Devices {
    readonly keyboard: Keyboard;
    readonly mouse: Mouse;
    readonly gamepad: Gamepad;
    readonly pointer: Pointer;
}

/**
 * A player's input. `sample` fills its fields from the player's devices each tick, on their machine. A method like
 * `@simulate run(controls: Controls)` gets the input of the entity's owner.
 */
export abstract class Input {
    /** Reads this tick's devices into the fields. Runs on the player's own machine. */
    abstract sample(devices: Devices): void;
}

/** Runs every tick on every machine, for each matching entity. A static method without component parameters runs once. */
export function simulate(_method: Function, _context: ClassMethodDecoratorContext): void {}

/** Runs when the match hears `event`. Static methods can pick entities with component parameters. */
export function on<E>(_event: abstract new (...args: never[]) => E):
    <First extends E | Simulated | PhysicsComponent>(
        method: (this: never, first: First, ...components: never[]) => void,
        context: ClassMethodDecoratorContext,
    ) => void {
    return () => {};
}

/**
 * Runs when `field` changes. Takes `()`, `(newValue)` or `(oldValue, newValue)`.
 * Add `@local` to run on this machine only, and `@verified` to wait for the server.
 */
export function onChanged(_field: string):
    (method: Function, context: ClassMethodDecoratorContext) => void {
    return () => {};
}

/**
 * An action the page calls on an entity, like `runner.goTo(at)`. It's sent to the server and runs in the match on every
 * machine. Needs `sender: Sender`, `sender?: Sender` or `@withOwnership`.
 */
export function command(_method: Function, _context: ClassMethodDecoratorContext): void {}

/** With `@command`: only the entity's owner may send it. */
export function withOwnership(_method: Function, _context: ClassMethodDecoratorContext): void {}

/** Runs every frame on this machine. Instance methods get the entity's model. Static methods get matching components. */
export function view(_method: Function, _context: ClassMethodDecoratorContext): void {}

/**
 * Only on this machine. A `@local` field is never sent, rolled back or hashed. With `@on(...)`, the method runs on this
 * machine when it hears the event: `@on(Hit) @local flash(hit: Hit)`.
 */
export function local(_member: undefined | Function, _context: ClassFieldDecoratorContext | ClassMethodDecoratorContext): void {}

/** Smooths prediction corrections on a number, Vec2 or Vec3 in views. Simulated code still reads the exact value. */
export function position(_member: undefined, _context: ClassFieldDecoratorContext): void {}

/** Smooths corrections on a Quat or an angle in radians in views, turning the short way. */
export function rotation(_member: undefined, _context: ClassFieldDecoratorContext): void {}

/**
 * With `@on(...) @local`: waits until the server confirms the event, so it never runs for a wrong prediction.
 * `@on(Died) @local @verified showDeath(d: Died)`
 */
export function verified(_method: Function, _context: ClassMethodDecoratorContext): void {}

declare const stageBrand: unique symbol;

/** A part of the tick to use with `@before` and `@after`, like `Stages.Tick`. */
export interface Stage { readonly [stageBrand]: true }

/** Parts of the tick to use with `@before` and `@after`. */
export namespace Stages {
    /** All @simulate methods. `@before(Stages.Tick)` runs before them and `@after(Stages.Tick)` after. */
    export const Tick = Object.freeze({}) as Stage;
    /** The physics step. `@before(Stages.Physics)` runs before it and `@after(Stages.Physics)` after. */
    export const Physics = Object.freeze({}) as Stage;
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
export function after(..._what: readonly OrderTarget[]): (method: Function, context: ClassMethodDecoratorContext) => void {
    return () => {};
}

/** Runs this method before others in the tick. Takes the same targets as `@after`. */
export function before(..._what: readonly OrderTarget[]): (method: Function, context: ClassMethodDecoratorContext) => void {
    return () => {};
}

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
export function View(show: () => void): void;
export function View(options: ViewOptions, show: () => void): void;
export function View(_first: (() => void) | ViewOptions, _second?: () => void): void {
    throw simulatedOnly("View(() => ...)", "Page code can call the function directly.");
}

/**
 * An event in the match. Extend it and add fields for its values. Simulated code sends it with
 * `target.send(Hit, { damage: 2 })` or `Match.send(Hit, { ... })`. Handle it with `@on(Hit)` in the match, or
 * `@on(Hit) @local` to show it on each machine.
 */
export abstract class MatchEvent {
    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "An event";
            throw new PurrError("PWB0015", `${name} is an event, so only simulated code can send it: Match.send(${name}, { ... }). ` +
                `To show it on the page, use @on(${name}) @local.`);
        }
    }
}

/** The values to send an event with. */
export type EventValues<E> = Partial<{ -readonly [K in keyof E as E[K] extends Function ? never : K]: E[K] }>;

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
    /** A value as the page reads it. Entities become objects of their simulated class. */
    pageValue(value: unknown): unknown;
    /** The page's object for an entity and class. */
    simulatedFor<T extends Simulated>(type: abstract new () => T, entity: object): T;
}

/** @internal Tag for built-in physics component instances used inside `defineEntity({ ... })`. */
export const PHYSICS_COMPONENT: unique symbol = Symbol("purr.physicsComponent");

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
export type EntitySlot = (abstract new () => Simulated) | PhysicsComponent;

/** The named components of an entity in `defineEntity({ ... })`. */
export type EntityDefinition = Record<string, EntitySlot>;

/** A component's type on an entity instance. */
export type ResolvedSlot<S> = S extends abstract new () => infer T ? T : S;

/** The fields `spawn` can set on one component. */
export type SlotOverride<S> =
    S extends abstract new () => infer T ? Partial<FieldsOf<T>>
    : S extends PhysicsComponent<infer O> ? O
    : Record<string, unknown>;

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
 * Base class for the match's entities. Its fields are match state: the same on every machine, rolled back and hashed.
 * `@simulate`, `@on(...)` and `@command` methods run in the match. `@view` methods and `@local` fields are only on this
 * machine. The page gets its objects from `sim.entities(Runner)`, with fields as of the last frame.
 */
export abstract class Simulated {
    /** @internal */
    declare readonly [ENTITY]: object;
    /** @internal */
    declare readonly [HOST]: SimulatedHost;

    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "A simulated class";
            throw new PurrError("PWB0015", `${name} is an entity, so it can't be made with new. Use ${name}.spawn({ ... }) in simulated code, ` +
                `and sim.entities(${name}) on the page.`);
        }
    }

    get parent(): Simulated | Entity | null { return this[HOST].parentOf(this[ENTITY]); }
    setParent(_parent: Simulated | Entity | null, _worldPositionStays = true): void {
        throw simulatedOnly("setParent(...)");
    }

    get localPosition(): Vec3 { return this[HOST].localPlaceOf(this[ENTITY])?.localPosition ?? Vec3.zero; }
    set localPosition(_: Vec3) { throw pageWrites(this, "localPosition"); }

    get localRotation(): Quat { return this[HOST].localPlaceOf(this[ENTITY])?.localRotation ?? Quat.identity; }
    set localRotation(_: Quat) { throw pageWrites(this, "localRotation"); }

    get localScale(): Vec3 { return this[HOST].localPlaceOf(this[ENTITY])?.localScale ?? Vec3.one; }
    set localScale(_: Vec3) { throw pageWrites(this, "localScale"); }

    /** World position. Set it in simulated code (`this.position = ...`). The page reads the last frame's. */
    get position(): Vec3 { return this[HOST].placeOf(this[ENTITY])?.position ?? Vec3.zero; }
    set position(_: Vec3) { throw pageWrites(this, "position"); }

    /** World rotation. Set it in simulated code. */
    get rotation(): Quat { return this[HOST].placeOf(this[ENTITY])?.rotation ?? Quat.identity; }
    set rotation(_: Quat) { throw pageWrites(this, "rotation"); }

    /** The player who owns it, or `noPlayer`. */
    get owner(): PlayerID { return this[HOST].ownerOf(this[ENTITY]) as PlayerID; }

    /** True if this machine's player owns it. */
    get isOwner(): boolean { return this[HOST].isOwner(this[ENTITY]); }

    /** False once it's destroyed. */
    get alive(): boolean { return this[HOST].isAlive(this[ENTITY]); }

    /** @internal Simulation's Entity: never a local entity. */
    get local(): boolean { return false; }

    /** Sends it `event`. Its class's `@on(...)` methods run at the end of the tick. Only in simulated code. */
    send<E extends MatchEvent>(_event: abstract new () => E, _values?: EventValues<E>): void {
        throw simulatedOnly(`${nameOf(this.constructor)}.send(...)`);
    }

    /** Makes `player` the owner at the end of the tick. Only in simulated code. */
    giveOwnership(_player: PlayerID): void {
        throw simulatedOnly(`${nameOf(this.constructor)}.giveOwnership(...)`);
    }

    /** Removes its owner at the end of the tick. Only in simulated code. */
    removeOwnership(): void {
        throw simulatedOnly(`${nameOf(this.constructor)}.removeOwnership()`);
    }

    /** Skips view smoothing for this tick, for teleports and respawns. Only in simulated code. */
    snap(): void {
        throw simulatedOnly(`${nameOf(this.constructor)}.snap()`);
    }

    /** Destroys it at the end of the tick. Only in simulated code. */
    destroy(): void { throw simulatedOnly(`${nameOf(this.constructor)}.destroy()`); }

    /** Spawns one at the end of the tick with these fields. Only in simulated code. */
    static spawn<T extends Simulated>(this: abstract new () => T, _values?: SpawnValues<T>): T {
        throw simulatedOnly(`${nameOf(this)}.spawn(...)`);
    }

    /** Every entity of this class. Only in simulated code. The page uses `sim.entities(Runner)`. */
    static findAll<T extends Simulated>(this: abstract new () => T): T[] {
        throw simulatedOnly(`${nameOf(this)}.findAll()`, `On the page, use sim.entities(${nameOf(this)}).`);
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

function simulatedOnly(what: string, fix = "Send a @command from the page instead."): PurrError {
    return new PurrError("PWB0015", `${what} only works in simulated code. ${fix}`);
}

function pageWrites(object: Simulated, field: string): PurrError {
    const name = nameOf(object.constructor);
    return new PurrError("PWB0015", `The page can't set ${name}'s ${field}. Change it in a @command method the page calls.` +
        (/osition|otation|Scale/.test(field) ? " To move only the model, move a child of it." : ""));
}

/** @internal The class's info, or a refusal that says why it has none. */
export function simulatedInfo(type: unknown, asking: string): SimulatedInfo | null {
    if (typeof type !== "function" || !(type.prototype instanceof Simulated)) return null;
    const info = (type as unknown as { [SIMULATED]?: SimulatedInfo })[SIMULATED];
    if (!info) {
        throw new PurrError("PWB0016", `${asking}: ${type.name} isn't part of the built game. Add purr() from @purrnet/vite to vite.config, ` +
            "and include its file in tsconfig.json.");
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
 * Declares an entity made of components: `Simulated` classes and physics components like `Physics3D.Body`. Declare it at
 * the top level of a module:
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
            throw simulatedOnly(`${info?.name ?? "Entity"}.spawn(...)`);
        },
        findAll(): EntityInstance<D>[] {
            const info = (def as unknown as { [DEFINED_ENTITY]?: DefinedEntityInfo })[DEFINED_ENTITY];
            const name = info?.name ?? "Entity";
            throw simulatedOnly(`${name}.findAll()`, `On the page, use sim.entities(${name}).`);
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
        throw new PurrError("PWB0016", `${asking}: this defineEntity isn't part of the built game. Add purr() from @purrnet/vite to vite.config, ` +
            "and include its file in tsconfig.json.");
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
        setParent(): never { throw simulatedOnly("setParent(...)"); },
        get localPosition(): Vec3 { return host.localPlaceOf(entity)?.localPosition ?? Vec3.zero; },
        get localRotation(): Quat { return host.localPlaceOf(entity)?.localRotation ?? Quat.identity; },
        get localScale(): Vec3 { return host.localPlaceOf(entity)?.localScale ?? Vec3.one; },
        get position(): Vec3 { return host.placeOf(entity)?.position ?? Vec3.zero; },
        get rotation(): Quat { return host.placeOf(entity)?.rotation ?? Quat.identity; },
        get owner(): PlayerID { return host.ownerOf(entity) as PlayerID; },
        get isOwner(): boolean { return host.isOwner(entity); },
        get alive(): boolean { return host.isAlive(entity); },
        get local(): boolean { return false; },
        send(): never { throw simulatedOnly(`${info.name}.send(...)`); },
        giveOwnership(): never { throw simulatedOnly(`${info.name}.giveOwnership(...)`); },
        removeOwnership(): never { throw simulatedOnly(`${info.name}.removeOwnership()`); },
        snap(): never { throw simulatedOnly(`${info.name}.snap()`); },
        destroy(): never { throw simulatedOnly(`${info.name}.destroy()`); },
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
                throw new PurrError("PWB0015", `The page can't set ${info.name}.${field}. Change it in a @command method the page calls.`);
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
                    throw new PurrError("PWB0013", `${info.name}.${name} must be called on an entity from sim.entities(${info.name}), not ${described(this)}`);
                }
                if (given.length > values.length) {
                    throw new PurrError("PWB0013", `${info.name}.${name} takes ${values.length ? values.join(", ") : "nothing"}, not ${given.length} values. ` +
                        "The match fills in Sender and component parameters. Mark them optional, like `sender?: Sender`, to leave them out.");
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
                        throw new PurrError("PWB0015", `The page can't set ${info.name}.${purrName}. Change it in a @command method the page calls.`);
                    },
                });
            }
        }
    }
}
