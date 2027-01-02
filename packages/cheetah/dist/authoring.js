// What simulated TypeScript is written with: a class that extends Simulated is one of the
// match's kinds of entity. Its fields are the match's state, its marked methods run in the match's ticks (lowered to
// Purr by @purrnet/vite), and on the page an object of the class is one entity of the match, its fields read live.
import { described, PurrError } from "./errors.js";
import { simulatedOnly as onlySimulated } from "./simulated-only.js";
/** Compile a synchronous static method, callable without starting a simulation. */
export function native(_method, context) {
    throw new PurrError("PWB0020", `@native ${String(context.name)} needs compiled code. Enable @purrnet/vite and rebuild the game.`);
}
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
    finish() { throw simulatedOnly("Match.finish()", "Call it in a simulated method."); },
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
    /**
     * This machine stopped showing the entity, which wasn't destroyed: a rollback took it back, say. One that is destroyed has
     * `Events.Destroyed` instead, so free in both what `Events.Shown` made. Use it with `@local`.
     */
    class Hidden {
    }
    Events.Hidden = Hidden;
})(Events || (Events = {}));
/**
 * A player's camera, as their input says: every input carries the camera its player's page draws with, rounded to a
 * tenth of a millimetre and 1/16777216 of a turn, so any machine knows what each player sees. Read it with
 * `PlayerCamera.of(player)` in a `@simulate`, `@on` or `@command` method's own body (not a method it calls); a remote
 * player's is as late as their input.
 */
export class PlayerCamera {
    constructor() { }
    /** `player`'s camera, from their input in the match: zeros before their page has drawn. */
    static of(_player) {
        throw simulatedOnly("PlayerCamera.of(player)", "Read it in a @simulate, @on or @command method.");
    }
}
/**
 * A player's input. Its `sample(devices: Devices)` fills its fields from the player's devices each tick, on their
 * machine, starting from what the page last set with `sim.setInput(controls)`. Leave `sample` out if the page sets every
 * field. A method like `@simulate run(controls: Controls)` gets the input of the entity's owner.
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
/** Include this command in development builds and list it in the console. */
export function dev(_method, _context) { }
/** With `@command`: only the entity's owner may send it. */
export function withOwnership(_method, _context) { }
/**
 * With `@command`: keeps it on the server. No other player gets what it was called with, even one who sees its entity.
 * They get its results, of what they can see. In a game that hides nothing it changes nothing.
 */
export function secret(_method, _context) { }
/** Runs every frame on this machine. Instance methods get the entity's model. Static methods get matching components. */
export function view(_method, _context) { }
/**
 * Only on this machine. A `@local` field is never sent, rolled back or hashed. With `@on(...)`, the method runs on this
 * machine when it hears the event: `@on(Hit) @local flash(hit: Hit)`.
 */
export function local(_member, _context) { }
/**
 * On an input's field: while another player's input is late and guessed, the guess keeps this field as it was last,
 * however long it goes on. For where something is or which one (an aim, a weapon chosen): `@absolute at = Vec3.zero`.
 */
export function absolute(_member, _context) { }
/**
 * On an input's field: while another player's input is late and guessed, the guess has this field at its default from
 * the first tick, so a jump isn't held down for others: `@dontExtrapolate jump = false`.
 */
export function dontExtrapolate(_member, _context) { }
/**
 * On an input's field: each `sim.setInput` adds to it, and the next tick takes the whole sum. For what happened rather
 * than how something is: how far the mouse moved, `@accumulate look = Vec2.zero`, or a tap, `@accumulate jump = false`,
 * which is true if any was. After `setInput` the field is zero (or false) in your object, so add to it in your event
 * handlers and never reset it. A tick whose input is late has zero, and a later one has what it missed, so each is in
 * one tick.
 */
export function accumulate(_member, _context) { }
/**
 * On an input's `TrackedTransform`: how finely its place is sent, in metres from 0.0001 (what it has without this) to
 * 0.1. Coarser takes less to send, and its turn is rounded more too: `@precision(0.001) leftHand: TrackedTransform = ...`.
 */
