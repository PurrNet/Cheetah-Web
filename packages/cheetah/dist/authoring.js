// What simulated TypeScript is written with (notes/three/typescript.md): a class that extends Simulated is one of the
// match's kinds of entity. Its fields are the match's state, its marked methods run in the match's ticks (lowered to
// Purr by @purrnet/vite), and on the page an object of the class is one entity of the match, its fields read live.
import { described, PurrError } from "./errors.js";
import { Quat, Vec2, Vec3 } from "./math.js";
/** No player. The owner of an entity that belongs to the server. */
export const noPlayer = 0;
/** The match's clock, waits and match-wide events. Only in simulated code. */
export const Match = Object.freeze({
    send(_event, _values) {
        throw simulatedOnly("Match.send(...)");
    },
    get deltaTime() { throw simulatedOnly("Match.deltaTime", "Read it in a simulated method."); },
    get fixedDeltaTime() { throw simulatedOnly("Match.fixedDeltaTime", "Read it in a simulated method."); },
    get time() { throw simulatedOnly("Match.time", "Read it in a simulated method."); },
    get fixedTime() { throw simulatedOnly("Match.fixedTime", "Read it in a simulated method."); },
    get unscaledDeltaTime() { throw simulatedOnly("Match.unscaledDeltaTime", "Read it in a simulated method."); },
    get unscaledTime() { throw simulatedOnly("Match.unscaledTime", "Read it in a simulated method."); },
    get timeScale() { throw simulatedOnly("Match.timeScale", "Read it in a simulated method."); },
    set timeScale(_value) { throw simulatedOnly("Match.timeScale", "Set it in a simulated method."); },
    get tick() { throw simulatedOnly("Match.tick", "Read it in a simulated method."); },
    get dt() { throw simulatedOnly("Match.dt", "Read it in a simulated method."); },
    get t() { throw simulatedOnly("Match.t", "Read it in a simulated method."); },
    wait(_seconds) { throw simulatedOnly("Match.wait(...)", "Await it in an async simulated method."); },
    nextTick() { throw simulatedOnly("Match.nextTick()", "Await it in an async simulated method."); },
});
/** Built-in events to hear with `@on(Events.X)`. */
export var Events;
(function (Events) {
    /** The match started, before any player joined. Needs a static method: `@on(Events.Started) static start()`. */
    class Started {
    }
    Events.Started = Started;
    /** The entity spawned. Others spawned with it may not be ready yet. */
    class EarlySpawned {
    }
    Events.EarlySpawned = EarlySpawned;
    /** The entity spawned, after `EarlySpawned` ran on everything spawned with it. */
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
     * This machine started showing the entity, because it spawned, this machine joined late or a rollback brought it back.
     * Use it with `@local`: `@on(Events.Shown) @local shown()`.
     */
    class Shown {
    }
    Events.Shown = Shown;
    /** This machine stopped showing the entity, because it was destroyed or rolled back. Use it with `@local`. */
    class Hidden {
    }
    Events.Hidden = Hidden;
})(Events || (Events = {}));
/**
 * A player's input. `sample` fills its fields from the player's devices each tick, on their machine. A method like
 * `@simulate run(controls: Controls)` gets the input of the entity's owner.
 */
export class Input {
}
/** Runs every tick on every machine, for each matching entity. A static method without component parameters runs once. */
export function simulate(_method, _context) { }
/** Runs when the match hears `event`. Static methods can pick entities with component parameters. */
export function on(_event) {
    return () => { };
}
/**
 * Runs when `field` changes. Takes `()`, `(newValue)` or `(oldValue, newValue)`.
 * Add `@local` to run on this machine only, and `@verified` to wait for the server.
 */
export function onChanged(_field) {
    return () => { };
}
/**
 * An action the page calls on an entity, like `runner.goTo(at)`. It's sent to the server and runs in the match on every
 * machine. Needs `sender: Sender`, `sender?: Sender` or `@withOwnership`.
 */
export function command(_method, _context) { }
/** With `@command`: only the entity's owner may send it. */
export function withOwnership(_method, _context) { }
/** Runs every frame on this machine. Instance methods get the entity's model. Static methods get matching components. */
export function view(_method, _context) { }
/**
 * Only on this machine. A `@local` field is never sent, rolled back or hashed. With `@on(...)`, the method runs on this
 * machine when it hears the event: `@on(Hit) @local flash(hit: Hit)`.
 */
