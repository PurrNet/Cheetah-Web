// What simulated TypeScript is written with (notes/three/typescript.md): a class that extends Simulated is one of the
// match's kinds of entity. Its fields are the match's state, its marked methods run in the match's ticks (lowered to
// Purr by @purrnet/vite), and on the page an object of the class is one entity of the match, its fields read live.
import { described, PurrError } from "./errors.js";
import { Quat, Vec3 } from "./math.js";
/** No player: an entity no player owns, the server. */
export const noPlayer = 0;
/** The tick's time, in simulated code. */
export const Time = Object.freeze({
    get deltaTime() { throw simulatedOnly("Time.deltaTime", "the length of a tick, read in simulated code"); },
    get tick() { throw simulatedOnly("Time.tick", "the match's tick, read in simulated code"); },
});
/** The match's moments a method hears with `@on(Events.X)`. */
export var Events;
(function (Events) {
    /** The match began: before any player joined. Heard by a static method (`@on(Events.Started) static start()`). */
    class Started {
    }
    Events.Started = Started;
    /** The entity was made, and the rest made with it may not be set up yet. */
    class EarlySpawned {
    }
    Events.EarlySpawned = EarlySpawned;
    /** The entity was made, after every EarlySpawned of what was made with it. */
    class Spawned {
    }
    Events.Spawned = Spawned;
    /** The entity is being destroyed. */
    class Destroyed {
    }
    Events.Destroyed = Destroyed;
    /** A player joined the match. */
    class PlayerJoined {
    }
    Events.PlayerJoined = PlayerJoined;
    /** A player left the match. */
    class PlayerLeft {
    }
    Events.PlayerLeft = PlayerLeft;
    /**
     * This machine starts showing the entity: it was made, or this machine joined late, or a rollback brought it back.
     * Heard by `@on(Events.Shown) @local shown()`.
     */
    class Shown {
    }
    Events.Shown = Shown;
    /** This machine stops showing the entity: it was destroyed, or a rollback took it back. `@on(Events.Hidden) @local`. */
    class Hidden {
    }
    Events.Hidden = Hidden;
})(Events || (Events = {}));
/**
 * A player's input: its fields are what `sample` reads of the player's devices each tick, on their machine, and a
 * simulated method that takes it (`@simulate run(controls: Controls)`) runs with the input of the entity's owner.
 */
export class Input {
}
/** A method that runs in each tick of the match, on every machine, for each entity of its class (or once, if static). */
export function simulate(_method, _context) { }
/** A method that runs when the match hears `event`: for each entity of its class, or once if the method is static. */
export function on(_event) {
    return () => { };
}
/**
 * A player's action, which the page calls on an entity (`runner.goTo(at)`): sent to the server and run in the match's
 * tick on every machine. Its last parameter is `sender?: Sender`, who sent it.
 */
export function command(_method, _context) { }
/** This machine's code, each frame, for each entity of its class the page shows: handed its model. */
export function view(_method, _context) { }
/**
 * This machine's alone. On a field: never in the match, sent, rolled back or hashed; a view may write it. On a method
 * marked `@on(...)`: it runs on this machine as it hears the event (`@on(Hit) @local flash(hit: Hit)`), to show it.
 */
export function local(_member, _context) { }
/**
 * With `@on(...) @local`: the method hears the event once the server confirmed the tick it happened in, never a
 * prediction a rollback takes back (`@on(Died) @local @verified showDeath(d: Died)`).
 */
export function verified(_method, _context) { }
/** The tick's parts, which `@before(Stages.Tick)` and `@after(Stages.Tick)` order a method against. */
export var Stages;
(function (Stages) {
    /** Every @simulate method: `@before(Stages.Tick)` runs before all of them, `@after(Stages.Tick)` after. */
    Stages.Tick = Object.freeze({});
})(Stages || (Stages = {}));
/**
 * The method runs after each it names, in the tick: a @simulate method after another (`Wolf.prototype.move`, or
 * `() => Ball.prototype.first` for one of its own class), after every @simulate method of a class (`Sheep`), or after
 * every other one (`Stages.Tick`); an `@on(X)` method after another of X. Where it isn't said, two methods run in the
 * order they're written.
 */
