import type { Chunk } from "./chunks.js";
import { Quat, Vec2, Vec3, type f32, type i32 } from "./math.js";
import type { Component, Command, Entity, Game, Singleton } from "./types.js";
declare const playerBrand: unique symbol;
/** One of the match's players (1 on), as the match keeps it; `noPlayer` (0) is none. */
export type PlayerID = number & {
    readonly [playerBrand]: true;
};
/** No player: an entity no player owns, the server. */
export declare const noPlayer: PlayerID;
/**
 * A command's last parameter, `sender: Sender` (or `sender?: Sender` when called directly from the page): the player
 * who sent it, which the match is handed. A command either takes a `Sender` or is marked `@withOwnership`.
 */
export type Sender = PlayerID;
/** The match's clock, waits, and match-wide events, in simulated code. */
export declare const Match: {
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
};
/** The match's moments a method hears with `@on(Events.X)`. */
export declare namespace Events {
    /** The match began: before any player joined. Heard by a static method (`@on(Events.Started) static start()`). */
    class Started {
        private readonly started;
    }
    /** The entity was made, and the rest made with it may not be set up yet. */
    class EarlySpawned {
        private readonly early;
    }
    /** The entity was made, after every EarlySpawned of what was made with it. */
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
    }
    /** A player left the match. */
    class PlayerLeft {
        readonly player: PlayerID;
    }
    /**
     * This machine starts showing the entity: it was made, or this machine joined late, or a rollback brought it back.
     * Heard by `@on(Events.Shown) @local shown()`.
     */
    class Shown {
        private readonly shown;
    }
    /** This machine stops showing the entity: it was destroyed, or a rollback took it back. `@on(Events.Hidden) @local`. */
    class Hidden {
        private readonly hidden;
    }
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
    /** Where it is on the game's element, in pixels from its bottom left (`y` increases upward). */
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
export declare abstract class Input {
    /** Reads this tick's devices into the fields. Runs on the player's own machine. */
    abstract sample(devices: Devices): void;
}
/** A method that runs in each tick of the match, on every machine, for each matching entity, or once for a static method without components. */
export declare function simulate(_method: Function, _context: ClassMethodDecoratorContext): void;
/** A method that runs when the match hears `event`: static methods can select entities by component. */
export declare function on<E>(_event: abstract new (...args: never[]) => E): <First extends E | Simulated | PhysicsComponent>(method: (this: never, first: First, ...components: never[]) => void, context: ClassMethodDecoratorContext) => void;
/**
 * A method that runs when `field` on this simulated class changes value.
 * Takes `()`, `(newValue)`, or `(oldValue, newValue)`.
 * Add `@local` (and optionally `@verified`) to run on this machine instead of in the match.
 */
export declare function onChanged(_field: string): (method: Function, context: ClassMethodDecoratorContext) => void;
/**
 * A player's action, which the page calls on an entity (`runner.goTo(at)`): sent to the server and run in the match's
 * tick on every machine. Takes `sender: Sender` (or `sender?: Sender`) or is marked `@withOwnership`.
 */
export declare function command(_method: Function, _context: ClassMethodDecoratorContext): void;
/** With `@command`: only the player who owns the entity may send this command. */
export declare function withOwnership(_method: Function, _context: ClassMethodDecoratorContext): void;
/** Instance views receive the model. Static views receive matching components once per entity each frame. */
export declare function view(_method: Function, _context: ClassMethodDecoratorContext): void;
/**
 * This machine's alone. On a field: never in the match, sent, rolled back or hashed; a view may write it. On a method
 * marked `@on(...)`: it runs on this machine as it hears the event (`@on(Hit) @local flash(hit: Hit)`), to show it.
 */
export declare function local(_member: undefined | Function, _context: ClassFieldDecoratorContext | ClassMethodDecoratorContext): void;
/** Ease prediction corrections on a number, Vec2 or Vec3 in views. Simulation reads stay exact. */
export declare function position(_member: undefined, _context: ClassFieldDecoratorContext): void;
/** Ease corrections and interpolate along the shortest arc on a Quat or an angle in radians. */
export declare function rotation(_member: undefined, _context: ClassFieldDecoratorContext): void;
/**
 * With `@on(...) @local`: the method hears the event once the server confirmed the tick it happened in, never a
 * prediction a rollback takes back (`@on(Died) @local @verified showDeath(d: Died)`).
 */