export function local(_member, _context) { }
/** Smooths prediction corrections on a number, Vec2 or Vec3 in views. Simulated code still reads the exact value. */
export function position(_member, _context) { }
/** Smooths corrections on a Quat or an angle in radians in views, turning the short way. */
export function rotation(_member, _context) { }
/**
 * With `@on(...) @local`: waits until the server confirms the event, so it never runs for a wrong prediction.
 * `@on(Died) @local @verified showDeath(d: Died)`
 */
export function verified(_method, _context) { }
/** Parts of the tick to use with `@before` and `@after`. */
export var Stages;
(function (Stages) {
    /** All @simulate methods. `@before(Stages.Tick)` runs before them and `@after(Stages.Tick)` after. */
    Stages.Tick = Object.freeze({});
    /** The physics step. `@before(Stages.Physics)` runs before it and `@after(Stages.Physics)` after. */
    Stages.Physics = Object.freeze({});
})(Stages || (Stages = {}));
/**
 * Runs this method after others in the tick. Give it a method (`Wolf.prototype.move`), a class for all its @simulate
 * methods (`Sheep`), or `Stages.Tick` for every other one. An `@on(X)` method can only be ordered against others for X.
 * Without it, methods run in the order they're written.
 */
export function after(..._what) {
    return () => { };
}
/** Runs this method before others in the tick. Takes the same targets as `@after`. */
export function before(..._what) {
    return () => { };
}
export function View(_first, _second) {
    throw simulatedOnly("View(() => ...)", "Page code can call the function directly.");
}
/**
 * An event in the match. Extend it and add fields for its values. Simulated code sends it with
 * `target.send(Hit, { damage: 2 })` or `Match.send(Hit, { ... })`. Handle it with `@on(Hit)` in the match, or
 * `@on(Hit) @local` to show it on each machine.
 */