export function after(..._what) {
    return () => { };
}
/** The method runs before each it names, as `@after` says. */
export function before(..._what) {
    return () => { };
}
/**
 * This machine's, where it happens: in simulated code, `View(() => sound.play())` runs the function on each machine
 * once the tick has run there, as predicted (with `{ verified: true }`, once the server confirmed the tick). What it
 * reads of the match (`this.hp`, a local) is copied at that line.
 */
export function View(_show, _options) {
    throw simulatedOnly("View(() => ...)", "a line of simulated code that this machine shows");
}
/**
 * Something that happened in the match, which code hears with `@on(Hit)`: a class that extends MatchEvent, its fields
 * what it carries. Simulated code sends it (`target.send(Hit, { damage: 2 })`, or `Hit.send({ ... })` to the whole
 * match), and each machine shows it with an `@on(Hit) @local` method.
 */
export class MatchEvent {
    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "An event";
            throw new PurrError("PWB0015", `${name} is one of the match's events, which simulated code sends ` +
                `(target.send(${name}, { ... })); the page hears it in an @on(${name}) @local method`);
        }
    }
    /** Sends it to the whole match: heard by static `@on` methods, and by those that take no entity. Simulated code's. */
    static send(_values) {
        throw simulatedOnly(`${nameOf(this)}.send(...)`, "a change to the match");
    }
}
/** @internal */
export const SIMULATED = Symbol("purr.simulated");
const EVENT = Symbol("purr.event");
const ENTITY = Symbol("purr.entity");
const HOST = Symbol("purr.host");
let making = false;
let hosts = [];
/**
 * One of the match's kinds of entity. Its fields are the match's state: the same on every machine, rolled back and
 * hashed. Methods marked `@simulate`, `@on(...)` and `@command` run in the match; `@view` methods and `@local` fields
 * are this machine's. On the page, an object of the class is one of the match's entities (`sim.entities(Runner)`), its
 * fields read as the last frame showed them.
 */
export class Simulated {
    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "A simulated class";
            throw new PurrError("PWB0015", `${name} is one of the match's entities, which the match makes: spawn one ` +
                `in simulated code (${name}.spawn({ ... })), and read the page's with sim.entities(${name})`);
        }
    }
    /** Where it is. In simulated code it's set (`this.position = ...`); on the page it's where the last frame showed it. */
    get position() { return this[HOST].placeOf(this[ENTITY])?.position ?? Vec3.zero; }
    set position(_) { throw pageWrites(this, "position"); }
    /** How it's turned. */
    get rotation() { return this[HOST].placeOf(this[ENTITY])?.rotation ?? Quat.identity; }
    set rotation(_) { throw pageWrites(this, "rotation"); }
    /** The player who owns it, `noPlayer` for none. */
    get owner() { return this[HOST].ownerOf(this[ENTITY]); }
    /** It's this machine's player's. */
    get mine() { return this[HOST].isMine(this[ENTITY]); }
    /** It was in the last frame: false once it's destroyed. */
    get alive() { return this[HOST].isAlive(this[ENTITY]); }
    /** @internal Simulation's Entity: never a local entity. */
    get local() { return false; }
    /** Sends it `event`, heard at the end of the tick by its class's `@on(...)` methods. Simulated code's. */
    send(_event, _values) {
        throw simulatedOnly(`${nameOf(this.constructor)}.send(...)`, "a change to the match");
    }
    /** Destroys it, at the end of the tick. Simulated code's. */
    destroy() { throw simulatedOnly(`${nameOf(this.constructor)}.destroy()`, "a change to the match"); }
    /** Makes one in the match, at the end of the tick, with these fields and place. Simulated code's. */
    static spawn(_values) {
        throw simulatedOnly(`${nameOf(this)}.spawn(...)`, "a change to the match");
    }
    /** Every one of this class in the match. Simulated code's; the page reads `sim.entities(Runner)`. */
    static findAll() {
        throw simulatedOnly(`${nameOf(this)}.findAll()`, `the page reads sim.entities(${nameOf(this)})`);
    }
}
/**
 * A simulated or event class's name as its source says it: what the build bound it to, which a minifier leaves alone
 * (`Ball`, where the built page's class is `Y`); an unbound class's own.
 */
