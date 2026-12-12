// What simulated TypeScript is written with (notes/three/typescript.md): a class that extends Simulated is one of the
// match's kinds of entity. Its fields are the match's state, its marked methods run in the match's ticks (lowered to
// Purr by @purrnet/vite), and on the page an object of the class is one entity of the match, its fields read live.
import { described, PurrError } from "./errors.js";
import { Quat, Vec2, Vec3 } from "./math.js";
/** No player: an entity no player owns, the server. */
export const noPlayer = 0;
/** The match's clock, waits, and match-wide events, in simulated code. */
export const Match = Object.freeze({
    send(_event, _values) {
        throw simulatedOnly("Match.send(...)", "a change to the match");
    },
    get deltaTime() { throw simulatedOnly("Match.deltaTime", "the length of a tick, read in simulated code"); },
    get fixedDeltaTime() { throw simulatedOnly("Match.fixedDeltaTime", "the length of a fixed step, read in simulated code"); },
    get time() { throw simulatedOnly("Match.time", "the match's time, read in simulated code"); },
    get fixedTime() { throw simulatedOnly("Match.fixedTime", "the match's time at the last fixed step, read in simulated code"); },
    get unscaledDeltaTime() { throw simulatedOnly("Match.unscaledDeltaTime", "the tick's unscaled length, read in simulated code"); },
    get unscaledTime() { throw simulatedOnly("Match.unscaledTime", "the match's unscaled time, read in simulated code"); },
    get timeScale() { throw simulatedOnly("Match.timeScale", "the match's time scale, read in simulated code"); },
    set timeScale(_value) { throw simulatedOnly("Match.timeScale", "the match's time scale, set in simulated code"); },
    get tick() { throw simulatedOnly("Match.tick", "the match's tick, read in simulated code"); },
    get dt() { throw simulatedOnly("Match.dt", "the length of a tick, read in simulated code"); },
    get t() { throw simulatedOnly("Match.t", "the seconds since the match started, read in simulated code"); },
    wait(_seconds) { throw simulatedOnly("Match.wait(...)", "a wait in an async simulated method"); },
    nextTick() { throw simulatedOnly("Match.nextTick()", "a wait in an async simulated method"); },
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
/** A method that runs in each tick of the match, on every machine, for each matching entity, or once for a static method without components. */
export function simulate(_method, _context) { }
/** A method that runs when the match hears `event`: static methods can select entities by component. */
export function on(_event) {
    return () => { };
}
/**
 * A method that runs when `field` on this simulated class changes value.
 * Takes `()`, `(newValue)`, or `(oldValue, newValue)`.
 * Add `@local` (and optionally `@verified`) to run on this machine instead of in the match.
 */
export function onChanged(_field) {
    return () => { };
}
/**
 * A player's action, which the page calls on an entity (`runner.goTo(at)`): sent to the server and run in the match's
 * tick on every machine. Takes `sender: Sender` (or `sender?: Sender`) or is marked `@withOwnership`.
 */
export function command(_method, _context) { }
/** With `@command`: only the player who owns the entity may send this command. */
export function withOwnership(_method, _context) { }
/** Instance views receive the model. Static views receive matching components once per entity each frame. */
export function view(_method, _context) { }
/**
 * This machine's alone. On a field: never in the match, sent, rolled back or hashed; a view may write it. On a method
 * marked `@on(...)`: it runs on this machine as it hears the event (`@on(Hit) @local flash(hit: Hit)`), to show it.
 */
export function local(_member, _context) { }
/** Ease prediction corrections on a number, Vec2 or Vec3 in views. Simulation reads stay exact. */
export function position(_member, _context) { }
/** Ease corrections and interpolate along the shortest arc on a Quat or an angle in radians. */
export function rotation(_member, _context) { }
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
    /** The physics step (Box3D or Box2D): `@before(Stages.Physics)` runs before it, `@after(Stages.Physics)` after. */
    Stages.Physics = Object.freeze({});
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
export function View(_first, _second) {
    throw simulatedOnly("View(() => ...)", "a line of simulated code that this machine shows");
}
/**
 * Something that happened in the match, which code hears with `@on(Hit)`: a class that extends MatchEvent, its fields
 * what it carries. Simulated code sends it (`target.send(Hit, { damage: 2 })`, or `Match.send(Hit, { ... })` to the
 * whole match), and each machine shows it with an `@on(Hit) @local` method.
 */
export class MatchEvent {
    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "An event";
            throw new PurrError("PWB0015", `${name} is one of the match's events, which simulated code sends ` +
                `(target.send(${name}, { ... }) or Match.send(${name}, { ... })); the page hears it in an @on(${name}) @local method`);
        }
    }
}
/** @internal Tag for built-in physics component instances used inside `defineEntity({ ... })`. */
export const PHYSICS_COMPONENT = Symbol("purr.physicsComponent");
/** @internal */
export const SIMULATED = Symbol("purr.simulated");
/** @internal */
export const DEFINED_ENTITY = Symbol("purr.definedEntity");
const IS_DEFINED_ENTITY = Symbol("purr.isDefinedEntity");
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
    get parent() { return this[HOST].parentOf(this[ENTITY]); }
    setParent(_parent, _worldPositionStays = true) {
        throw simulatedOnly("setParent(...)", "a change to the match");
    }
    get localPosition() { return this[HOST].localPlaceOf(this[ENTITY])?.localPosition ?? Vec3.zero; }
    set localPosition(_) { throw pageWrites(this, "localPosition"); }
    get localRotation() { return this[HOST].localPlaceOf(this[ENTITY])?.localRotation ?? Quat.identity; }
    set localRotation(_) { throw pageWrites(this, "localRotation"); }
    get localScale() { return this[HOST].localPlaceOf(this[ENTITY])?.localScale ?? Vec3.one; }
    set localScale(_) { throw pageWrites(this, "localScale"); }
    /** Where it is. In simulated code it's set (`this.position = ...`); on the page it's where the last frame showed it. */
    get position() { return this[HOST].placeOf(this[ENTITY])?.position ?? Vec3.zero; }
    set position(_) { throw pageWrites(this, "position"); }
    /** How it's turned. */
    get rotation() { return this[HOST].placeOf(this[ENTITY])?.rotation ?? Quat.identity; }
    set rotation(_) { throw pageWrites(this, "rotation"); }
    /** The player who owns it, `noPlayer` for none. */
    get owner() { return this[HOST].ownerOf(this[ENTITY]); }
    /** It's this machine's player's. */
    get isOwner() { return this[HOST].isOwner(this[ENTITY]); }
    /** It was in the last frame: false once it's destroyed. */
    get alive() { return this[HOST].isAlive(this[ENTITY]); }
    /** @internal Simulation's Entity: never a local entity. */
    get local() { return false; }
    /** Sends it `event`, heard at the end of the tick by its class's `@on(...)` methods. Simulated code's. */
    send(_event, _values) {
        throw simulatedOnly(`${nameOf(this.constructor)}.send(...)`, "a change to the match");
    }
    /** Gives ownership of this entity to `player`, at the end of the tick. Simulated code's. */
    giveOwnership(_player) {
        throw simulatedOnly(`${nameOf(this.constructor)}.giveOwnership(...)`, "a change to the match");
    }
    /** Removes ownership of this entity, at the end of the tick. Simulated code's. */
    removeOwnership() {
        throw simulatedOnly(`${nameOf(this.constructor)}.removeOwnership()`, "a change to the match");
    }
    /** Cuts view interpolation and correction smoothing for this entity on this tick (teleports, respawns). Simulated code's. */
    snap() {
        throw simulatedOnly(`${nameOf(this.constructor)}.snap()`, "a change to the match");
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
/** @internal The entity an object of a simulated class or defined entity stands for, or undefined for anything else. */
export function entityOfObject(value) {
    if (value instanceof Simulated)
        return value[ENTITY];
    if (value && typeof value === "object" && ENTITY in value)
        return value[ENTITY];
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
export function defineEntity(components) {
    const def = {
        [IS_DEFINED_ENTITY]: true,
        components: Object.freeze({ ...components }),
        spawn(_values) {
            const info = def[DEFINED_ENTITY];
            throw simulatedOnly(`${info?.name ?? "Entity"}.spawn(...)`, "a change to the match");
        },
        findAll() {
            const info = def[DEFINED_ENTITY];
            const name = info?.name ?? "Entity";
            throw simulatedOnly(`${name}.findAll()`, `the page reads sim.entities(${name})`);
        },
    };
    return def;
}
/** @internal The defined entities bound so far. */
export const boundEntities = [];
/** @internal What `@purrnet/vite`'s build adds after a `defineEntity` declaration. */
export function bindEntity(def, info) {
    Object.defineProperty(def, DEFINED_ENTITY, { value: Object.freeze(info) });
    boundEntities.push({ def, info });
}
/** @internal The defined entity's info, or a refusal if it wasn't bound by `@purrnet/vite`. */
export function entityInfo(value, asking) {
    if (!value || typeof value !== "object" || !(IS_DEFINED_ENTITY in value))
        return null;
    const info = value[DEFINED_ENTITY];
    if (!info) {
        throw new PurrError("PWB0016", `${asking} was given a defineEntity bundle, and the build bound no game to it: ` +
            "vite.config.ts's plugins need purr() from @purrnet/vite, which builds the game from the simulated TypeScript");
    }
    return info;
}
/** @internal Live page view of a physics Body component, normalizing `BodyType` and reading `CollisionFilter` if present. */
export function bodyView(host, entity, componentName, dim) {
    const raw = host.valuesByName(entity, componentName);
    const out = raw ? { ...raw } : {};
    if (typeof out.type === "string")
        out.type = out.type.toLowerCase();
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
export function definedEntityObject(info, entity, host) {
    const object = {
        [ENTITY]: entity,
        [HOST]: host,
        get parent() { return host.parentOf(entity); },
        setParent() { throw simulatedOnly("setParent(...)", "a change to the match"); },
        get localPosition() { return host.localPlaceOf(entity)?.localPosition ?? Vec3.zero; },
        get localRotation() { return host.localPlaceOf(entity)?.localRotation ?? Quat.identity; },
        get localScale() { return host.localPlaceOf(entity)?.localScale ?? Vec3.one; },
        get position() { return host.placeOf(entity)?.position ?? Vec3.zero; },
        get rotation() { return host.placeOf(entity)?.rotation ?? Quat.identity; },
        get owner() { return host.ownerOf(entity); },
        get isOwner() { return host.isOwner(entity); },
        get alive() { return host.isAlive(entity); },
        get local() { return false; },
        send() { throw simulatedOnly(`${info.name}.send(...)`, "a change to the match"); },
        giveOwnership() { throw simulatedOnly(`${info.name}.giveOwnership(...)`, "a change to the match"); },
        removeOwnership() { throw simulatedOnly(`${info.name}.removeOwnership()`, "a change to the match"); },
        snap() { throw simulatedOnly(`${info.name}.snap()`, "a change to the match"); },
        destroy() { throw simulatedOnly(`${info.name}.destroy()`, "a change to the match"); },
    };
    for (const slot of info.slots) {
        if (slot.kind === "simulated" && slot.simulated) {
            const cls = slot.simulated;
            Object.defineProperty(object, slot.key, {
                enumerable: true,
                get: () => host.simulatedFor(cls, entity),
            });
        }
        else if (slot.kind === "component" && slot.componentName) {
            const compName = slot.componentName;
            const body = slot.body;
            Object.defineProperty(object, slot.key, {
                enumerable: true,
                get: () => body ? bodyView(host, entity, compName, body)
                    : host.valuesByName(entity, compName),
            });
        }
    }
    return object;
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
        const fallback = type[field];
        Object.defineProperty(type, field, {
            configurable: true,
            get() {
                const host = hosts.find(h => h.matchesGame(info.game));
                const val = host && info.statics ? host.singleValues(info.statics)?.[purr] : undefined;
                return val !== undefined ? host.pageValue(val) : fallback;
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
                        `, and was given ${given.length} values: injected parameters (such as Sender or component parameters like Physics3D.Body) are supplied by the match, not the page (mark them optional in TypeScript, e.g. \`sender?: Sender\`, \`body?: Physics3D.Body\`)`);
                }
                const sent = {};
                sentAs.forEach((value, i) => { if (given[i] !== undefined)
                    sent[value] = given[i]; });
                this[HOST].sendCommand(command, sent, this[ENTITY]);
            },
        });
    }
}
/**
 * @internal After a live hot reload changes a component or static singleton's layout, define getters on existing
 * bound classes for any fields added in the reloaded schema so page code can read them without a full page reload.
 */
