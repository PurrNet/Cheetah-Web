// What simulated TypeScript is written with (notes/three/typescript.md): a class that extends Simulated is one of the
// match's kinds of entity. Its fields are the match's state, its marked methods run in the match's ticks (lowered to
// Purr by @purrnet/vite), and on the page an object of the class is one entity of the match, its fields read live.

import { described, PurrError } from "./errors.js";
import { Quat, Vec3, type f32 } from "./math.js";
import type { Component, Command, Game, Singleton } from "./types.js";

declare const playerBrand: unique symbol;

/** One of the match's players (1 on), as the match keeps it; `noPlayer` (0) is none. */
export type PlayerID = number & { readonly [playerBrand]: true };

/** No player: an entity no player owns, the server. */
export const noPlayer = 0 as PlayerID;

/**
 * A command's last parameter, `sender?: Sender`: the player who sent it, which the match is handed. The page calls the
 * command without it (`runner.goTo(at)`).
 */
export type Sender = PlayerID;

/** The tick's time, in simulated code. */
export const Time: { readonly deltaTime: f32; readonly tick: number } = Object.freeze({
    get deltaTime(): never { throw simulatedOnly("Time.deltaTime", "the length of a tick, read in simulated code"); },
    get tick(): never { throw simulatedOnly("Time.tick", "the match's tick, read in simulated code"); },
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
    /** Where it is on the game's element, in pixels from its top left. */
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

/** A method that runs in each tick of the match, on every machine, for each entity of its class (or once, if static). */
export function simulate(_method: Function, _context: ClassMethodDecoratorContext): void {}

/** A method that runs when the match hears `event`: for each entity of its class, or once if the method is static. */
export function on<E>(_event: abstract new (...args: never[]) => E):
    (method: (this: never, event: E) => void, context: ClassMethodDecoratorContext) => void {
    return () => {};
}

/**
 * A player's action, which the page calls on an entity (`runner.goTo(at)`): sent to the server and run in the match's
 * tick on every machine. Its last parameter is `sender?: Sender`, who sent it.
 */
export function command(_method: Function, _context: ClassMethodDecoratorContext): void {}

/** This machine's code, each frame, for each entity of its class the page shows: handed its model. */
export function view(_method: Function, _context: ClassMethodDecoratorContext): void {}

/**
 * This machine's alone. On a field: never in the match, sent, rolled back or hashed; a view may write it. On a method
 * marked `@on(...)`: it runs on this machine as it hears the event (`@on(Hit) @local flash(hit: Hit)`), to show it.
 */
export function local(_member: undefined | Function, _context: ClassFieldDecoratorContext | ClassMethodDecoratorContext): void {}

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
 * once the tick has run there, as predicted (with `{ verified: true }`, once the server confirmed the tick). What it
 * reads of the match (`this.hp`, a local) is copied at that line.
 */
export function View(_show: () => void, _options?: ViewOptions): void {
    throw simulatedOnly("View(() => ...)", "a line of simulated code that this machine shows");
}

/**
 * Something that happened in the match, which code hears with `@on(Hit)`: a class that extends MatchEvent, its fields
 * what it carries. Simulated code sends it (`target.send(Hit, { damage: 2 })`, or `Hit.send({ ... })` to the whole
 * match), and each machine shows it with an `@on(Hit) @local` method.
 */
export abstract class MatchEvent {
    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "An event";
            throw new PurrError("PWB0015", `${name} is one of the match's events, which simulated code sends ` +
                `(target.send(${name}, { ... })); the page hears it in an @on(${name}) @local method`);
        }
    }

    /** Sends it to the whole match: heard by static `@on` methods, and by those that take no entity. Simulated code's. */
    static send<E extends MatchEvent>(this: abstract new () => E, _values?: EventValues<E>): void {
        throw simulatedOnly(`${nameOf(this)}.send(...)`, "a change to the match");
    }
}

/** What an event is sent with: its fields. */
export type EventValues<E> = Partial<{ -readonly [K in keyof E as E[K] extends Function ? never : K]: E[K] }>;

/** What a simulated class's static `spawn` takes: its fields, and where it is and who owns it. */
export type SpawnValues<T> = Partial<FieldsOf<T>> & {
    readonly position?: Vec3;
    readonly rotation?: Quat;
    readonly owner?: PlayerID;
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
    /** Its `@on(...) @local` methods: the event's name in the game, and whether the method is static. */
    readonly heard: readonly HeardInfo[];
    /** Its `View(() => ...)`s: each one's event in the game, and the method the build made of it. */
    readonly shown: readonly HeardInfo[];
}

/** @internal One method of the page's that hears an event of the game's. */
export interface HeardInfo {
    readonly event: string;
    readonly method: string;
    readonly isStatic: boolean;
    /** Heard once the server confirmed the tick (the verified record), not as predicted. */
    readonly verified: boolean;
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
    valuesOf(entity: object, component: Component): Record<string, unknown> | undefined;
    singleValues(singleton: Singleton): Record<string, unknown> | undefined;
    placeOf(entity: object): { position: Vec3; rotation: Quat } | undefined;
    ownerOf(entity: object): number;
    isMine(entity: object): boolean;
    isAlive(entity: object): boolean;
    sendCommand(command: Command, values: Record<string, unknown>, entity: object): void;
    /** A value as the page has it: one of the match's entities is the object of its simulated class. */
    pageValue(value: unknown): unknown;
}

/** @internal */
export const SIMULATED: unique symbol = Symbol("purr.simulated");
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

    /** Where it is. In simulated code it's set (`this.position = ...`); on the page it's where the last frame showed it. */
    get position(): Vec3 { return this[HOST].placeOf(this[ENTITY])?.position ?? Vec3.zero; }
    set position(_: Vec3) { throw pageWrites(this, "position"); }

    /** How it's turned. */
    get rotation(): Quat { return this[HOST].placeOf(this[ENTITY])?.rotation ?? Quat.identity; }
    set rotation(_: Quat) { throw pageWrites(this, "rotation"); }

    /** The player who owns it, `noPlayer` for none. */
    get owner(): PlayerID { return this[HOST].ownerOf(this[ENTITY]) as PlayerID; }

    /** It's this machine's player's. */
    get mine(): boolean { return this[HOST].isMine(this[ENTITY]); }

    /** It was in the last frame: false once it's destroyed. */
    get alive(): boolean { return this[HOST].isAlive(this[ENTITY]); }

    /** @internal Simulation's Entity: never a local entity. */
    get local(): boolean { return false; }

    /** Sends it `event`, heard at the end of the tick by its class's `@on(...)` methods. Simulated code's. */
    send<E extends MatchEvent>(_event: abstract new () => E, _values?: EventValues<E>): void {
        throw simulatedOnly(`${nameOf(this.constructor)}.send(...)`, "a change to the match");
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

/** @internal The entity an object of a simulated class stands for, or undefined for anything else. */
export function entityOfObject(value: unknown): object | undefined {
    return value instanceof Simulated ? value[ENTITY] : undefined;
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
        Object.defineProperty(type, field, {
            configurable: true,
            get() {
                const host = hosts.find(h => h.game === info.game || h.game.typesHash === info.game.typesHash);
                return host && info.statics ? host.pageValue(host.singleValues(info.statics)?.[purr]) : undefined;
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
                        `, and was given ${given.length} values: the sender is the match's to say, not the page's`);
                }
                const sent: Record<string, unknown> = {};
                sentAs.forEach((value, i) => { if (given[i] !== undefined) sent[value] = given[i]; });
                this[HOST].sendCommand(command, sent, this[ENTITY]);
            },
        });
    }
}