function nameOf(type) {
    const bound = type;
    return bound[SIMULATED]?.name ?? bound[EVENT]?.name ?? type.name;
}
function simulatedOnly(what, why) {
    return new PurrError("PWB0015", `${what} is simulated code's (${why}), and the page called it: the page reads the ` +
        "match and sends commands (`runner.goTo(at)`, a method marked @command), and the match changes itself");
}
function pageWrites(object, field) {
    const name = nameOf(object.constructor);
    return new PurrError("PWB0015", `the page set ${name}'s ${field}, which is the match's: change it in simulated ` +
        `code, as a @command method the page calls; a model's own place is the page's to set (a child of the model)`);
}
/** @internal The class's info, or a refusal that says why it has none. */
export function simulatedInfo(type, asking) {
    if (typeof type !== "function" || !(type.prototype instanceof Simulated))
        return null;
    const info = type[SIMULATED];
    if (!info) {
        throw new PurrError("PWB0016", `${asking} was given ${type.name}, which extends Simulated, and the build bound no ` +
            `game to it: vite.config.ts's plugins need purr() from @purrnet/vite, which builds the game from the ` +
            `simulated classes`);
    }
    return info;
}
/** @internal The object of `type` that stands for `entity` on `host`'s page: made once an entity. */
export function simulatedObject(type, entity, host) {
    making = true;
    try {
        const object = new type();
        Object.defineProperty(object, ENTITY, { value: entity });
        Object.defineProperty(object, HOST, { value: host });
        return object;
    }
    finally {
        making = false;
    }
}
/** @internal The entity an object of a simulated class stands for, or undefined for anything else. */
export function entityOfObject(value) {
    return value instanceof Simulated ? value[ENTITY] : undefined;
}
/** @internal The classes bound so far, which the page's simulation hears events for. */
export const boundClasses = [];
/** @internal The event classes bound so far, by their name in the game. */
export const boundEvents = new Map();
/** @internal What @purrnet/vite's build adds after an event class: binds it to its name in the game. */
export function bindEvent(type, info) {
    Object.defineProperty(type, EVENT, { value: Object.freeze(info) });
    boundEvents.set(info.name, { type, info });
}
/** @internal An event as the page's handler is handed it: an object of its class, its fields as the game sent them. */
export function eventObject(type, values) {
    // Made without its constructor, which refuses the page's own `new`
    const event = Object.create(type.prototype);
    for (const [field, value] of Object.entries(values))
        Object.defineProperty(event, field, { value, enumerable: true });
    return Object.freeze(event);
}
/** @internal The running simulations, which a class's statics read. */
export function hostStarted(host) { hosts.push(host); }
export function hostStopped(host) { hosts = hosts.filter(h => h !== host); }
/**
 * @internal What @purrnet/vite's build adds after a simulated class: binds it to its component, singleton and commands
 * in the game's module, so the page reads its fields from the match and its commands are sent.
 */
export function bindSimulated(type, info) {
    Object.defineProperty(type, SIMULATED, { value: Object.freeze(info) });
    boundClasses.push({ type, info });
    const proto = type.prototype;
    for (const [field, purr] of Object.entries(info.fields)) {
        Object.defineProperty(proto, field, {
            configurable: true,
            get() { return this[HOST].pageValue(this[HOST].valuesOf(this[ENTITY], info.component)?.[purr]); },
            set(_) { throw pageWrites(this, field); },
        });
    }
    for (const [field, purr] of Object.entries(info.staticFields)) {
        Object.defineProperty(type, field, {
            configurable: true,
            get() {
                const host = hosts.find(h => h.game === info.game || h.game.typesHash === info.game.typesHash);
                return host && info.statics ? host.pageValue(host.singleValues(info.statics)?.[purr]) : undefined;
            },
            set(_) {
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
            value(...given) {
                if (!(this instanceof Simulated) || !this[HOST]) {
                    throw new PurrError("PWB0013", `${info.name}.${name} is a command, sent for one of the match's ` +
                        `entities: call it on one (\`runner.${name}(...)\`, from sim.entities(${info.name})), and it ` +
                        `was called on ${described(this)}`);
                }
                if (given.length > values.length) {
                    throw new PurrError("PWB0013", `${info.name}.${name} takes ${values.length ? values.join(", ") : "nothing"}` +
                        `, and was given ${given.length} values: the sender is the match's to say, not the page's`);
                }
                const sent = {};
                sentAs.forEach((value, i) => { if (given[i] !== undefined)
                    sent[value] = given[i]; });
                this[HOST].sendCommand(command, sent, this[ENTITY]);
            },
        });
    }
}
//# sourceMappingURL=authoring.js.map