export declare function verified(_method: Function, _context: ClassMethodDecoratorContext): void;
declare const stageBrand: unique symbol;
/** A part of the tick that `@before` and `@after` name: `Stages.Tick`. */
export interface Stage {
    readonly [stageBrand]: true;
}
/** The tick's parts, which `@before(Stages.Tick)` and `@after(Stages.Tick)` order a method against. */
export declare namespace Stages {
    /** Every @simulate method: `@before(Stages.Tick)` runs before all of them, `@after(Stages.Tick)` after. */
    const Tick: Stage;
    /** The physics step (Box3D or Box2D): `@before(Stages.Physics)` runs before it, `@after(Stages.Physics)` after. */
    const Physics: Stage;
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
export declare function after(..._what: readonly OrderTarget[]): (method: Function, context: ClassMethodDecoratorContext) => void;
/** The method runs before each it names, as `@after` says. */
export declare function before(..._what: readonly OrderTarget[]): (method: Function, context: ClassMethodDecoratorContext) => void;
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
export declare function View(show: () => void): void;
export declare function View(options: ViewOptions, show: () => void): void;
/**
 * Something that happened in the match, which code hears with `@on(Hit)`: a class that extends MatchEvent, its fields
 * what it carries. Simulated code sends it (`target.send(Hit, { damage: 2 })`, or `Match.send(Hit, { ... })` to the
 * whole match), and each machine shows it with an `@on(Hit) @local` method.
 */
export declare abstract class MatchEvent {
    constructor();
}
/** What an event is sent with: its fields. */
export type EventValues<E> = Partial<{
    -readonly [K in keyof E as E[K] extends Function ? never : K]: E[K];
}>;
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
export type FieldsOf<T> = {
    -readonly [K in keyof T as K extends keyof Simulated ? never : T[K] extends Function ? never : K]: T[K];
};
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
    readonly commands: Readonly<Record<string, {
        readonly command: Command;
        readonly values: Readonly<Record<string, string>>;
    }>>;
    readonly views: readonly string[];
    readonly staticViews?: readonly {
        readonly method: string;
        readonly components: readonly string[];
    }[];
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
    localPlaceOf(entity: object): {
        localPosition: Vec3;
        localRotation: Quat;
        localScale: Vec3;
    } | undefined;
    placeOf(entity: object): {
        position: Vec3;
        rotation: Quat;
    } | undefined;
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
export declare const PHYSICS_COMPONENT: unique symbol;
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
export type SlotOverride<S> = S extends abstract new () => infer T ? Partial<FieldsOf<T>> : S extends PhysicsComponent<infer O> ? O : Record<string, unknown>;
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
    readonly views: readonly {
        readonly simulated: abstract new () => Simulated;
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
 * One of the match's kinds of entity. Its fields are the match's state: the same on every machine, rolled back and
 * hashed. Methods marked `@simulate`, `@on(...)` and `@command` run in the match; `@view` methods and `@local` fields
 * are this machine's. On the page, an object of the class is one of the match's entities (`sim.entities(Runner)`), its
 * fields read as the last frame showed them.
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
    /** Where it is. In simulated code it's set (`this.position = ...`); on the page it's where the last frame showed it. */
    get position(): Vec3;
    set position(_: Vec3);
    /** How it's turned. */
    get rotation(): Quat;
    set rotation(_: Quat);
    /** The player who owns it, `noPlayer` for none. */
    get owner(): PlayerID;
    /** It's this machine's player's. */
    get isOwner(): boolean;
    /** It was in the last frame: false once it's destroyed. */
    get alive(): boolean;
    /** @internal Simulation's Entity: never a local entity. */
    get local(): boolean;
    /** Sends it `event`, heard at the end of the tick by its class's `@on(...)` methods. Simulated code's. */
    send<E extends MatchEvent>(_event: abstract new () => E, _values?: EventValues<E>): void;
    /** Gives ownership of this entity to `player`, at the end of the tick. Simulated code's. */
    giveOwnership(_player: PlayerID): void;
    /** Removes ownership of this entity, at the end of the tick. Simulated code's. */
    removeOwnership(): void;
    /** Cuts view interpolation and correction smoothing for this entity on this tick (teleports, respawns). Simulated code's. */
    snap(): void;
    /** Destroys it, at the end of the tick. Simulated code's. */
    destroy(): void;
    /** Makes one in the match, at the end of the tick, with these fields and place. Simulated code's. */
    static spawn<T extends Simulated>(this: abstract new () => T, _values?: SpawnValues<T>): T;
    /** Every one of this class in the match. Simulated code's; the page reads `sim.entities(Runner)`. */
    static findAll<T extends Simulated>(this: abstract new () => T): T[];
}
/** @internal The class's info, or a refusal that says why it has none. */
export declare function simulatedInfo(type: unknown, asking: string): SimulatedInfo | null;
/** @internal The object of `type` that stands for `entity` on `host`'s page: made once an entity. */
export declare function simulatedObject<T extends Simulated>(type: abstract new () => T, entity: object, host: SimulatedHost): T;
/** @internal The entity an object of a simulated class or defined entity stands for, or undefined for anything else. */
export declare function entityOfObject(value: unknown): object | undefined;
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
/** @internal Live page view of a physics Body component, normalizing `BodyType` and reading `CollisionFilter` if present. */
export declare function bodyView(host: SimulatedHost, entity: object, componentName: string, dim: "3d" | "2d"): Record<string, unknown>;
/** @internal The live object of a `defineEntity` bundle that stands for `entity` on `host`'s page. */
export declare function definedEntityObject<D extends EntityDefinition>(info: DefinedEntityInfo, entity: object, host: SimulatedHost): EntityInstance<D>;
/** @internal The classes bound so far, which the page's simulation hears events for. */
export declare const boundClasses: {
    readonly type: abstract new () => Simulated;
    readonly info: SimulatedInfo;
}[];
/** @internal The event classes bound so far, by their name in the game. */
export declare const boundEvents: Map<string, {
    readonly type: Function;
    readonly info: EventInfo;
}>;
/** @internal What @purrnet/vite's build adds after an event class: binds it to its name in the game. */
export declare function bindEvent(type: abstract new () => MatchEvent, info: EventInfo): void;
/** @internal An event as the page's handler is handed it: an object of its class, its fields as the game sent them. */
export declare function eventObject(type: Function, values: Readonly<Record<string, unknown>>): MatchEvent;
/** @internal The running simulations, which a class's statics read. */
export declare function hostStarted(host: SimulatedHost): void;
export declare function hostStopped(host: SimulatedHost): void;
/**
 * @internal What @purrnet/vite's build adds after a simulated class: binds it to its component, singleton and commands
 * in the game's module, so the page reads its fields from the match and its commands are sent.
 */
export declare function bindSimulated(type: abstract new () => Simulated, info: SimulatedInfo): void;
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