export function precision(_metres) {
    return () => { };
}
/** Smooths prediction corrections on a number, Vec2 or Vec3 in views. Simulated code still reads the exact value. */
export function position(_member, _context) { }
/** Smooths corrections on a Quat or an angle in radians in views, turning the short way. */
export function rotation(_member, _context) { }
/**
 * What the match came to, on one static of a type of your own: who won, the scores, the places.
 * `@matchResult static result: RaceResult = { winner: noPlayer, placements: [] }`
 *
 * Set or change it on any tick. What it holds when the match finishes is the result, and a replay of the match gives
 * the same one.
 */
export function matchResult(_member, _context) { }
/**
 * With `@on(...) @local`: waits until the server confirms the event, so it never runs for a wrong prediction.
 * `@on(Died) @local @verified showDeath(d: Died)`
 */
export function verified(_method, _context) { }
export function worker(first, _context) {
    if (typeof first !== "function")
        return () => { };
}
/** Starts a class's `@worker` where a plain call isn't enough: with this call's own priority, and a task to cancel. */
export var Workers;
(function (Workers) {
    /**
     * Starts `worker` with `values` and returns its task: `Workers.start(Terrain.buildHeights, { priority: "urgent" },
     * seed, 32)`. `{}` keeps the worker's own priority. The task is awaited like the plain call, and `task.cancel()`
     * stops it.
     */
    function start(worker, options, ...values) {
        const begin = typeof worker === "function" ? worker[BEGIN] : undefined;
        if (!begin) {
            throw new PurrError("PWB0013", `Workers.start's first value must be a class's @worker method, as in ` +
                `Workers.start(Terrain.buildHeights, { priority: "urgent" }, seed, 32), not ${described(worker)}. ` +
                "A @worker is a `static async` method of a class that extends Simulated, in a project built with purr() of @purrnet/vite.");
        }
        if (options === null || typeof options !== "object") {
            throw new PurrError("PWB0013", `Workers.start's second value must be its options, { priority: "urgent" } or {}, ` +
                `not ${described(options)}. The worker's own values come after it: Workers.start(worker, {}, ...values).`);
        }
        const priority = options.priority === undefined ? -1 : priorityNumber(options.priority, "Workers.start's priority");
        return new Task(begin, values, priority);
    }
    Workers.start = start;
})(Workers || (Workers = {}));
const PRIORITIES = ["normal", "urgent", "background"];
/** A priority as the game counts it (0 normal, 1 urgent, 2 background). */
function priorityNumber(priority, what) {
    const number = PRIORITIES.indexOf(priority);
    if (number < 0) {
        throw new PurrError("PWB0013", `${what} must be "normal", "urgent" or "background", not ${described(priority)}`);
    }
    return number;
}
/** A bound `@worker`'s static method carries what starts it with a priority and hears its end (bindSimulated). */
const BEGIN = Symbol("purr.beginWork");
/** The call of a `@view async` method that runs now, here or in what goes on after one of its awaits of a worker. */
let running = null;
/**
 * Calls `call` as part of the view call `wait` was when `serial` was read, and so does what `call` wakes (an `await`
 * goes on in a microtask of its own, queued by `call`): a task that code awaits is that view's. JavaScript carries
 * nothing across an `await`, so the two microtasks around what `call` queued do.
 */