export function refreshSimulatedBindings(host, schemaTypes) {
    for (const { type, info } of boundClasses) {
        if (!host.matchesGame(info.game))
            continue;
        const compSchema = schemaTypes.find(t => t.name === info.component.name);
        if (compSchema) {
            const proto = type.prototype;
            for (const f of compSchema.fields) {
                if (f.name.startsWith("_"))
                    continue;
                if (f.name in proto)
                    continue;
                const purrName = f.name;
                Object.defineProperty(proto, purrName, {
                    configurable: true,
                    get() { return this[HOST].pageValue(this[HOST].valuesOf(this[ENTITY], info.component)?.[purrName]); },
                    set(_) { throw pageWrites(this, purrName); },
                });
            }
        }
        const staticsName = info.statics?.name ?? `${info.name}Statics`;
        const staticsSchema = schemaTypes.find(t => t.name === staticsName);
        if (staticsSchema) {
            for (const f of staticsSchema.fields) {
                if (f.name.startsWith("_"))
                    continue;
                if (f.name in type)
                    continue;
                const purrName = f.name;
                Object.defineProperty(type, purrName, {
                    configurable: true,
                    get() {
                        const active = hosts.find(h => h.matchesGame(info.game));
                        const val = active ? active.singleValuesByName(staticsName)?.[purrName] : undefined;
                        return val !== undefined ? active.pageValue(val) : undefined;
                    },
                    set(_) {
                        throw new PurrError("PWB0015", `the page set ${info.name}.${purrName}, which is the match's: change it in ` +
                            "simulated code, as a @command method the page calls");
                    },
                });
            }
        }
    }
}
//# sourceMappingURL=authoring.js.map