export class MatchEvent {
    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "An event";
            throw new PurrError("PWB0015", `${name} is an event, so only simulated code can send it: Match.send(${name}, { ... }). ` +
                `To show it on the page, use @on(${name}) @local.`);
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
 * Base class for the match's entities. Its fields are match state: the same on every machine, rolled back and hashed.
 * `@simulate`, `@on(...)` and `@command` methods run in the match. `@view` methods and `@local` fields are only on this
 * machine. The page gets its objects from `sim.entities(Runner)`, with fields as of the last frame.
 */
export class Simulated {
    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "A simulated class";
            throw new PurrError("PWB0015", `${name} is an entity, so it can't be made with new. Use ${name}.spawn({ ... }) in simulated code, ` +
                `and sim.entities(${name}) on the page.`);
        }
    }
    get parent() { return this[HOST].parentOf(this[ENTITY]); }
    setParent(_parent, _worldPositionStays = true) {
        throw simulatedOnly("setParent(...)");
    }
    get localPosition() { return this[HOST].localPlaceOf(this[ENTITY])?.localPosition ?? Vec3.zero; }
    set localPosition(_) { throw pageWrites(this, "localPosition"); }
    get localRotation() { return this[HOST].localPlaceOf(this[ENTITY])?.localRotation ?? Quat.identity; }
    set localRotation(_) { throw pageWrites(this, "localRotation"); }
    get localScale() { return this[HOST].localPlaceOf(this[ENTITY])?.localScale ?? Vec3.one; }
    set localScale(_) { throw pageWrites(this, "localScale"); }
    /** World position. Set it in simulated code (`this.position = ...`). The page reads the last frame's. */
    get position() { return this[HOST].placeOf(this[ENTITY])?.position ?? Vec3.zero; }
    set position(_) { throw pageWrites(this, "position"); }
    /** World rotation. Set it in simulated code. */
    get rotation() { return this[HOST].placeOf(this[ENTITY])?.rotation ?? Quat.identity; }
    set rotation(_) { throw pageWrites(this, "rotation"); }
    /** The player who owns it, or `noPlayer`. */
    get owner() { return this[HOST].ownerOf(this[ENTITY]); }
    /** True if this machine's player owns it. */
    get isOwner() { return this[HOST].isOwner(this[ENTITY]); }
    /** False once it's destroyed. */
    get alive() { return this[HOST].isAlive(this[ENTITY]); }
    /** @internal Simulation's Entity: never a local entity. */
    get local() { return false; }
    /** Sends it `event`. Its class's `@on(...)` methods run at the end of the tick. Only in simulated code. */
    send(_event, _values) {
        throw simulatedOnly(`${nameOf(this.constructor)}.send(...)`);
    }
    /** Makes `player` the owner at the end of the tick. Only in simulated code. */
    giveOwnership(_player) {
        throw simulatedOnly(`${nameOf(this.constructor)}.giveOwnership(...)`);
    }
    /** Removes its owner at the end of the tick. Only in simulated code. */
    removeOwnership() {
        throw simulatedOnly(`${nameOf(this.constructor)}.removeOwnership()`);
    }
    /** Skips view smoothing for this tick, for teleports and respawns. Only in simulated code. */
    snap() {
        throw simulatedOnly(`${nameOf(this.constructor)}.snap()`);
    }
    /** Destroys it at the end of the tick. Only in simulated code. */
    destroy() { throw simulatedOnly(`${nameOf(this.constructor)}.destroy()`); }
    /** Spawns one at the end of the tick with these fields. Only in simulated code. */
    static spawn(_values) {
        throw simulatedOnly(`${nameOf(this)}.spawn(...)`);
    }
    /** Every entity of this class. Only in simulated code. The page uses `sim.entities(Runner)`. */
    static findAll() {
        throw simulatedOnly(`${nameOf(this)}.findAll()`, `On the page, use sim.entities(${nameOf(this)}).`);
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
function simulatedOnly(what, fix = "Send a @command from the page instead.") {
    return new PurrError("PWB0015", `${what} only works in simulated code. ${fix}`);
}
function pageWrites(object, field) {
    const name = nameOf(object.constructor);
    return new PurrError("PWB0015", `The page can't set ${name}'s ${field}. Change it in a @command method the page calls.` +
        (/osition|otation|Scale/.test(field) ? " To move only the model, move a child of it." : ""));
}
/** @internal The class's info, or a refusal that says why it has none. */
export function simulatedInfo(type, asking) {
    if (typeof type !== "function" || !(type.prototype instanceof Simulated))
        return null;
    const info = type[SIMULATED];
    if (!info) {
        throw new PurrError("PWB0016", `${asking}: ${type.name} isn't part of the built game. Add purr() from @purrnet/vite to vite.config, ` +
            "and include its file in tsconfig.json.");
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
 * Declares an entity made of components: `Simulated` classes and physics components like `Physics3D.Body`. Declare it at
 * the top level of a module:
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
            throw simulatedOnly(`${info?.name ?? "Entity"}.spawn(...)`);
        },
        findAll() {
            const info = def[DEFINED_ENTITY];
            const name = info?.name ?? "Entity";
            throw simulatedOnly(`${name}.findAll()`, `On the page, use sim.entities(${name}).`);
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
        throw new PurrError("PWB0016", `${asking}: this defineEntity isn't part of the built game. Add purr() from @purrnet/vite to vite.config, ` +
            "and include its file in tsconfig.json.");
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
        setParent() { throw simulatedOnly("setParent(...)"); },
        get localPosition() { return host.localPlaceOf(entity)?.localPosition ?? Vec3.zero; },
        get localRotation() { return host.localPlaceOf(entity)?.localRotation ?? Quat.identity; },
        get localScale() { return host.localPlaceOf(entity)?.localScale ?? Vec3.one; },
        get position() { return host.placeOf(entity)?.position ?? Vec3.zero; },
        get rotation() { return host.placeOf(entity)?.rotation ?? Quat.identity; },
        get owner() { return host.ownerOf(entity); },
        get isOwner() { return host.isOwner(entity); },
        get alive() { return host.isAlive(entity); },
        get local() { return false; },
        send() { throw simulatedOnly(`${info.name}.send(...)`); },
        giveOwnership() { throw simulatedOnly(`${info.name}.giveOwnership(...)`); },
        removeOwnership() { throw simulatedOnly(`${info.name}.removeOwnership()`); },
        snap() { throw simulatedOnly(`${info.name}.snap()`); },
        destroy() { throw simulatedOnly(`${info.name}.destroy()`); },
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
                throw new PurrError("PWB0015", `The page can't set ${info.name}.${field}. Change it in a @command method the page calls.`);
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
                    throw new PurrError("PWB0013", `${info.name}.${name} must be called on an entity from sim.entities(${info.name}), not ${described(this)}`);
                }
                if (given.length > values.length) {
                    throw new PurrError("PWB0013", `${info.name}.${name} takes ${values.length ? values.join(", ") : "nothing"}, not ${given.length} values. ` +
                        "The match fills in Sender and component parameters. Mark them optional, like `sender?: Sender`, to leave them out.");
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
                        throw new PurrError("PWB0015", `The page can't set ${info.name}.${purrName}. Change it in a @command method the page calls.`);
                    },
                });
            }
        }
    }
}
//# sourceMappingURL=authoring.js.map