function resumed(wait, serial, call, value) {
    if (wait.serial !== serial || !wait.pending)
        return call(value);
    let outside = null;
    queueMicrotask(() => {
        outside = running;
        running = wait;
    });
    const before = running;
    running = wait;
    try {
        return call(value);
    }
    finally {
        running = before;
        queueMicrotask(() => { running = outside; });
    }
}
/** A WorkerTask: the work `Workers.start` started, or a rejection where it couldn't start. */
class Task {
    promise;
    /** The running game and its handle to the work, until the work is done or cancelled. */
    host = null;
    work = null;
    /** The view calls that await this, each with the call's number, until it is done or cancelled. */
    awaited = [];
    constructor(begin, given, priority) {
        this.promise = new Promise((resolve, reject) => {
            const started = begin(given, priority, value => {
                this.over();
                resolve(value);
            }, error => {
                this.over();
                reject(error);
            });
            this.host = started.host;
            this.work = started.work;
        });
        if (!this.work)
            this.over(); // It couldn't start: the Promise says why
    }
    over() {
        this.host = null;
        this.work = null;
        this.awaited = null;
    }
    /**
     * Read where the task is awaited (`await task` reads it at that line), so a view call that awaits it is known
     * here, and is called again if the task is cancelled.
     */
    get then() {
        const promise = this.promise;
        const wait = running;
        if (!wait)
            return (done, failed) => promise.then(done, failed);
        const serial = wait.serial;
        const awaited = this.awaited;
        if (awaited && !awaited.some(one => one.wait === wait && one.serial === serial))
            awaited.push({ wait, serial });
        return (done, failed) => promise.then(done ? value => resumed(wait, serial, done, value) : done, failed ? error => resumed(wait, serial, failed, error) : failed);
    }
    catch(failed) {
        return this.then(undefined, failed);
    }
    finally(after) {
        if (!after)
            return this.then();
        return this.then(value => Promise.resolve(after()).then(() => value), error => Promise.resolve(after()).then(() => { throw error; }));
    }
    cancel() {
        const { host, work, awaited } = this;
        if (!host || !work)
            return;
        this.over();
        host.endWork(work);
        // What awaits this never goes on: a view that does is called again
        for (const { wait, serial } of awaited ?? []) {
            if (wait.serial === serial && wait.pending)
                wait.forget();
        }
    }
    setPriority(priority) {
        const number = priorityNumber(priority, "A task's priority");
        if (this.host && this.work)
            this.host.workPriority(this.work, number);
    }
}
/** Parts of the tick to use with `@before` and `@after`. */
export var Stages;
(function (Stages) {
    /** All @simulate methods. `@before(Stages.Tick)` runs before them and `@after(Stages.Tick)` after. */
    Stages.Tick = Object.freeze({});
    /** The physics step. `@before(Stages.Physics)` runs before it and `@after(Stages.Physics)` after. */
    Stages.Physics = Object.freeze({});
    /** The animators' step, before the physics. `@after(Stages.Animation)` runs once this tick's animation has played. */
    Stages.Animation = Object.freeze({});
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
export function viewCall(first, _context) {
    if (typeof first !== "function")
        return () => { };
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
/** @internal Install compiled worker calls on either an ordinary class or a simulated class. */
export function bindWorkers(type, info, standalone) {
    // A @worker: the build left its body out of the bundle (the game has it), and its call starts it there
    for (const { method, worker, values: named, loose = [], priority } of info.workers ?? []) {
        const values = Object.keys(named), sentAs = Object.values(named);
        const asking = `${info.name}.${method}`;
        const own = priority ? PRIORITIES.indexOf(priority) : 0;
        // A value whose name is a word of the game's (`input`) is `input_` there: a message says the name written
        const written = {};
        values.forEach((value, i) => { if (sentAs[i] !== value)
            written[sentAs[i]] = value; });
        const begin = (given, asked, done, failed) => {
            const host = hosts.find(h => h.matchesGame(info.game)) ?? standalone;
            if (!host) {
                throw new PurrError("PWB0018", `${asking} needs a compiled worker. Rebuild the Cheetah game and reload the page.`);
            }
            const sent = {};
            for (let i = 0; i < values.length; i++) {
                if (given[i] !== undefined)
                    sent[sentAs[i]] = given[i];
                else if (!loose.includes(values[i]))
                    throw new PurrError("PWB0013", `${asking} needs ${values[i]}. It takes ${values.join(", ")}.`);
            }
            if (given.length > values.length) {
                throw new PurrError("PWB0013", `${asking} takes ${values.length ? values.join(", ") : "nothing"}, ` +
                    `not ${given.length} values`);
            }
            return { host, work: host.startWork(worker, asking, sent, written, asked < 0 ? own : asked, done, failed) };
        };
        // The plain call: a Promise, at the worker's own priority. What it throws on its way to start is its rejection
        const call = (...given) => new Promise((resolve, reject) => {
            const wait = running;
            if (!wait) {
                begin(given, -1, resolve, reject);
                return;
            }
            // Called in a view's call: what awaits it goes on as part of that call, so a task awaited after it is the view's
            const serial = wait.serial;
            const failed = (error) => { resumed(wait, serial, reject, error); };
            try {
                begin(given, -1, value => { resumed(wait, serial, resolve, value); }, failed);
            }
            catch (error) {
                failed(error);
            }
        });
        Object.defineProperty(call, BEGIN, { value: begin });
        Object.defineProperty(call, "name", { value: method });
        Object.defineProperty(type, method, { configurable: true, writable: true, value: call });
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
const INPUT = Symbol("purr.input");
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
            const name = new.target ? nameOf(new.target) : "simulated class";
            throw new PurrError("PWB0015", `The page can't make ${/^[AEIOU]/i.test(name) ? "an" : "a"} ${name}. Make it in a @simulate, @on or @command method.`);
        }
    }
    get parent() { return this[HOST].parentOf(this[ENTITY]); }
    setParent(_parent, _worldPositionStays = true) {
        throw simulatedOnly("setParent(...)");
    }
    get localPosition() { return this[HOST].localPositionOf(this[ENTITY]) ?? Vec3.zero; }
    set localPosition(_) { throw pageWrites(this, "localPosition"); }
    get localRotation() { return this[HOST].localRotationOf(this[ENTITY]) ?? Quat.identity; }
    set localRotation(_) { throw pageWrites(this, "localRotation"); }
    get localScale() { return this[HOST].localScaleOf(this[ENTITY]) ?? Vec3.one; }
    set localScale(_) { throw pageWrites(this, "localScale"); }
    /** World position. Set it in simulated code (`this.position = ...`). The page reads the last frame's. */
    get position() { return this[HOST].positionOf(this[ENTITY]) ?? Vec3.zero; }
    set position(_) { throw pageWrites(this, "position"); }
    /** World rotation. Set it in simulated code. */
    get rotation() { return this[HOST].rotationOf(this[ENTITY]) ?? Quat.identity; }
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
    /**
     * Makes `player` the owner, and of its children too. The code that gives it reads the new owner at once, and the
     * rest of the match from the end of the tick. Only in simulated code.
     */
    giveOwnership(_player) {
        throw simulatedOnly(`${nameOf(this.constructor)}.giveOwnership(...)`);
    }
    /** Removes its owner at the end of the tick, and its children's with it. Only in simulated code. */
    removeOwnership() {
        throw simulatedOnly(`${nameOf(this.constructor)}.removeOwnership()`);
    }
    /** Skips view smoothing for this tick, for teleports and respawns. Only in simulated code. */
    snap() {
        throw simulatedOnly(`${nameOf(this.constructor)}.snap()`);
    }
    /** Destroys it at the end of the tick. Only in simulated code. */
    destroy() { throw simulatedOnly(`${nameOf(this.constructor)}.destroy()`); }
    /** Spawns one at the end of the tick with these fields: the whole entity, where a `defineEntity` has the class. Only in simulated code. */
    static spawn(_values) {
        throw simulatedOnly(`${nameOf(this)}.spawn(...)`);
    }
    /** Every entity of this class. Only in simulated code. The page uses `sim.entities(Runner)`. */
    static findAll() {
        throw simulatedOnly(`${nameOf(this)}.findAll()`, `On the page, use sim.entities(${nameOf(this)}).`);
    }
}
/**
 * A component of the project's .purr files, like `Duel.Player`. The page gets its objects from `sim.entities(Duel.Player)`,
 * with its fields as of the last frame. A command that takes the component is a method of it: `player.heal(20)`.
 */
export class SharedComponent {
    constructor() {
        if (!making) {
            const name = new.target ? nameOf(new.target) : "A component";
            throw new PurrError("PWB0015", `${name} is a component of the match's, so it can't be made with new. The page gets them from sim.entities(${name}).`);
        }
    }
    /** The entity that has it: what `sim.on` gives as an event's target. */
    get entity() { return this[HOST].pageValue(this[ENTITY]); }
    /** False once its entity is destroyed. */
    get alive() { return this[HOST].isAlive(this[ENTITY]); }
    /** The player who owns its entity, or `noPlayer`. */
    get owner() { return this[HOST].ownerOf(this[ENTITY]); }
    /** True if this machine's player owns its entity. */
    get isOwner() { return this[HOST].isOwner(this[ENTITY]); }
    /** Its entity's world position, as of the last frame. */
    get position() { return this[HOST].positionOf(this[ENTITY]) ?? Vec3.zero; }
    /** Its entity's world rotation, as of the last frame. */
    get rotation() { return this[HOST].rotationOf(this[ENTITY]) ?? Quat.identity; }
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
    return onlySimulated(what, fix);
}
function pageWrites(object, field) {
    const name = nameOf(object.constructor);
    if (object instanceof SharedComponent)
        return new PurrError("PWB0015", `The page can't set ${name}'s ${field}. Change it in a command that the page sends.`);
    return new PurrError("PWB0015", `The page can't set ${name}'s ${field}. Change it in a @command method the page calls.` +
        (/osition|otation|Scale/.test(field) ? " To move only the model, move a child of it." : ""));
}
/** @internal The class's info, or a refusal that says why it has none. */
export function simulatedInfo(type, asking) {
    if (typeof type !== "function" || !(type.prototype instanceof Simulated || type.prototype instanceof SharedComponent))
        return null;
    const info = type[SIMULATED];
    if (!info) {
        throw new PurrError("PWB0016", `${asking}: ${type.name} isn't part of the built game. Add purr() from @purrnet/vite to vite.config, ` +
            "and include its file in tsconfig.json.");
    }
    return info;
}
/** @internal What the build bound an event class to, or null for anything else. */
export function eventInfo(type, asking) {
    if (typeof type !== "function" || !(type.prototype instanceof MatchEvent))
        return null;
    const info = type[EVENT];
    if (!info) {
        throw new PurrError("PWB0016", `${asking}: ${type.name} isn't part of the built game. Add purr() from @purrnet/vite to vite.config, ` +
            "include its file in tsconfig.json, and send it in simulated code.");
    }
    return info;
}
/** @internal The fields a simulated class's objects have in the match, by their names in TypeScript: those of the classes above it first. */
export function fieldsOfClass(type) {
    let fields = classFields.get(type);
    if (fields)
        return fields;
    const infos = [];
    for (let at = type; typeof at === "function"; at = Object.getPrototypeOf(at)) {
        if (Object.hasOwn(at, SIMULATED))
            infos.unshift(at[SIMULATED]);
    }
    fields = new Map(infos.flatMap(info => Object.entries(info.fields).map(([field, purr]) => [field, { component: info.component, purr }])));
    classFields.set(type, fields);
    return fields;
}
const classFields = new WeakMap();
/** @internal Whether a simulated class's fields are its own component's, by the same names: no class above it, no name a Purr keyword. */
export function fieldsAreComponents(type) {
    let same = ownFields.get(type);
    if (same === undefined) {
        const { component } = type[SIMULATED];
        same = [...fieldsOfClass(type)].every(([name, field]) => field.component === component && field.purr === name);
        ownFields.set(type, same);
    }
    return same;
}
const ownFields = new WeakMap();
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
 *
 * `Crate.spawn({ ... })`, `new CrateBehavior()` and `CrateBehavior.spawn({ ... })` make one in simulated code. Where two or
 * more entities have the class, spawn the one you mean by its name.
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
/** @internal The live object of a `defineEntity` bundle that stands for `entity` on `host`'s page. */
export function definedEntityObject(info, entity, host) {
    const object = {
        [ENTITY]: entity,
        [HOST]: host,
        get parent() { return host.parentOf(entity); },
        setParent() { throw simulatedOnly("setParent(...)"); },
        get localPosition() { return host.localPositionOf(entity) ?? Vec3.zero; },
        get localRotation() { return host.localRotationOf(entity) ?? Quat.identity; },
        get localScale() { return host.localScaleOf(entity) ?? Vec3.one; },
        get position() { return host.positionOf(entity) ?? Vec3.zero; },
        get rotation() { return host.rotationOf(entity) ?? Quat.identity; },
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
            const { componentName, part, key } = slot;
            Object.defineProperty(object, key, part === null ? {
                get() {
                    throw new PurrError("PWB0016", `${info.name}.${key} is a collider of its own that no TypeScript of the game names, so the match ` +
                        "doesn't keep which it is. Add the file that reads it to tsconfig.json.");
                },
            } : { enumerable: true, get: () => host.componentOf(entity, componentName, part) });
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
    Object.defineProperty(type, EVENT, { configurable: true, value: Object.freeze(info) });
    boundEvents.set(info.name, { type, info });
}
/** @internal What @purrnet/vite's build adds after an input class, whose objects the page gives `sim.setInput`. */
export function bindInput(type, info) {
    Object.defineProperty(type, INPUT, { value: Object.freeze(info) });
}
/** @internal What the build said of `input`'s class, or null for anything but an input's object. */
export function inputInfo(input) {
    if (!(input instanceof Input))
        return null;
    return input.constructor[INPUT] ?? null;
}
/** @internal Makes the events of `type` the page's handlers are handed: objects of its class, whose constructor refuses the page's own `new`. */
export function eventMaker(type) {
    const Made = function () { };
    Made.prototype = type.prototype;
    return fill => {
        const event = new Made();
        fill(event);
        return Object.freeze(event);
    };
}
/** @internal The running simulations, which a class's statics read. */
export function hostStarted(host) { hosts.push(host); }
export function hostStopped(host) { hosts = hosts.filter(h => h !== host); }
/** `field` of a simulated class's objects on the page: `purr` of the entity's `component`, as the last frame showed it. */
function bindField(proto, field, component, purr) {
    let of, schema = -1; // Whose `at` is, and by which of its schemas
    let at = null;
    Object.defineProperty(proto, field, {
        configurable: true,
        get() {
            const host = this[HOST];
            if (host !== of || host.schemaGen !== schema) {
                at = host.fieldAt(component, purr);
                of = host;
                schema = host.schemaGen;
            }
            return host.fieldOf(this[ENTITY], at);
        },
        set(_) { throw pageWrites(this, field); },
    });
}
/** A getter or a setter the page hasn't says so, where JavaScript would give undefined for it, or keep a value of the page's own. */
function hideAccessor(on, name, of, get, set) {
    const has = Object.getOwnPropertyDescriptor(on, name);
    const reads = get ? () => { throw new PurrError("PWB0015", `The page can't read ${of}'s ${name}. Read a field instead.`); } : has?.get;
    const sets = set ? () => { throw new PurrError("PWB0015", `The page can't set ${of}'s ${name}. Change it in a @command method the page calls.`); } : has?.set;
    Object.defineProperty(on, name, { configurable: true, ...reads && { get: reads }, ...sets && { set: sets } });
}
/** What a call of a command as a method sends. `asking` names the method in messages, and `named` its values in the order they're passed. */
function sends(asking, command, named, more = "") {
    const values = Object.keys(named), sentAs = Object.values(named);
    return (host, given, entity) => {
        if (given.length > values.length) {
            throw new PurrError("PWB0013", `${asking} takes ${values.length ? values.join(", ") : "nothing"}, not ${given.length} values.${more}`);
        }
        const sent = {};
        sentAs.forEach((value, i) => { if (given[i] !== undefined)
            sent[value] = given[i]; });
        host.sendCommand(command, sent, entity);
    };
}
/** @internal A command for no entity, called on its class or its namespace: `Score.add(5)`, `Duel.restart()`. It goes to the page's match. */
export function sendsToMatch(asking, command, named, more) {
    const send = sends(asking, command, named, more);
    return (...given) => {
        const running = hosts.filter(h => h.matchesGame(command.game));
        if (!running.length)
            throw new PurrError("PWB0013", `${asking} needs a running match. Call it once the match started, and before it's closed.`);
        if (running.length > 1) {
            throw new PurrError("PWB0013", `${asking} can't tell which of this page's ${running.length} matches to send to. ` +
                `Name it: sim.send(${command.name}, { ${Object.values(named).join(", ")} }).`);
        }
        send(running[0], given);
    };
}
/**
 * @internal What @purrnet/vite's build adds after a simulated class: binds it to its component, singleton and commands
 * in the game's module, so the page reads its fields from the match and its commands are sent. A .purr component's too.
 */
export function bindSimulated(type, info) {
    Object.defineProperty(type, SIMULATED, { configurable: true, value: Object.freeze(info) });
    classFields.delete(type);
    ownFields.delete(type);
    const simulated = type.prototype instanceof Simulated;
    if (simulated)
        boundClasses.push({ type: type, info });
    const proto = type.prototype;
    for (const [field, purr] of Object.entries(info.fields))
        bindField(proto, field, info.component, purr);
    for (const [field, purr] of Object.entries(info.staticFields)) {
        const fallback = type[field];
        Object.defineProperty(type, field, {
            configurable: true,
            get() {
                const host = hosts.find(h => h.matchesGame(info.game));
                const all = host && info.statics ? host.singleValues(info.statics) : undefined;
                return all && purr in all ? all[purr] : fallback;
            },
            set(_) {
                throw new PurrError("PWB0015", `The page can't set ${info.name}.${field}. Change it in a @command method the page calls.`);
            },
        });
    }
    for (const { name, isStatic, get, set } of info.hidden ?? [])
        hideAccessor(isStatic ? type : proto, name, info.name, get, set);
    const more = simulated ? " Pass entity references explicitly. Omit physics components, PurrAnimator and the final sender?: Sender. The match supplies them." : "";
    for (const [name, { command, values: named }] of Object.entries(info.commands)) {
        if (!command.perEntity) { // A static one, called on the class: Score.add(5)
            Object.defineProperty(type, name, { configurable: true, writable: true, value: sendsToMatch(`${info.name}.${name}`, command, named, more) });
            continue;
        }
        const send = sends(`${info.name}.${name}`, command, named, more);
        Object.defineProperty(proto, name, {
            configurable: true,
            writable: true,
            value(...given) {
                if (!(this instanceof Simulated || this instanceof SharedComponent) || !this[HOST]) {
                    throw new PurrError("PWB0013", `${info.name}.${name} must be called on an entity from sim.entities(${info.name}), not ${described(this)}`);
                }
                send(this[HOST], given, this[ENTITY]);
            },
        });
    }
    if (info.workers?.length)
        bindWorkers(type, info, info.workerHost);
    // A `@view async` method: not called again for an object while its last call there waits (three calls it each frame)
    for (const name of info.waits ?? []) {
        const view = Object.getOwnPropertyDescriptor(proto, name)?.value;
        if (typeof view !== "function")
            continue;
        const waits = new ViewWaits();
        const value = function (model) {
            if (waits.waiting(this))
                return;
            const wait = waits.enter(this);
            let returned;
            try {
                returned = view.call(this, model);
            }
            finally {
                waits.leave(wait, returned);
            }
        };
        Object.defineProperty(value, "length", { value: view.length }); // Whether it takes the model (instances)
        Object.defineProperty(proto, name, { configurable: true, writable: true, value });
    }
}
/**
 * @internal Which objects a `@view async` method still waits for: it isn't called again for one until the Promise its
 * last call there returned is settled. What it rejects with is reported once, as an error nothing caught is.
 */
export class ViewWaits {
    states = new WeakMap();
    waiting(of) {
        return this.states.get(of)?.pending === true;
    }
    /**
     * `of`'s view is about to be called: its call is the one that runs until `leave`, so a worker's task awaited in
     * it is known to be this call's. One state an object, so a frame's call makes no closure.
     */
    enter(of) {
        let wait = this.states.get(of);
        if (!wait) {
            const states = this.states;
            const made = {
                pending: false,
                serial: 0,
                before: null,
                // A task this call awaits was cancelled, so the call never goes on: the next frame calls the view again,
                // with a state of its own, and nothing this call still does is taken for that one
                forget: () => {
                    made.pending = false;
                    if (states.get(of) === made)
                        states.delete(of);
                },
                done: () => { made.pending = false; },
                failed: (error) => {
                    made.pending = false;
                    reportViewError(error);
                },
            };
            this.states.set(of, wait = made);
        }
        wait.pending = true;
        wait.serial++;
        wait.before = running;
        running = wait;
        return wait;
    }
    /** The call `enter` began returned `returned` (nothing where it threw): a Promise is waited for. */
    leave(wait, returned) {
        running = wait.before;
        wait.before = null;
        if (!returned || typeof returned.then !== "function") {
            wait.pending = false;
            return;
        }
        returned.then(wait.done, wait.failed);
    }
}
/** What a `@view async` method rejected with, said once: as the page hears an error nothing caught. */
function reportViewError(error) {
    // The work went with its game (built again, or closed): where the view is called again, it starts it again
    // ...and a program that stopped says so from every frame() already
    if (error instanceof PurrError && (error.code === "PWB0019" || error.code === "PWB0005"))
        return;
    const report = globalThis.reportError;
    if (typeof report === "function")
        report(error);
    else
        setTimeout(() => { throw error; });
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
                bindField(proto, f.name, info.component, f.name);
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
                        return active ? active.singleValuesByName(staticsName)?.[purrName] : undefined;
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