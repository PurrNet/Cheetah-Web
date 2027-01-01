// A game on the page: purr.js runs its program (built by purr web), whose frames the page runs from its own loop
// (`sim.frame()`), handing it the page's devices and reading what it shows from the frame's view packet.
import { boundClasses, boundEntities, boundEvents, definedEntityObject, entityInfo, entityOfObject, eventInfo, eventMaker, fieldsAreComponents, fieldsOfClass, hostStarted, hostStopped, Input, inputInfo, refreshSimulatedBindings, simulatedInfo, simulatedObject, ViewWaits, SharedComponent, } from "./authoring.js";
import { componentsRead, componentView, partView } from "./components.js";
import { Authentication, keepAuthenticator, namedAuthenticator } from "./authentication.js";
import { described, PurrError } from "./errors.js";
import { CHECKPOINT_AT, CHECKPOINT_ROOM, DISCONNECT_REASONS, SESSION_EVENT_AT, SESSION_EVENT_ROOM, SESSION_STATES, SessionKind, SessionRequest, STATUS_AT, STATUS_ROOM, TRAVEL_AT, TRAVEL_ROOM, TRAVEL_STATES, WorkState } from "./embed.g.js";
import { reportFailure } from "./failure.js";
import { Quat, Vec2, Vec3 } from "./math.js";
import { localConsole } from "./local-commands.js";
import { attachConsole } from "./console.js";
import { KEYS, PageDevices } from "./input.js";
import { FramePacket, PacketEntity } from "./packet.js";
import { hearPacket, hearPackets, sendPacket } from "./packets.js";
import { f32, textAt, u32, utf8 } from "./page.js";
import { ComponentRows } from "./rows.js";
import { countMatch, transportOf } from "./telemetry.js";
import { hasClasses, keepStructs, Values } from "./values.js";
// ...as the program's --hosting says each
const HOSTING_WORDS = { "single-player": "single", consensus: "consensus", "player-hosted": "player", "dedicated-server": "dedicated" };
const LATE_JOINERS = ["checked", "always-checked", "never-checked"];
const LATE_JOIN_LIMIT = 20, LATE_JOIN_MOST = 3600;
function checkLateJoiners(how, name) {
    if (!LATE_JOINERS.includes(how)) {
        throw new PurrError("PWB0010", `${name} must be "checked", "always-checked" or "never-checked", not ${described(how)}`);
    }
}
/** @param how What late joiners are, undefined for the game's own setting, which a limit alone can't go with. */
function checkLateJoinLimit(seconds, how, name) {
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > LATE_JOIN_MOST) {
        throw new PurrError("PWB0010", `${name} must be a whole number of seconds from 1 to ${LATE_JOIN_MOST}, not ${described(seconds)}. For no limit, use lateJoiners: "always-checked".`);
    }
    if (how !== "checked") {
        throw new PurrError("PWB0010", `${name} is only used with lateJoiners: "checked", and lateJoiners is ${how === undefined ? "the game's own setting" : `"${how}"`}. Set lateJoiners to "checked" first.`);
    }
}
const failed = (message, reason = "failed") => ({ ok: false, reason, message, room: "" });
// What Session's events are heard by, whichever simulation runs: a page may listen before its game loads
const sessionHearers = {
    onConnected: new Set(),
    onDisconnected: new Set(),
    onRoomChanged: new Set(),
    onPlayerJoined: new Set(),
    onPlayerLeft: new Set(),
    onHostChanged: new Set(),
};
function listen(event, takes, listener) {
    if (typeof listener !== "function") {
        throw new PurrError("PWB0010", `Session.${event} needs a function${takes && ` that takes ${takes}`}, not ${described(listener)}`);
    }
    const hearers = sessionHearers[event];
    const hearer = (value) => listener(value); // One listener given twice hears twice, and each stops by itself
    hearers.add(hearer);
    return () => { hearers.delete(hearer); };
}
function tell(hearers, value) {
    for (const hearer of [...hearers])
        hearer(value);
}
const NO_TEXTS = Object.freeze({});
const BUILD_AGAIN = "The page's bundle and the game were built from different code. Build the game again (`purr web`, or let " +
    "the dev server finish), then reload the page without its cache.";
const NO_PLACE = { position: null, rotation: null, scale: null, body3dPosition: null, body3dRotation: null,
    body2dPosition: null, body2dAngle: null, owner: null };
const NOTHING_IN_HAND = new Uint8Array(1);
class WorkQueue {
    reloads;
    /** `reloads`: the program that runs its work can be replaced (startAgain), so each keeps its inputs' bytes. */
    constructor(reloads) {
        this.reloads = reloads;
    }
    game;
    schema;
    boundValues;
    /** The game's workers by name, each one's place in the schema's list, which is its number. */
    workerOf = new Map();
    /** The work the page started and still awaits, by its number. Empty, a frame asks the game nothing of work. */
    works = new Map();
    /** Where a result's packet is read: its own, apart from the frame's. */
    workPacket = null;
    bind(game, schema, values) {
        this.game = game;
        this.schema = schema;
        this.boundValues = values;
        this.workerOf.clear();
        schema.workers?.forEach((worker, i) => this.workerOf.set(worker.name, i));
    }
    get pending() { return this.works.size !== 0; }
    /**
     * @internal SimulatedHost's: starts the game's worker `worker` with `values` (a class's `@worker`).
     * Its inputs are written as the schema lays that worker's inputs out, as a command's values are.
     */
    startWork(worker, asking, values, written, priority, resolve, reject) {
        const place = this.workerOf.get(worker);
        if (place === undefined) {
            throw new PurrError("PWB0018", `${asking} can't start: the running game has no worker ${worker}. ${BUILD_AGAIN}`);
        }
        const { inputs, result, shape } = this.schema.workers[place];
        const bytes = inputs >= 0 ? this.boundValues.write(inputs, asking, values, NO_TEXTS, written) : null;
        if (bytes && bytes.length >= this.game.most) {
            throw new PurrError("PWB0013", `${asking} was passed ${bytes.length} bytes of values, and a worker takes 64 MiB at most. Pass less.`);
        }
        const number = this.game.start(place, priority, bytes);
        if (!number) {
            throw new PurrError("PWB0018", `${asking} can't start: ${utf8(this.game.refused())}`);
        }
        const work = { resolve, reject, asking, worker, shape: shape ?? "", inputs: this.reloads ? bytes : null, priority,
            again: false, result, number };
        this.works.set(number, work);
        return work;
    }
    /**
     * The next build's program took the place of the one that ran the work (bind): what is pending starts there with the
     * same inputs, in its worker of the same name. Where that takes or returns others, or is gone, the program refuses it.
     */
    startAgain() {
        if (!this.works.size)
            return;
        const pending = [...this.works.values()];
        this.works.clear();
        for (const work of pending) {
            work.number = this.game.again(work.worker, work.shape, work.priority, work.inputs);
            if (!work.number) {
                work.reject(new PurrError("PWB0019", `${work.asking} has no result: ${utf8(this.game.refused())}`));
                continue;
            }
            work.again = true;
            work.result = this.schema.workers?.[this.workerOf.get(work.worker) ?? -1]?.result ?? -1;
            this.works.set(work.number, work);
        }
    }
    /**
     * @internal SimulatedHost's: a task was cancelled. Its work is ended in the game (one that waits never starts, one
     * that runs stops soon) and forgotten here, so nothing is settled. Work that is done, or went with its program
     * (whose next one counts its work from the same number), isn't among `works` any more, and nothing happens.
     */
    endWork(started) {
        const work = this.awaitedWork(started);
        if (!work)
            return;
        this.works.delete(work.number);
        this.game.end(work.number);
    }
    /** @internal SimulatedHost's: the priority of work that still waits for a thread. The game leaves one that runs as it is. */
    workPriority(started, priority) {
        const work = this.awaitedWork(started);
        if (!work)
            return;
        work.priority = priority;
        this.game.priority(work.number, priority);
    }
    /** `started` if it is work this simulation still awaits. */
    awaitedWork(started) {
        const work = started;
        return this.works.get(work.number) === work ? work : undefined;
    }
    /**
     * Each work that stopped being pending since this was last asked: its Promise settled with what the worker
     * returned, read where the game has it, and the game told the page is done with it.
     */
    takeWork() {
        for (;;) {
            const number = this.game.next();
            if (!number)
                return;
            const work = this.works.get(number);
            if (!work) {
                this.game.end(number);
                continue;
            }
            const { state, bytes } = this.game.result(number);
            this.works.delete(number);
            let value;
            let error = null;
            if (state === WorkState.Result) {
                try {
                    value = this.workValue(bytes, work);
                }
                catch (thrown) {
                    error = thrown;
                }
            }
            else {
                // Refused by the program it was started in, or by one that took that one's place while it ran
                error = new PurrError(work.again ? "PWB0019" : "PWB0018", `${work.asking} has no result: ${utf8(this.game.refused())}`);
            }
            this.game.end(number); // The result's bytes were the game's until here
            if (error)
                work.reject(error);
            else
                work.resolve(value);
        }
    }
    /** What a finished work returned: its result's packet has one section, of the worker's result type, whose `value` it is. */
    workValue(bytes, work) {
        if (work.result < 0)
            return undefined;
        const packet = this.workPacket ??= new FramePacket();
        const problem = packet.parse(bytes);
        const section = problem ? undefined : packet.sections.get(work.result);
        if (!section)
            throw new PurrError("PWB0007", `${work.asking}'s result can't be read. ${problem ?? BUILD_AGAIN}`);
        return this.boundValues.read(packet, work.result, section.values).value;
    }
    /** Every work still awaited ends with no result: the program that ran it is going. */
    dropWork(why) {
        if (!this.works.size)
            return;
        const dropped = [...this.works.values()];
        this.works.clear();
        for (const work of dropped)
            work.reject(why(work.asking));
    }
}
/** The page's one simulation, while it's loading or running: purr.js runs one program a page. */
let current = null;
/**
 * A running game: reads what the match shows this frame, hears its events and sends it commands. `Simulation.load`
 * starts one.
 */
export class Simulation {
    /** The game this runs. */
    _game;
    /** The game it runs. */
    get game() { return this._game; }
    /** Each simulated class's objects, one an entity, made as the page first asks for it. */
    objects = new Map();
    /** Each defined entity bundle's live objects, one per entity, made as the page first asks for it. */
    definedObjects = new Map();
    /** @internal Incremented whenever `applySchema` runs, invalidating inline type caches on getters. */
    schemaGen = 0;
    /** The fields bound classes read, by component and name (fieldAt), and those every entity's place is read by. */
    fields = new Map();
    /** `componentField`'s, by the component's name in the game: found once a schema. */
    namedFields = new Map();
    place = NO_PLACE;
    singletonTypeCache = new Map();
    classGen = 1;
    /** The first byte of the packet in hand, which is there no more once the program's memory grew (its buffer is another then). */
    inHand = NOTHING_IN_HAND;
    /** The game's PurrPageCamera, where an input's sample reads `devices.camera` or `devices.screen`; -1 for none. */
    cameraNumber = -1;
    /** The camera the page draws with (pageCamera): clip space to the world by columns, where it is, the way it looks. */
    cameraToWorld = null;
    cameraPlace = new Float64Array(6);
    /** Frames run with no camera given, to say once that none is. */
    cameraMissing = 0;
    /** The camera the page named (load's `camera`, or `sim.camera(...)`): asked each frame, over the one drawn. */
    namedCamera = null;
    /** Where PurrPageCamera's fields are: toWorld0..3, position, forward, screen (-1 for one it hasn't). */
    cameraOffsets = [];
    /** Whether the game's inputs carry the page's camera. */
    sendsCamera = false;
    /** The camera last drawn with, as purr_embed_player_camera takes it, and whether there has been one. */
    playerCamera = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    cameraKnown = false;
    page;
    options;
    previousHashes = new Set();
    desyncCheckOn = false;
    smoothing = 1;
    late; // Undefined for the game's own setting
    lateLimit = LATE_JOIN_LIMIT;
    timeTravelKeepSeconds = 0;
    devices;
    devConsole;
    packet = new FramePacket(this);
    typeOf = new Map();
    /** Each local part's component: the packet has the part where it has the component, and is asked for that. */
    partOf = new Map();
    schema;
    bundled = new Set();
    /** The page's methods that hear each event, by its type; made again when more classes are bound. */
    hearers = new Map();
    /** Those that hear it once the server confirmed its tick (@verified). */
    verifiedHearers = new Map();
    hearersOf = -1;
    /** What the page asked to hear with `on`, for as long as it does. */
    askedToHear = [];
    staticViews = [];
    /** Each static `@view async` method's waits, by `Class.method`: kept when the hearers are bound again. */
    viewWaits = new Map();
    workQueue = new WorkQueue(true);
    /** The bound classes of this game, with their component's type. */
    classes = [];
    values;
    /** Simulated TypeScript sees numeric enums. Raw game.js descriptors expose their string unions. */
    boundValues;
    /** Page-bound reads: numeric enums, entities resolved to their Simulated objects, structs and lists frozen. */
    pageValues;
    /** As boundValues, an entity as the object of its class: what `get` reads a simulated class with. */
    classValues;
    /** The fields `get` was asked for by name, by what it was given and the name. */
    asked = new Map();
    listeners = [];
    /** Schema types wanted in the view packet: little-endian 64-bit word bitset stored as u32 pairs. */
    wanted = new Uint32Array(0);
    /** The loaded game. */
    sent = new Uint32Array(0);
    /** Names of wanted types, kept so a layout change remaps them by name. */
    wantedNames = new Set();
    wantedDirty = false;
    wantedSent = false;
    sentAll = true;
    viewWantEnabled = true;
    lastGameHash = null;
    closed = false;
    reloadNumber = 0;
    pendingHotReload = null;
    failure = null;
    lastStatus = null;
    statusFrame = -1;
    /** A player's next build is joining the match again: till then, and no longer than this, the page shows the last frame. */
    heldUntil = 0;
    editsHeard = null;
    registers = null;
    /** The build the dev server was asked to register, "" for none. */
    registering = "";
    authentication = null;
    // Session: what its events told last, the calls of join and open that aren't over by their requests' numbers, and
    // those that wait for the match this page's own address joins
    toldRoom = "";
    here = [];
    /** The next build goes on with the last one's match: what it tells of that was told before. */
    goesOn = false;
    /** The match this page is in was told to the telemetry. */
    matchCounted = false;
    awaited = new Map();
    invited = [];
    framedAt = 0;
    driver;
    /** @internal Made by load(), through create(). */
    constructor(game, page, schema, options) {
        this._game = game;
        this.page = page;
        this.options = options;
        this.devices = new PageDevices(window, options.canvas ?? null);
        if ((typeof __PURR_CONSOLE__ === "undefined" || __PURR_CONSOLE__) && page.host.has("console")) {
            this.devConsole = attachConsole(game.name, options.consoleKey === undefined ? "Backquote" : options.consoleKey ?? "", localConsole(this, (line, mode) => new TextDecoder().decode(this.page.host.console(line, mode)?.slice())), open => this.devices.capturing = open);
        }
        this.namedCamera = options.camera ?? null;
        this.applySchema(schema);
        this.authenticate(); // Before its first frame: the match it starts with asks too
        if (options.desyncCheck)
            this.setDesyncCheck(true);
        if (options.correctionSmoothing !== undefined)
            this.correctionSmoothing = options.correctionSmoothing;
        this.late = options.lateJoiners; // The program has these from its start (boot)
        this.lateLimit = options.lateJoinLimit ?? LATE_JOIN_LIMIT;
        if (options.checkpoint && options.checkpoint.byteLength > 0) {
            this.loadCheckpoint(options.checkpoint);
        }
        if (options.timeTravel?.keepSeconds && options.timeTravel.keepSeconds > 0) {
            this.setTimeTravel(options.timeTravel.keepSeconds);
        }
        hostStarted(this);
    }
    authenticate() {
        const authenticator = namedAuthenticator(this._game);
        this.authentication = authenticator ? new Authentication(authenticator, this.page.host) : null;
    }
    /**
     * How softly objects move to their right place after a wrong prediction. 1 adapts to the player's ping, 2 takes twice
     * as long, 0 jumps at once. Changes only what this page shows.
     */
    get correctionSmoothing() {
        return this.smoothing;
    }
    set correctionSmoothing(scale) {
        this.check();
        this.smoothing = scale;
        this.page.host.ask("correction_smoothing", scale);
    }
    /**
     * How this page joins a Consensus match that's under way, over the game's own setting, or undefined for that. It
     * applies to the next join, so a game can always check its ranked matches and never those among friends.
     */
    get lateJoiners() {
        return this.late;
    }
    set lateJoiners(how) {
        this.check();
        if (how !== undefined)
            checkLateJoiners(how, "Simulation.lateJoiners");
        this.late = how;
        this.sayLateJoin();
    }
    /**
     * With `lateJoiners` at "checked", how many seconds this page may take to play the match from its start before it
     * takes a player's copy instead: 1 to 3600. Set `lateJoiners` to "checked" first: the others have no limit.
     */
    get lateJoinLimit() {
        return this.lateLimit;
    }
    set lateJoinLimit(seconds) {
        this.check();
        checkLateJoinLimit(seconds, this.late, "Simulation.lateJoinLimit");
        this.lateLimit = seconds;
        this.sayLateJoin();
    }
    // As purr_embed_late_join takes it
    sayLateJoin() {
        this.page.host.ask("late_join", this.late === "checked" ? this.lateLimit : this.late === "always-checked" ? -1 : this.late === "never-checked" ? -2 : 0);
    }
    /** Turns the desync check on or off. It runs each tick twice and reports fields that differ. */
    setDesyncCheck(on) {
        this.check();
        this.desyncCheckOn = on;
        this.page.host.ask("desync_check", on ? 1 : 0);
    }
    /** Keeps the last `keepSeconds` of ticks for time travel and recording. 0 turns it off. */
    setTimeTravel(keepSeconds) {
        this.check();
        this.timeTravelKeepSeconds = keepSeconds;
        this.page.host.ask("travel_keep", keepSeconds);
    }
    /** Pauses the match or replay. */
    pause() {
        this.check();
        return !!this.page.host.ask("pause", 1);
    }
    /** Resumes the match from its latest tick, or the replay. */
    resume() {
        this.check();
        return !!this.page.host.ask("pause", 0);
    }
    /** While paused, runs one tick. */
    step() {
        this.check();
        return !!this.page.host.ask("step");
    }
    /** While paused or replaying, selects the world after `tick` ticks. On success, `travel.shown` and
     * `travel.hash` update immediately. The next `frame()` refreshes the fields read through `entities()`. */
    showTick(tick) {
        this.check();
        return !!this.page.host.ask("show", tick >>> 0);
    }
    /** While paused on an earlier tick, continues the match from there. */
    continueFromHere() {
        this.check();
        return !!this.page.host.ask("continue");
    }
    /** The match's recording (`.purrrec`), or null if there's none. */
    recording() {
        this.check();
        return this.page.host.recording()?.slice() ?? null;
    }
    /** Opens a `.purrrec` recording, paused on its first tick. */
    replay(bytes) {
        this.check();
        return bytes.byteLength > 0 && !!this.page.host.ask("replay", bytes);
    }
    /** Ends replay mode and returns to the match. */
    endReplay() {
        this.check();
        this.page.host.ask("replay_end");
    }
    /** The world at the tick on screen, without blending, or null. */
    inspect() {
        this.check();
        return this.page.host.inspect()?.slice() ?? null;
    }
    /** Saves the match as a checkpoint. Returns null if it can't. */
    saveCheckpoint() {
        this.check();
        const saved = this.page.host.checkpointSave()?.slice() ?? null;
        if (!saved)
            this.checkpointFailed();
        return saved;
    }
    /** Why there's no checkpoint, or none was loaded, on the page's console. */
    checkpointFailed() {
        const made = this.page.host.checkpoint();
        const why = made ? `${textAt(made, CHECKPOINT_AT.said, CHECKPOINT_ROOM.said)}.` : utf8(this.page.host.refused());
        if (why)
            console.warn(`purr: ${why}`); // Nothing to say of a program built without checkpoints
    }
    /**
     * Restores a checkpoint, converting it if the game's data layout changed. Returns false if it can't be restored.
     * Call `frame(0)`, or wait for the next `frame()`, before reading fields.
     */
    loadCheckpoint(bytes) {
        this.check();
        this.statusFrame = -1;
        this.lastStatus = null;
        this.clearReadCache();
        if (this.page.host.ask("checkpoint_load", bytes))
            return true;
        this.checkpointFailed();
        return false;
    }
    /**
     * Swaps in a new build of the game without reloading the page, keeping the match's state. Returns true if the state
     * carried over. Everyone in a Consensus room runs the same build, so there it waits until this page left the room.
     */
    async reload(nextGame, nextPage) {
        this.check();
        checkGame(nextGame);
        const request = ++this.reloadNumber;
        let page;
        let schema;
        if (nextPage) {
            page = nextPage;
            if (!page.host.ready())
                throw new PurrError("PWB0003", "Can't reload. The new build isn't ready.");
            schema = programSchema(nextGame, page.host.work);
        }
        else {
            if (typeof window === "undefined" || typeof document === "undefined") {
                throw new PurrError("PWB0001", "Simulation.reload only works in a web page");
            }
            let nextRuntime = null;
            const started = await boot(nextGame, { ...this.options, start: false }, () => (nextRuntime && this.page === nextRuntime ? this : null), !!this.page.room);
            nextRuntime = started.page;
            page = started.page;
            schema = started.schema;
            if (this.closed || request !== this.reloadNumber) {
                page.dispose?.();
                return false;
            }
        }
        if (this.hostless) {
            window.dispatchEvent(new CustomEvent("purr:waits")); // A dev server's page says so
            while (this.hostless && request === this.reloadNumber)
                await new Promise(done => setTimeout(done, 100));
            if (this.closed || request !== this.reloadNumber) {
                page.dispose?.();
                return false;
            }
        }
        // The old game may have advanced while the replacement was downloading.
        const { server, state } = this.status;
        let checkpoint;
        let carry;
        let input; // The last one setInput set, which the next program sends on: a page may set one only once
        try {
            checkpoint = server ? this.saveCheckpoint() : null; // Another machine's match isn't this page's to save
            input = this.page.host.inputKept()?.slice() ?? null;
            carry = this.page.room ? this.page.host.carry()?.slice() ?? null : null;
        }
        catch (error) {
            if (!nextPage)
                page.dispose?.();
            throw error;
        }
        if (this._game.name === nextGame.name)
            this.previousHashes.add(this._game.typesHash);
        const room = carry !== null && page !== this.page && page.host.has("carried")
            && (page.takeRoom?.(this.page) ?? false);
        const replaced = page !== this.page;
        if (replaced) {
            this.page.dispose?.();
            this.goesOn = state === "connected";
            this.endAsked("The game was built again before this was done. Try again.");
        }
        keepAuthenticator(this._game, nextGame);
        keepStructs(this._game, nextGame);
        this._game = nextGame;
        this.page = page;
        this.packet.hold(schema.typesHash === this.schema.typesHash);
        this.takeInHand();
        this.applySchema(schema);
        if (replaced)
            this.workQueue.startAgain(); // It went with the program that ran it
        this.authenticate();
        this.devConsole?.begin();
        if (this.desyncCheckOn)
            this.setDesyncCheck(true);
        if (this.smoothing !== 1)
            this.correctionSmoothing = this.smoothing;
        if (this.late !== undefined)
            this.sayLateJoin();
        // The match goes on in the room it's in: a player joins it again as who they were, and a server's players come
        // back to it.
        const carried = room && !!page.host.ask("carried", carry);
        if (room && !carried)
            page.leaveRoom?.();
        this.heldUntil = carried && !server ? performance.now() + 5000 : 0;
        let restored = carried && !server;
        if (!restored && checkpoint !== null && checkpoint.byteLength > 0)
            restored = this.loadCheckpoint(checkpoint);
        else if (!restored && state === "offline" && page.host.has("request")) {
            this.request(SessionRequest.Leave, "reload"); // The last build was in no match, and this one may join the page's (?join=)
            while (page.host.sessionNext()) { /* ...which nobody hears of */ }
            restored = true;
        }
        if (!restored && server && page.host.has("request"))
            this.request(SessionRequest.Start, "reload"); // Its match can't go on in this build: a new one
        if (input)
            page.host.ask("input_again", input);
        if (this.registers)
            this.registered(this.registers);
        if (this.timeTravelKeepSeconds > 0)
            this.setTimeTravel(this.timeTravelKeepSeconds);
        this.lastGameHash = null;
        this.statusFrame = -1;
        this.lastStatus = null;
        this.clearReadCache();
        this.onLayoutReload(this.schema);
        refreshSimulatedBindings(this, this.schema.types);
        if (this.viewWantEnabled)
            this.sendWant();
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("purr:reloaded", { detail: { typesHash: nextGame.typesHash, restored } }));
        }
        return restored;
    }
    /** @internal Boots `nextGame` beside the running build, for reload to put it in with no wait. */
    async prepare(nextGame) {
        this.check();
        checkGame(nextGame);
        let page = null;
        const started = await boot(nextGame, { ...this.options, start: false }, () => (page && this.page === page ? this : null), !!this.page.room);
        page = started.page;
        return { game: nextGame, page };
    }
    /** @internal Edits shared in a match (purr_embed_edits_next), for a dev server's page: its lines, after a frame. */
    hearEdits(heard) {
        this.editsHeard = heard;
    }
    /** @internal What the dev server's tool answered (purr_embed_edits_take): false for a line that's the page's to do. */
    takeEdits(line) {
        return this.closed || this.page.host.ask("edits_take", line) === 1;
    }
    /** @internal Has the match's systems and views timed, for a dev server's page of it (purr_embed_profile). */
    timed(on) {
        if (!this.closed)
            this.page.host.ask("profile", on ? 1 : 0);
    }
    /** @internal Where the time of the last `seconds` went, or of all since this was asked to `clear` for 0. */
    timeSpent(seconds, clear) {
        if (this.closed)
            return null;
        if (clear)
            this.page.host.ask("profile_clear");
        return this.page.host.profileWindow(seconds);
    }
    /** @internal Its Consensus rooms take a build their project doesn't know, once this has registered it. */
    registered(by) {
        this.registers = by;
        this.page.host.ask("consensus_registers", 1);
    }
    /** @internal In a Consensus room, or opening one: everyone in it runs the same build until they leave it. */
    get hostless() {
        return !this.closed && !!this.page.host.status()?.[STATUS_AT.consensus];
    }
    /** The build a room waits for, asked of the dev server once. */
    askToRegister(by) {
        const unknown = this.page.host.unregistered();
        if (!unknown) {
            this.registering = "";
            return;
        }
        const build = [...unknown.build].map(byte => byte.toString(16).padStart(2, "0")).join("");
        if (this.registering === build)
            return;
        this.registering = build;
        const page = this.page;
        const said = (why) => {
            if (this.closed || this.page !== page || this.registering !== build)
                return;
            this.registering = "";
            page.host.ask("consensus_registered", why);
        };
        by(this.options.projectKey ?? "", build, unknown.players).then(said, error => said(`The dev server didn't register the build (${error?.message ?? error}). Try again.`));
    }
    takeEditsSaid() {
        for (let i = 0; i < 64 && this.editsHeard; i++) {
            const line = this.page.host.editsNext();
            if (!line)
                return;
            this.editsHeard(new TextDecoder().decode(line.slice()));
        }
    }
    /** Swaps a new build into the page's running simulation, keeping its state. Returns false if none is running, or if the build needs the page loaded again. */
    static async hotReload(nextGame, nextPage) {
        if (!current || current === "loading" || !hasClasses(nextGame))
            return false;
        // A false result makes Vite navigate. Don't let an overlapping save
        // cancel a healthy update and discard the match in that fallback.
        const sim = current;
        const update = () => sim.reload(nextGame, nextPage);
        const pending = sim.pendingHotReload ? sim.pendingHotReload.then(update, update) : update();
        sim.pendingHotReload = pending;
        try {
            return await pending;
        }
        finally {
            if (sim.pendingHotReload === pending)
                sim.pendingHotReload = null;
        }
    }
    /** State of time travel and replay. */
    get travel() {
        this.check();
        const bytes = this.page.host.travel()?.slice();
        if (!bytes) {
            return {
                state: "off", first: 0, kept: 0, last: 0, shown: 0, tickRate: 0,
                paused: false, replaying: false, playing: false,
                checked: 0, differs: 0, unreadable: 0, otherBuild: 0, background: false, followed: 0,
                hash: "0000000000000000", expected: "0000000000000000", got: "0000000000000000",
                why: "", refused: "", fieldsReset: 0, entitiesDropped: 0, tasksDropped: 0,
            };
        }
        const at = TRAVEL_AT;
        const hash = (from) => u32(bytes, from + 4).toString(16).padStart(8, "0") + u32(bytes, from).toString(16).padStart(8, "0");
        const state = TRAVEL_STATES[u32(bytes, at.state)] ?? "off";
        const playing = bytes[at.playing] !== 0;
        return {
            state,
            first: u32(bytes, at.first),
            kept: u32(bytes, at.kept),
            last: u32(bytes, at.last),
            shown: u32(bytes, at.shown),
            tickRate: u32(bytes, at.tickRate),
            paused: state === "paused" || (state === "replay" && !playing),
            replaying: state === "replay",
            playing,
            checked: u32(bytes, at.checked),
            differs: u32(bytes, at.differs),
            unreadable: u32(bytes, at.unreadable),
            otherBuild: bytes[at.otherBuild],
            background: bytes[at.background] !== 0,
            followed: bytes[at.followed],
            hash: hash(at.hash),
            expected: hash(at.expected),
            got: hash(at.got),
            why: textAt(bytes, at.why, TRAVEL_ROOM.why),
            refused: textAt(bytes, at.refused, TRAVEL_ROOM.refused),
            fieldsReset: u32(bytes, at.fieldsReset),
            entitiesDropped: u32(bytes, at.entitiesDropped),
            tasksDropped: u32(bytes, at.tasksDropped),
        };
    }
    /**
     * Loads the game. Resolves when it's ready for the first `frame()`. It's in no match until the page starts, opens or
     * joins one with `Session`, unless the `start` option starts one.
     */
    static async load(game, options) {
        const given = (options ?? {});
        checkGame(game);
        checkOptions(given, this.optionNames);
        this.checkOwnOptions(given, game);
        if (typeof window === "undefined" || typeof document === "undefined") {
            throw new PurrError("PWB0001", "Simulation.load only works in a web page. Call it from the page's own script, not on a server or in a worker.");
        }
        if (current) {
            throw new PurrError("PWB0002", "This page already has a simulation. Call close() on it before loading another.");
        }
        current = "loading";
        try {
            const simulation = await start(game, given, (page, schema) => this.create(game, page, schema, given));
            current = simulation;
            window.dispatchEvent(new CustomEvent("purr:loaded", { detail: simulation })); // A dev server's page hears it
            return simulation;
        }
        catch (error) {
            current = null;
            throw error;
        }
    }
    /** @internal The options load takes. */
    static optionNames = [
        "start", "relay", "projectKey", "hosting", "region", "lateJoiners", "lateJoinLimit", "print", "printErr", "canvas", "camera", "correctionSmoothing", "desyncCheck", "consoleKey", "timeTravel", "checkpoint",
    ];
    /** @internal A binding's options, checked by its class. */
    static checkOwnOptions(_options, _game) { }
    /** @internal */
    static create(game, page, schema, _options) {
        return new Simulation(game, page, schema, _options);
    }
    /**
     * Runs a frame: reads the page's devices, runs the ticks that are due and updates what's shown. Call it once per frame
     * from the page's loop (`renderer.setAnimationLoop`), before drawing.
     */
    frame() {
        this.check();
        const host = this.page.host;
        if (!host.ready())
            return;
        if (this.hearersOf !== boundClasses.length)
            this.bindHearers();
        if (this.wantedDirty && this.viewWantEnabled)
            this.sendWant();
        const input = this.devices.read();
        const [width, height] = this.devices.size();
        if (this.namedCamera && (this.cameraNumber >= 0 || this.sendsCamera))
            this.askNamedCamera(this.namedCamera);
        if (this.cameraNumber >= 0)
            this.writeCamera(width, height);
        if (this.cameraKnown && this.sendsCamera)
            host.ask("player_camera", ...this.playerCamera);
        this.missCamera();
        this.framedAt = performance.now();
        host.frame(0, width, height, input);
        if (this.failure)
            throw this.failure;
        this.syncPacket();
    }
    /**
     * @internal The camera the page draws with, which `devices.camera` asks in an input's sample: `toWorld` (16
     * numbers, by columns, as Three.js's Matrix4.elements) takes clip space to the world (the camera's world matrix
     * times its projection's inverse), `position` where it is and `forward` the way it looks. `@purrnet/three` gives
     * the camera each frame was drawn with, and that camera itself (`camera`), whose place, turn and lens every input
     * carries.
     */
    pageCamera(toWorld, position, forward, camera) {
        if (camera)
            this.takeCamera(camera);
        this.cameraToWorld ??= new Float64Array(16);
        for (let i = 0; i < 16; i++)
            this.cameraToWorld[i] = toWorld[i] ?? 0;
        const place = this.cameraPlace;
        place[0] = position.x;
        place[1] = position.y;
        place[2] = position.z;
        place[3] = forward.x;
        place[4] = forward.y;
        place[5] = forward.z;
    }
    /**
     * Names the camera the page draws the game with, like the `THREE.PerspectiveCamera` it gives `renderer.render(scene,
     * camera)`: what `devices.camera` asks in an input's `sample` from the next frame on. Call it again to switch
     * cameras. With `@purrnet/three` the camera the scene is drawn with is heard by itself; one named here is asked
     * instead.
     */
    camera(camera) {
        this.check();
        checkCamera(camera, "sim.camera(camera)");
        this.namedCamera = camera;
    }
    /**
     * Sets this player's input: `input` is an object of the game's `Input` class, which simulated code reads as
     * `controls: Controls`. Each call copies the fields. The next local sample takes the latest values and keeps
     * any boolean set true since the previous sample. For a tap that may end before the next frame, call setInput
     * on press and release. An `@accumulate` field is added to what was set since the previous tick, and is zero (or
     * false) in `input` afterwards. Changing the object alone sends nothing. In a game with several input classes, set
     * each on its own: the others stay as they are. Throws if `input` isn't an input of this game.
     */
    setInput(input) {
        this.check();
        const info = inputInfo(input);
        const inputs = this.schema.inputs ?? [];
        const names = inputs.map(at => this.schema.types[at].name);
        const own = names[0];
        if (!info) {
            if (input instanceof Input) {
                throw new PurrError("PWB0016", `sim.setInput was given ${described(input)}, whose class isn't part of the game. Declare the class in a file ` +
                    "that @purrnet/vite builds, as `export class Controls extends Input { ... }`.");
            }
            throw new PurrError("PWB0013", `sim.setInput needs an object of the game's input class, like ` +
                `${own ? `sim.setInput(new ${own}())` : "sim.setInput(new Controls())"}, not ${described(input)}`);
        }
        if (!this.isOurGame(info.game)) {
            throw new PurrError("PWB0008", `${info.name} is another game's input. Pass ${own ? `this game's, ${names.join(" or ")}` : "the input of the game this page loaded"}.`);
        }
        const type = inputs[names.indexOf(info.name)];
        if (type === undefined) {
            throw new PurrError("PWB0013", own ? `${info.name} isn't ${names.length > 1 ? "an input of this game" : "this game's input"}, so sim.setInput can't send it. Pass a ${names.join(" or ")}.`
                : `This game takes no input, so sim.setInput can't send ${info.name}. Read it in simulated code: @simulate move(controls: ${info.name}).`);
        }
        const into = this.scratchOf(this.schema.types[type].size);
        const values = input;
        this.values.writeInput(type, info.name, values, info.fields, into);
        if (!this.giveLocal(type, into) && this.page.host.ready()) { // A program that stopped is said by frame()
            throw new PurrError("PWB0007", `sim.setInput didn't set ${info.name}: ${utf8(this.page.host.refused())}`);
        }
        this.values.clearAccumulated(type, values, info.fields);
    }
    /** The named camera, as its world matrix was last worked out (as Three.js does to draw it). */
    askNamedCamera(camera) {
        const a = camera.matrixWorld.elements, b = camera.projectionMatrixInverse.elements;
        const toWorld = this.cameraToWorld ??= new Float64Array(16);
        // By columns, as Three.js's Matrix4.multiplyMatrices adds them up
        for (let c = 0; c < 4; c++) {
            for (let r = 0; r < 4; r++) {
                toWorld[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
            }
        }
        // Where it is, and the way it looks: down its own -z, as Three.js's Camera.getWorldDirection
        const place = this.cameraPlace;
        place[0] = a[12];
        place[1] = a[13];
        place[2] = a[14];
        const length = Math.hypot(a[8], a[9], a[10]) || 1;
        place[3] = -a[8] / length;
        place[4] = -a[9] / length;
        place[5] = -a[10] / length;
        this.takeCamera(camera);
    }
    /**
     * The camera every input carries, from the camera the page draws with, as the platform wants one said on every engine:
     * its place; its turn by Unity's convention (looking along its +z, up its +y: a Three.js
     * camera's world quaternion times half a turn about its own y), as Three.js's Euler in the order 'YXZ' (pitch, yaw,
     * roll: Y times X times Z, as purr_euler_q puts them together, read back for Three.js by PurrCameraLookingBack) in
     * degrees; its lens. A Three.js camera's lens is its own numbers (`fov`, `aspect`, `near`, `far`, and for an
     * orthographic one `(top - bottom) / 2 / zoom`); a camera of matrices alone has its lens read from its projection.
     */
    takeCamera(camera) {
        const m = camera.matrixWorld.elements;
        // The turn without the scale, as Three.js's Matrix4.decompose, turned half about its own y (its x and z columns
        // negated: looking along its +z, as sent), then Euler.setFromRotationMatrix's 'YXZ'
        let sx = Math.hypot(m[0], m[1], m[2]);
        const sy = Math.hypot(m[4], m[5], m[6]), sz = Math.hypot(m[8], m[9], m[10]);
        const det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
        if (det < 0)
            sx = -sx;
        let pitch = NaN, yaw = NaN, roll = NaN; // One scaled to nothing has no turn: the last is kept
        if (sx && sy && sz && Number.isFinite(det)) {
            const m11 = -m[0] / sx, m21 = -m[1] / sx, m31 = -m[2] / sx, m22 = m[5] / sy, m13 = -m[8] / sz, m23 = -m[9] / sz, m33 = -m[10] / sz;
            const level = Math.abs(m23) < 0.9999999, degrees = 180 / Math.PI;
            pitch = Math.asin(-Math.min(Math.max(m23, -1), 1)) * degrees;
            yaw = (level ? Math.atan2(m13, m33) : Math.atan2(-m31, m11)) * degrees;
            roll = level ? Math.atan2(m21, m22) * degrees : 0;
        }
        const three = camera;
        let fov = 0, aspect = 0, near = 0, far = 0, size = 0, orthographic = false;
        if (three.isPerspectiveCamera === true) {
            fov = three.fov ?? 0;
            aspect = three.aspect ?? 0;
            near = three.near ?? 0;
            far = three.far ?? 0;
        }
        else if (three.isOrthographicCamera === true) {
            orthographic = true;
            const zoom = three.zoom || 1, high = (three.top ?? 0) - (three.bottom ?? 0);
            size = high / 2 / zoom;
            aspect = high ? ((three.right ?? 0) - (three.left ?? 0)) / high : 0;
            near = three.near ?? 0;
            far = three.far ?? 0;
        }
        else {
            // Clip space's near and far middles, and its top and right at the near plane, taken back to the camera's own
            const e = camera.projectionMatrixInverse.elements;
            const wn = e[15] - e[11], wf = e[15] + e[11];
            near = -(e[14] - e[10]) / wn;
            far = -(e[14] + e[10]) / wf;
            const high = (e[5] + e[13] - e[9]) / (e[7] + wn) - (e[13] - e[9]) / wn;
            const wide = (e[0] + e[12] - e[8]) / (e[3] + wn) - (e[12] - e[8]) / wn;
            orthographic = Math.abs(e[11]) < 1e-12;
            aspect = high ? wide / high : 0;
            if (orthographic)
                size = high;
            else
                fov = 2 * Math.atan(high / near) * (180 / Math.PI);
        }
        const now = this.playerCamera, meter = this._game.pixels ?? 1; // Sent in meters, as every engine's is
        now[0] = m[12] / meter;
        now[1] = m[13] / meter;
        now[2] = m[14] / meter;
        now[3] = pitch;
        now[4] = yaw;
        now[5] = roll;
        now[6] = fov;
        now[7] = aspect;
        now[8] = near / meter;
        now[9] = far / meter;
        now[10] = size / meter;
        now[11] = orthographic ? 1 : 0;
        this.cameraKnown = true;
    }
    /** Says once, two seconds in, that the page hasn't said its camera, and what that leaves empty. */
    missCamera() {
        const asked = this.cameraNumber >= 0 && !this.cameraToWorld;
        if (!asked && (!this.sendsCamera || this.cameraKnown) || ++this.cameraMissing !== 120)
            return;
        console.warn((asked ? "The game's input reads devices.camera, but the page hasn't said which camera it draws with, so " +
            "the camera's answers are zero, PlayerCamera.of gives zeros for this player"
            : "The page hasn't said which camera it draws with, so PlayerCamera.of gives zeros for this player") +
            " and a replay can't show the match through their eyes. Name it: Simulation.load(game, { canvas, camera }), or " +
            "sim.camera(camera) (again to switch cameras). With @purrnet/three's Simulation, drawing its scene with " +
            "renderer.render(scene, camera) is enough. A page with no Three.js camera gives anything with its matrixWorld " +
            "and projectionMatrixInverse.");
    }
    /** PurrPageCamera, this frame's: the camera the page last drew with and the screen's size. */
    writeCamera(width, height) {
        const size = this.schema.types[this.cameraNumber]?.size ?? 0;
        if (!size)
            return;
        const view = this.scratchOf(size);
        const offsets = this.cameraOffsets;
        const toWorld = this.cameraToWorld;
        if (toWorld) {
            for (let c = 0; c < 4; c++) {
                if (offsets[c] < 0)
                    continue;
                for (let i = 0; i < 4; i++)
                    view.setFloat32(offsets[c] + i * 4, toWorld[c * 4 + i], true);
            }
            for (let part = 0; part < 2; part++) {
                if (offsets[4 + part] < 0)
                    continue;
                for (let i = 0; i < 3; i++)
                    view.setFloat32(offsets[4 + part] + i * 4, this.cameraPlace[part * 3 + i], true);
            }
        }
        if (offsets[6] >= 0) {
            view.setFloat32(offsets[6], width, true);
            view.setFloat32(offsets[6] + 4, height, true);
        }
        this.giveLocal(this.cameraNumber, view);
    }
    scratch = new DataView(new ArrayBuffer(0));
    /** `size` bytes, all 0, for a value written and given to the game at once. */
    scratchOf(size) {
        if (this.scratch.byteLength === size) {
            new Uint8Array(this.scratch.buffer).fill(0);
            return this.scratch;
        }
        return this.scratch = new DataView(new ArrayBuffer(size));
    }
    giveLocal(type, value) {
        return this.page.host.localValue(type, 0, 0, 0, 0, new Uint8Array(value.buffer)) !== 0;
    }
    /** @internal Called by purr.js after a background heartbeat frame rewrites the view packet in WASM memory. */
    backgroundFrame() {
        if (this.closed || this.failure)
            return;
        this.framedAt = performance.now();
        if (this.hearersOf !== boundClasses.length)
            this.bindHearers();
        if (this.wantedDirty && this.viewWantEnabled)
            this.sendWant();
        this.syncPacket();
    }
    syncPacket() {
        const host = this.page.host;
        if (this.closed || !host.ready())
            return;
        const view = host.view();
        if (this.packet.held && performance.now() < this.heldUntil) {
            if (!FramePacket.inMatch(view)) { // In no match yet
                if (this.workQueue.pending)
                    this.workQueue.takeWork(); // A worker needs no match
                this.authentication?.frame(); // The host asks who this is before it has it back
                if (this.editsHeard)
                    this.takeEditsSaid();
                if (this.registers)
                    this.askToRegister(this.registers);
                return;
            }
        }
        const problem = this.packet.parse(view);
        if (problem)
            throw this.fail(new PurrError("PWB0007", problem));
        this.takeInHand();
        const gameHash = this.packet.header?.gameHash ?? null;
        if (gameHash !== null && this.lastGameHash !== null && gameHash !== this.lastGameHash) {
            this.lastGameHash = gameHash;
            this.reloadLayout();
        }
        else {
            if (gameHash !== null)
                this.lastGameHash = gameHash;
            this.takeSent();
        }
        // Before anything of the page's hears the frame: what awaits a result goes on with this frame's match
        if (this.workQueue.pending)
            this.workQueue.takeWork();
        this.authentication?.frame();
        this.meet();
        this.atHand();
        this.placeFrame(this.packet); // Before the handlers, which find the model of what the event is of
        this.hear();
        this.hearSession();
        hearPackets(this.page.host, this.entityAt);
        for (const show of this.staticViews) {
            this.atHand(); // What the page ran before it may have sent a command
            show();
        }
        this.atHand();
        for (const listener of this.listeners)
            listener(this.packet);
        if (this.editsHeard)
            this.takeEditsSaid();
        if (this.registers)
            this.askToRegister(this.registers);
    }
    /** What became of the page's session since the last frame, each thing once and in order. */
    hearSession() {
        const host = this.page.host, told = [];
        for (let next = host.sessionNext(); next; next = host.sessionNext())
            told.push(next.slice());
        if (told.length === 0)
            return;
        const before = this.here, here = [];
        for (let player = host.ask("player_at", 0); player; player = host.ask("player_at", here.length))
            here.push(player);
        this.here = here;
        let entered = false;
        for (const event of told) {
            const number = u32(event, SESSION_EVENT_AT.number), text = textAt(event, SESSION_EVENT_AT.text, SESSION_EVENT_ROOM.text);
            const reason = DISCONNECT_REASONS[number] ?? "failed";
            switch (u32(event, SESSION_EVENT_AT.kind)) {
                case SessionKind.Connected:
                    entered = true;
                    this.countMatch();
                    if (!this.goesOn)
                        tell(sessionHearers.onConnected, undefined);
                    else { // The same match, in the next build: who came and went meanwhile
                        this.goesOn = false;
                        for (const player of before)
                            if (!here.includes(player))
                                tell(sessionHearers.onPlayerLeft, player);
                        for (const player of here)
                            if (!before.includes(player))
                                tell(sessionHearers.onPlayerJoined, player);
                    }
                    break;
                case SessionKind.Disconnected:
                    this.goesOn = false;
                    if (event[SESSION_EVENT_AT.ok] === 0)
                        this.matchCounted = false; // Else an open was refused, and the match goes on with who is in it
                    tell(sessionHearers.onDisconnected, { reason, message: text });
                    for (const done of this.invited.splice(0))
                        done(failed(text, reason));
                    break;
                case SessionKind.Room:
                    if (text === this.toldRoom)
                        break; // The next build's, of the match the last was in
                    this.toldRoom = text;
                    this.countMatch();
                    tell(sessionHearers.onRoomChanged, text);
                    break;
                case SessionKind.Joined:
                    this.countMatch();
                    tell(sessionHearers.onPlayerJoined, number);
                    break;
                case SessionKind.Left:
                    tell(sessionHearers.onPlayerLeft, number);
                    break;
                case SessionKind.Host:
                    tell(sessionHearers.onHostChanged, number !== 0);
                    break;
                case SessionKind.Asked: {
                    const request = u32(event, SESSION_EVENT_AT.request), done = this.awaited.get(request);
                    this.awaited.delete(request);
                    const ok = event[SESSION_EVENT_AT.ok] !== 0;
                    done?.({ ok, reason, message: text, room: ok ? textAt(event, SESSION_EVENT_AT.room, SESSION_EVENT_ROOM.room) : "" });
                    break;
                }
            }
        }
        if (entered)
            for (const done of this.invited.splice(0))
                done({ ok: true, reason: "left", message: "", room: this.toldRoom });
    }
    /** Tells the telemetry of a match once, from when it has a room or others in it. */
    countMatch() {
        if (this.matchCounted || typeof __PURR_TELEMETRY__ === "undefined")
            return;
        const now = this.page.host.status(), at = STATUS_AT, players = this.here.length;
        const transport = now ? transportOf(now[at.consensus], now[at.server] !== 0, players, textAt(now, at.room, STATUS_ROOM.room)) : "";
        if (!transport)
            return;
        this.matchCounted = true;
        void countMatch(__PURR_TELEMETRY__, transport, players);
    }
    /** A packet's entity, as the object of `type` where it names a class. */
    entityAt = (b0, b1, l0, l1, type) => {
        this.atHand(); // What a listener before did may have moved the memory
        const entity = this.packet.entityOf(b0, b1, l0, l1);
        if (!entity || type && !this.classOf(entity, type))
            return null;
        return type ? this.objectOf(type, entity) : this.entityObject(entity);
    };
    /** @internal Session's `sendPacket`. */
    sendPacket(packet, to) {
        return sendPacket(this.closed || this.failure ? null : this.page.host, packet, to);
    }
    /** @internal Session's: who is in the match, as its events told. */
    get players() {
        return this.here;
    }
    /** @internal Session's `join` and `open`: a request, and how it went once that's known. It never rejects. */
    ask(kind, member, text = null) {
        this.check();
        return new Promise(done => {
            try {
                const request = this.request(kind, member, text);
                if (request)
                    this.awaited.set(request, done);
                else
                    this.invited.push(done);
                this.drive();
            }
            catch (error) {
                if (!(error instanceof PurrError) || error.code !== "PWB0014")
                    throw error;
                console.warn(`Purr: ${error.message}`); // For a page that doesn't look at the result
                done(failed(error.message));
            }
        });
    }
    /** Frames while a call of Session's is waited for and the page runs none: `await Session.join(code)` before its loop starts. */
    drive() {
        this.framedAt = performance.now();
        this.driver ??= setInterval(() => {
            if (this.closed || this.failure)
                this.endAsked("This machine's game ended first.");
            if (this.awaited.size === 0 && this.invited.length === 0) {
                clearInterval(this.driver);
                this.driver = undefined;
            }
            else if (performance.now() - this.framedAt > 100) {
                try {
                    this.frame();
                }
                catch { /* Its failure is said where it happened, and ends the wait */ }
            }
        }, 16);
    }
    endAsked(why) {
        const waiting = [...this.awaited.values(), ...this.invited];
        this.awaited.clear();
        this.invited = [];
        for (const done of waiting)
            done(failed(why));
    }
    takeInHand() {
        const view = this.packet.view;
        this.inHand = view ? new Uint8Array(view.buffer, view.byteOffset, 1) : NOTHING_IN_HAND;
    }
    /**
     * @internal What the page is about to read is there. The program writes the packet in its frames alone, and purr.js calls
     * backgroundFrame() after each one that isn't the page's own, so it's this frame's; but where the program has one
     * thread, its memory growing (as a command is sent) leaves the bytes in another buffer, and they're found there.
     */
    atHand() {
        if (this.inHand[0] !== undefined)
            return;
        if (!this.page.host.ready())
            return;
        const problem = this.packet.reread(this.page.host.view());
        if (problem)
            throw this.fail(new PurrError("PWB0007", problem));
        this.takeInHand();
    }
    /** What a binding shows of the frame, there and in its place before the page's handlers and views run. */
    placeFrame(_packet) { }
    /** The classes of the entities the frame has. */
    meet() {
        if (this.hearersOf !== boundClasses.length) {
            this.bindHearers();
            this.syncWantAfterBind();
        }
        this.findTurned();
        for (const entity of this.packet.fresh)
            this.classify(entity);
    }
    /** The frame's heard events, to the page's methods that hear them: before the views, as Purr's local handlers. */
    hear() {
        if (!this.packet.heard.length || (!this.hearers.size && !this.verifiedHearers.size))
            return;
        for (let i = 0; i < this.packet.heard.length; i++) {
            const event = this.packet.heard[i];
            const hearers = (event.verified ? this.verifiedHearers : this.hearers).get(event.type);
            if (!hearers)
                continue;
            for (const hearer of hearers) {
                this.atHand(); // One before it may have sent a command
                hearer(event);
            }
        }
        this.lastHeard = null;
    }
    on(event, hear, options) {
        const type = this.typeNumber(event, "on", "event");
        if (typeof hear !== "function")
            throw new PurrError("PWB0010", `on(${labelOf(event)}, ...) needs a function to call with each one, not ${described(hear)}`);
        checkListenOptions(options);
        let hears = true;
        const call = hear;
        const asked = {
            event: this.schema.types[type].name,
            verified: options?.verified === true,
            hearer: () => {
                const info = eventInfo(event, "on");
                if (info) {
                    const made = this.eventsOf(event, info, info.name);
                    return heard => {
                        if (!hears)
                            return;
                        const target = heard.target(this.packet);
                        call(made(heard)[0], target && this.entityObject(target));
                    };
                }
                // One of game.js: as its module's types say it, like `get`'s
                return heard => { if (hears)
                    call(Object.freeze(this.values.read(this.packet, heard.type, heard.value)), heard.target(this.packet)); };
            },
        };
        this.askedToHear.push(asked);
        if (this.hearersOf === boundClasses.length) {
            this.addHearer(asked.event, asked.verified, asked.hearer());
            this.syncWantAfterBind();
        }
        return () => {
            hears = false;
            const i = this.askedToHear.indexOf(asked);
            if (i >= 0)
                this.askedToHear.splice(i, 1);
        };
    }
    addHearer(name, verified, hearer) {
        const number = this.typeOf.get(name);
        if (number === undefined)
            return; // A program of another build: PWB0007 says so where it matters
        this.markWanted(number);
        const hearers = verified ? this.verifiedHearers : this.hearers;
        hearers.set(number, [...hearers.get(number) ?? [], hearer]);
    }
    /** What `event` carries, a record of its fields made once for all who hear it. */
    valuesHeard(event) {
        if (this.lastHeard !== event) {
            this.lastHeard = event;
            this.lastValues = this.pageValues.read(this.packet, event.type, event.value);
        }
        return this.lastValues;
    }
    lastHeard = null;
    lastValues = {};
    /**
     * Which bound class an entity is of, as it first shows: the deepest whose component it has (an entity of Harvester,
     * which extends Unit, has both components, and is a Harvester).
     */
    classify(entity) {
        let found;
        for (const c of this.classes) {
            if (this.packet.valueOf(c.component, entity) < 0)
                continue;
            if (!found) {
                found = c.type;
                if (!this.bundled.has(c.type))
                    break;
            }
            else if (Array.isArray(found))
                found.push(c.type);
            else if (!(found.prototype instanceof c.type))
                found = [found, c.type];
        }
        if (found)
            entity.classes = found;
        return found;
    }
    /**
     * An entity's classes are its for life: one that has others now is another entity at the same identity, as where a tick
     * run again made something else there. The one there was is gone, with its object and its model, and the page meets the
     * other. Only the classes whose entities aren't the last frame's are looked at.
     */
    findTurned() {
        const packet = this.packet;
        if (!packet.view)
            return;
        let turned = null;
        const carried = (c) => this.sentAll || (this.sent[c.component >>> 5] & (1 << (c.component & 31))) !== 0;
        for (const c of this.classes) {
            if (!carried(c))
                continue; // Not in this packet
            const { version, index } = packet.rowsOf(c.component), first = c.version < 0;
            if (version === c.version)
                continue;
            c.version = version;
            for (const entity of c.entities)
                if (entity.alive && (index[entity.row] ?? -1) < 0)
                    (turned ??= new Set()).add(entity);
            const entities = packet.entitiesWith(c.component, c.entities);
            for (let i = 0; i < entities.length; i++) {
                const entity = entities[i], known = entity.classes;
                if (!known || known === c.type || (Array.isArray(known) ? known : [known]).some(of => of === c.type || of.prototype instanceof c.type))
                    continue;
                if (first)
                    entity.classes = undefined; // It had it all along, and the page binds the class only now
                else
                    (turned ??= new Set()).add(entity);
            }
        }
        if (!turned)
            return;
        packet.renew(turned);
        for (const c of this.classes)
            if (carried(c))
                packet.entitiesWith(c.component, c.entities); // Those that took their places
    }
    /**
     * The entity's class, found now where it wasn't yet (a reference read before the entity's first frame here). One that's
     * gone keeps its own, by which it hears what happened in its last frame.
     */
    classOf(entity, asked) {
        let known = entity.classes;
        if (!known && entity.alive) {
            if (this.hearersOf !== boundClasses.length) {
                this.bindHearers();
                this.syncWantAfterBind();
            }
            known = this.classify(entity);
        }
        if (Array.isArray(known)) {
            if (!asked)
                return known[0];
            for (const type of known)
                if (type === asked || type.prototype instanceof asked)
                    return type;
            return undefined;
        }
        return !asked || known === asked || known?.prototype instanceof asked ? known : undefined;
    }
    bindHearers() {
        this.hearersOf = boundClasses.length;
        this.classGen++;
        this.hearers = new Map();
        this.verifiedHearers = new Map();
        this.classes = [];
        this.staticViews.length = 0;
        const ours = (game) => this.isOurGame(game);
        this.bundled.clear();
        for (const { info } of boundEntities) {
            if (!ours(info.game))
                continue;
            const slots = info.slots.filter(s => s.simulated);
            if (slots.length > 1)
                for (const slot of slots)
                    this.bundled.add(slot.simulated);
        }
        for (const { type, info } of boundClasses) {
            if (!ours(info.game))
                continue;
            const component = this.typeOf.get(info.component.name);
            if (component !== undefined) {
                this.classes.push({ type, info, component, version: -1, entities: [] });
                this.markWanted(component);
            }
        }
        // The classes under others first: an entity is of the deepest class whose component it has
        const depth = (type) => {
            let n = 0;
            for (let at = Object.getPrototypeOf(type); at && at !== Function.prototype; at = Object.getPrototypeOf(at))
                n++;
            return n;
        };
        this.classes.sort((a, b) => depth(b.type) - depth(a.type));
        const add = (name, verified, hearer) => this.addHearer(name, verified, hearer);
        for (const { type, info, component } of this.classes) {
            const methods = type;
            // Resolve once per layout. Static handlers need no instance of the declaring class.
            const bindRows = (method, asked, waits = null) => {
                const slots = asked.map(component => {
                    // A part's row is its own entity's, found by the component that keeps it: `index` is that one's
                    const [name, part] = typeof component === "string" ? [component, undefined] : [component.of, component.part];
                    const index = this.typeOf.get(part ?? name) ?? -1;
                    for (const wanted of [...part ? [part] : [], ...componentsRead(name)])
                        this.markWanted(this.typeOf.get(wanted) ?? -1);
                    const script = this.classes.find(c => c.component === index);
                    return { index, script, name, part };
                });
                const rows = [];
                const args = [];
                const call = (entity, values) => {
                    if (waits?.waiting(entity))
                        return; // Its last call for this entity still waits
                    for (const slot of slots) {
                        if (entity.alive ? this.packet.valueOf(slot.index, entity) < 0
                            : !slot.script || !this.classOf(entity, slot.script.type))
                            return;
                    }
                    args.length = 0;
                    for (const value of values)
                        args.push(value);
                    for (const slot of slots) {
                        const value = slot.script ? this.objectOf(slot.script.type, entity) : this.componentOf(entity, slot.name, slot.part);
                        if (!value)
                            return;
                        args.push(value);
                    }
                    if (!waits) {
                        methods[method].apply(type, args);
                        return;
                    }
                    const wait = waits.enter(entity);
                    let returned;
                    try {
                        returned = methods[method].apply(type, args);
                    }
                    finally {
                        waits.leave(wait, returned);
                    }
                };
                return (values, target) => {
                    if (target)
                        call(target, values);
                    else
                        for (const row of this.packet.entitiesWith(slots[0].index, rows))
                            call(row, values);
                };
            };
            for (const view of info.staticViews ?? []) {
                let waits = null;
                if (view.waits) {
                    const key = `${info.name}.${view.method}`;
                    waits = this.viewWaits.get(key) ?? null;
                    if (!waits)
                        this.viewWaits.set(key, waits = new ViewWaits());
                }
                const show = bindRows(view.method, view.components, waits);
                const empty = [];
                this.staticViews.push(() => show(empty));
            }
            for (const heard of info.heard) {
                const bound = boundEvents.get(heard.event);
                const argsFor = heard.changedParams === 0 ? () => []
                    : heard.changedParams === 1 ? (event) => [this.valuesHeard(event).value]
                        : heard.changedParams !== undefined ? (event) => {
                            const values = this.valuesHeard(event);
                            return [values.old, values.value];
                        }
                            : bound && ours(bound.info.game) ? this.eventsOf(bound.type, bound.info, heard.event)
                                : (event) => [Object.freeze({ ...this.valuesHeard(event) })];
                if (heard.components) {
                    const dispatch = bindRows(heard.method, heard.components);
                    const given = heard.eventParam || heard.changedParams !== undefined;
                    add(heard.event, heard.verified, event => dispatch(given ? argsFor(event) : [], event.target(this.packet) ?? undefined));
                    continue;
                }
                const declared = type.prototype[heard.method];
                add(heard.event, heard.verified, heard.isStatic
                    ? event => methods[heard.method].apply(type, argsFor(event))
                    : event => {
                        // For an entity of the class or one under it; one that overrides the method hears it itself
                        const target = event.target(this.packet);
                        if (!target || (target.alive ? this.packet.valueOf(component, target) < 0 : !this.classOf(target, type)))
                            return;
                        const object = this.objectOf(type, target);
                        if (object[heard.method] !== declared)
                            return;
                        object[heard.method].apply(object, argsFor(event));
                    });
            }
            for (const shown of info.shown) {
                const schemaFields = this.schema.types[this.typeOf.get(shown.event) ?? -1]?.fields ?? [];
                const self = schemaFields.find(f => f.name === "self");
                const captureKeys = this.pageValues.fieldNames(this.typeOf.get(shown.event) ?? -1)
                    .filter(name => name !== "self" && name !== "line");
                add(shown.event, shown.verified, event => {
                    const values = this.valuesHeard(event);
                    // A @viewCall: the class's own method, handed the call's values in order
                    const handed = shown.args === undefined ? null : Array.from({ length: shown.args }, (_, i) => values[`a${i}`]);
                    let frozenCaptured = null;
                    if (!handed) {
                        const captured = {};
                        for (let i = 0; i < captureKeys.length; i++) {
                            const k = captureKeys[i];
                            captured[k] = values[k];
                        }
                        frozenCaptured = Object.freeze(captured);
                    }
                    if (shown.isStatic) {
                        if (handed)
                            methods[shown.method].apply(type, handed);
                        else
                            methods[shown.method].call(type, frozenCaptured);
                        return;
                    }
                    // Its entity, even where the tick that showed it destroyed it
                    const view = this.packet.view;
                    const at = event.value + (self?.offset ?? 0);
                    const entity = self && this.packet.heardEntity(view.getUint32(at, true), view.getUint32(at + 4, true), view.getUint32(at + 8, true), view.getUint32(at + 12, true));
                    if (!entity)
                        return;
                    // The declaring class's lambda, on the entity's object (a class under it, where it's one)
                    const object = this.objectOf(type, entity);
                    if (handed) {
                        // ...the object's own: a class under it plays its override
                        object[shown.method].apply(object, handed);
                        return;
                    }
                    type.prototype[shown.method].call(object, frozenCaptured);
                });
            }
        }
        for (const asked of this.askedToHear)
            add(asked.event, asked.verified, asked.hearer());
    }
    /** What a handler of `type`'s events is called with: the event, its fields read from the packet one by one. */
    eventsOf(type, info, name) {
        const number = this.typeOf.get(name) ?? -1;
        const fields = Object.entries(info.fields).map(([field, purr]) => ({ field, read: this.pageValues.reader(number, purr) }));
        const make = eventMaker(type);
        return event => [make(made => {
                const packet = this.packet;
                for (let i = 0; i < fields.length; i++) {
                    const { field, read } = fields[i];
                    made[field] = read?.(packet, packet.view, event.value);
                }
            })];
    }
    /** The page's object for a match `PacketEntity`, cached directly on the entity while bound classes haven't changed. */
    entityObject(entity) {
        if (entity.pageGen === this.classGen && this.hearersOf === boundClasses.length)
            return entity.pageObj;
        const type = this.classOf(entity);
        if (!type)
            return entity;
        const object = this.madeObject(type, entity);
        entity.pageGen = this.classGen;
        entity.pageObj = object;
        return object;
    }
    /**
     * @internal SimulatedHost's: one of the match's entities is the object of its simulated class, also in a list, a Map,
     * a Set and a struct. A list and a struct of the match's are frozen: the page reads them.
     */
    pageValue(value) {
        if (value === null || typeof value !== "object")
            return value;
        if (Array.isArray(value))
            return Object.isFrozen(value) ? value : Object.freeze(value.map(v => this.pageValue(v)));
        if (value instanceof Map) {
            const out = new Map();
            for (const [k, v] of value)
                out.set(this.pageValue(k), this.pageValue(v));
            return out;
        }
        if (value instanceof Set) {
            const out = new Set();
            for (const v of value)
                out.add(this.pageValue(v));
            return out;
        }
        if (value instanceof PacketEntity)
            return this.entityObject(value);
        // A struct: a plain object of its fields, made by the read and kept for the frame, so it's done once
        if (value.constructor === Object && !Object.isFrozen(value)) {
            const struct = value;
            for (const key in struct)
                struct[key] = this.pageValue(struct[key]);
            Object.freeze(struct);
        }
        return value;
    }
    /** The session as of the last frame. */
    get status() {
        this.check();
        this.atHand();
        if (this.lastStatus && this.statusFrame === this.packet.frame)
            return this.lastStatus;
        const bytes = this.page.host.status()?.slice();
        if (!bytes)
            throw this.failure ?? new PurrError("PWB0009", "The game isn't running, so it has no status.");
        const at = STATUS_AT;
        this.lastStatus = {
            state: SESSION_STATES[u32(bytes, at.state)] ?? "offline",
            player: u32(bytes, at.player),
            ping: u32(bytes, at.pingMs),
            joinProgress: f32(bytes, at.joinProgress),
            server: bytes[at.server] !== 0,
            room: textAt(bytes, at.room, STATUS_ROOM.room),
            region: textAt(bytes, at.region, STATUS_ROOM.region),
            message: textAt(bytes, at.message, STATUS_ROOM.message),
            reason: DISCONNECT_REASONS[u32(bytes, at.reason)] ?? "failed",
        };
        this.statusFrame = this.packet.frame;
        return this.lastStatus;
    }
    entities(component) {
        const def = entityInfo(component, "entities");
        const type = this.typeNumber(component, "entities", "component");
        this.atHand();
        this.wantType(type);
        const entities = this.packet.entitiesWith(type, []);
        if (def)
            for (let i = 0; i < entities.length; i++)
                entities[i] = this.definedObjectOf(def, entities[i]);
        else if (typeof component === "function")
            for (let i = 0; i < entities.length; i++)
                entities[i] = this.objectOf(component, entities[i]);
        return entities;
    }
    /** This frame's component rows, including entities without a model. */
    findAll(component) {
        const type = this.typeNumber(component, "findAll", "component");
        this.atHand();
        this.wantType(type);
        return new ComponentRows(this.packet, type, this.schema.types[type], this.schema.shapes, this.refreshRows);
    }
    refreshRows = () => { this.check(); this.atHand(); };
    /** @internal A binding's: the live object for a `defineEntity` bundle, the same one while the entity lives. */
    definedObjectOf(info, entity) {
        let map = this.definedObjects.get(info);
        if (!map)
            this.definedObjects.set(info, map = new WeakMap());
        let object = map.get(entity);
        if (!object)
            map.set(entity, object = definedEntityObject(info, entity, this));
        return object;
    }
    /**
     * @internal A binding's: the object that stands for `entity`, the same one while it lives. It's of the entity's own
     * class where that's `type` or a class under it (sim.entities(Unit) gives a Harvester its Harvester object).
     */
    objectOf(asked, entity) {
        const own = this.entityObject(entity);
        return own instanceof asked ? own : this.madeObject(this.classOf(entity, asked) ?? asked, entity);
    }
    /** `entity`'s object of exactly `type`, made once. */
    madeObject(type, entity) {
        let objects = this.objects.get(type);
        if (!objects)
            this.objects.set(type, objects = new WeakMap());
        let object = objects.get(entity);
        if (!object)
            objects.set(entity, object = simulatedObject(type, entity, this));
        return object;
    }
    get(entity, component, field) {
        if (field !== undefined) {
            const at = this.asked.get(component)?.get(field) ?? this.askField(component, field);
            return this.fieldOf(entity instanceof PacketEntity ? entity : this.entity(entity, `get(entity, ${labelOf(component)}, "${field}")`), at);
        }
        const type = this.typeNumber(component, "get", "component");
        const packetEntity = entity instanceof PacketEntity ? entity : this.entity(entity, `get(entity, ${labelOf(component)})`);
        this.atHand();
        this.wantType(type);
        if (typeof component === "function")
            return this.classValue(component, type, packetEntity);
        const at = this.packet.valueOf(type, packetEntity);
        return at < 0 ? undefined : this.values.read(this.packet, type, at);
    }
    /** Every field `entity` has of simulated class `of` (component `type`) and the classes above it, by their names in TypeScript. */
    classValue(of, type, entity) {
        const own = this.packet.valueOf(type, entity);
        if (own < 0)
            return undefined;
        if (fieldsAreComponents(of))
            return this.classValues.read(this.packet, type, own);
        const value = {};
        let last, read;
        for (const [name, { component, purr }] of fieldsOfClass(of)) {
            if (component !== last) {
                const number = this.typeNumber(last = component, "get", "component");
                this.wantType(number); // The packet may be written again for it, so where a value is is asked after
                const at = this.packet.valueOf(number, entity);
                read = at < 0 ? undefined : this.classValues.read(this.packet, number, at);
            }
            if (!read || !(purr in read))
                continue;
            const from = read;
            if (Object.hasOwn(from, purr))
                value[name] = from[purr];
            else
                Object.defineProperty(value, name, { get: () => from[purr] }); // One the page isn't given, which says so when it's read
        }
        return value;
    }
    /** The field `get` was asked for by name, found once. */
    askField(component, name) {
        const type = this.typeNumber(component, "get", "component"), label = labelOf(component);
        let field, names;
        if (typeof component === "function") {
            const fields = fieldsOfClass(component), own = fields.get(name);
            field = own ? this.classField(own.component, own.purr) : null;
            names = [...fields].filter(([, of]) => this.classField(of.component, of.purr)).map(([field]) => field);
        }
        else {
            field = this.values.field(type, name);
            names = this.values.fieldNames(type);
        }
        if (!field) {
            throw new PurrError("PWB0006", `get(entity, ${label}, ${typeof name === "string" ? `"${name}"` : described(name)}): ` +
                `${label} has no such field the page can read. ` + (names.length ? `It has ${names.join(", ")}.`
                : entityInfo(component, "get") ? "Name one of its parts' classes, which have the fields." : "It has none.") +
                (typeof component === "function" ? ` What isn't the match's is on its object, from sim.entities(${label}).` : ""));
        }
        let fields = this.asked.get(component);
        if (!fields)
            this.asked.set(component, fields = new Map());
        fields.set(name, field);
        return field;
    }
    /** The match's `singleton` as of the last frame, or undefined before the first frame. */
    single(singleton) {
        const type = this.typeNumber(singleton, "single", "singleton");
        this.atHand();
        this.wantType(type);
        const section = this.packet.sections.get(type);
        return section ? this.values.read(this.packet, type, section.values) : undefined;
    }
    /**
     * Sends `command` as this machine's player. Values left out get their defaults. Pass `target` if the command runs on an
     * entity. Throws if the values or target are wrong, or if the page isn't in a match.
     */
    send(command, ...[values, target]) {
        this.sendValues(command, values, target, this.values);
    }
    sendValues(command, values, target, writer) {
        const type = this.typeNumber(command, "send", "command");
        const asking = `send(${command.name}, ...)`;
        if (values !== undefined && (values === null || typeof values !== "object")) {
            throw new PurrError("PWB0013", `${asking} needs its values in an object, like sim.send(${command.name}, { ... }), not ${described(values)}`);
        }
        let words = [0, 0, 0, 0];
        if (command.perEntity) {
            if (target === undefined) {
                throw new PurrError("PWB0013", `${command.name} runs on an entity. Pass one: sim.send(${command.name}, { ... }, entity).`);
            }
            const entity = this.entity(target, asking);
            if (entity.local) {
                throw new PurrError("PWB0013", `${asking} needs an entity of the match, not one of this machine's local entities`);
            }
            words = entity.words;
        }
        else if (target !== undefined) {
            throw new PurrError("PWB0013", `${command.name} isn't for an entity, so leave the entity out: sim.send(${command.name}, { ... })`);
        }
        const bytes = writer.write(type, command.name, (values ?? {}), command.texts ?? {});
        if (!this.page.host.command(type, words[0], words[1], words[2], words[3], bytes)) {
            const why = utf8(this.page.host.refused());
            this.check(); // It may be the send that stopped the game
            throw new PurrError("PWB0014", `${asking} wasn't sent: ${why}`);
        }
    }
    /** Stops the game. The page can then load another. */
    close() {
        if (this.closed)
            return;
        this.closed = true;
        this.workQueue.dropWork(asking => new PurrError("PWB0019", `${asking} has no result: the simulation was closed while it ran.`));
        this.endAsked("This machine's game ended first.");
        clearInterval(this.driver);
        this.page.dispose?.();
        this.devConsole?.detach();
        this.devices.close();
        this.listeners.length = 0;
        hostStopped(this);
        if (current === this)
            current = null;
    }
    /** @internal A binding's: hears each frame's packet, after it's read. */
    listen(listener) {
        this.check();
        this.listeners.push(listener);
        return () => {
            const i = this.listeners.indexOf(listener);
            if (i >= 0)
                this.listeners.splice(i, 1);
        };
    }
    /** @internal A binding's: one of this simulation's entities, or a refusal that says what was given. */
    entity(entity, asking) {
        const object = entityOfObject(entity);
        if (object)
            return object;
        if (!(entity instanceof PacketEntity)) {
            throw new PurrError("PWB0012", `${asking} needs an entity from sim.entities or a model's function, not ${described(entity)}`);
        }
        return entity;
    }
    /**
     * @internal A binding's: the packet's number for one of the game's types, or a refusal that says what to do.
     * `kind`, where given, is the one it must be.
     */
    typeNumber(type, asking, kind) {
        this.check();
        let resolved;
        if (typeof type === "function") {
            const info = simulatedInfo(type, asking), event = info ? null : eventInfo(type, asking);
            if (event && kind === "event") {
                resolved = { kind: "event", name: event.name, game: event.game };
            }
            else if (info && (kind ?? "component") === "component") {
                resolved = info.component;
            }
            else {
                const what = event ? `${event.name}, an event` : info ? `${info.name}, a ${type.prototype instanceof SharedComponent ? "component" : "simulated class"}` : described(type);
                throw new PurrError("PWB0006", `${asking} needs one of the game's ${kind ?? "component"}s, not ${what}`);
            }
        }
        else if (typeof type === "object" && type !== null && entityInfo(type, asking)) {
            const def = entityInfo(type, asking);
            if (kind && kind !== "component") {
                throw new PurrError("PWB0006", `${asking} needs one of the game's ${kind}s, not ${def.name}, a defined entity`);
            }
            resolved = def.component;
        }
        else {
            resolved = type;
        }
        if (typeof resolved !== "string") {
            const kinds = kind ? [kind] : ["component", "singleton", "command", "event"];
            if (!resolved || !kinds.includes(resolved.kind) || typeof resolved.name !== "string") {
                const example = kind === "singleton" ? "Tally" : kind === "command" ? "Mark" : kind === "event" ? "Hit" : "Runner";
                const what = resolved && typeof resolved === "object" && "kind" in resolved && typeof resolved.name === "string"
                    ? `${resolved.name}, ${resolved.kind === "event" ? "an" : "a"} ${resolved.kind}` : described(resolved);
                throw new PurrError("PWB0006", `${asking} needs one of the game's ${kind ?? "component"}s, like ` +
                    `\`import { ${example} } from "./game/game.js"\`, not ${what}`);
            }
            if (!this.isOurGame(resolved.game)) {
                throw new PurrError("PWB0008", `${asking}: ${resolved.name} is from the game "${resolved.game?.name}", but "${this.game.name}" is loaded. ` +
                    `Import ${resolved.name} from the same game.js as the game.`);
            }
        }
        const name = typeof resolved === "string" ? resolved : resolved.name;
        const number = this.typeOf.get(name);
        if (number === undefined) {
            throw new PurrError("PWB0006", `${asking}: the running game has no ${name}. Check the name, or run \`purr web\` again and reload the page.`);
        }
        return number;
    }
    /** @internal SimulatedHost's. */
    fieldAt(component, name) {
        const field = this.classField(component, name);
        if (!field)
            this.pageValues.given(this.typeNumber(component, "a simulated class's field", "component"), name);
        return field;
    }
    classField(component, name) {
        let fields = this.fields.get(component);
        if (!fields)
            this.fields.set(component, fields = new Map());
        let field = fields.get(name);
        if (field === undefined) {
            field = this.pageValues.field(this.typeNumber(component, "a simulated class's field", "component"), name);
            fields.set(name, field);
        }
        return field;
    }
    /** @internal SimulatedHost's: read from the packet in place, so a number costs no object. */
    fieldOf(entity, field) {
        this.check();
        this.atHand();
        if (!field || !entity.alive)
            return undefined;
        const { packet } = this, type = field.type;
        let section = packet.sectionByType[type];
        if (!section) {
            this.wantType(type); // The first read of its component, maybe
            if (!(section = packet.sectionByType[type] ?? packet.localSections.get(type)))
                return undefined;
        }
        const i = packet.entryIndexOf(section, entity);
        return i < 0 ? undefined : field.of(packet, section, i);
    }
    /** @internal SimulatedHost's: an entity's component by schema name (e.g. "Box3D.Body"), or undefined if absent. */
    valuesByName(entity, componentName) {
        const type = this.typeOf.get(componentName);
        if (type === undefined)
            return undefined;
        return this.cached(entity, type);
    }
    /** @internal SimulatedHost's. */
    componentField(entity, componentName, name) {
        let fields = this.namedFields.get(componentName);
        if (!fields)
            this.namedFields.set(componentName, fields = new Map());
        let field = fields.get(name);
        if (field === undefined) {
            const type = this.typeOf.get(componentName) ?? -1;
            fields.set(name, field = this.pageValues.field(type, name) ?? this.pageValues.field(this.schema.types[type]?.local ?? -1, name));
        }
        return this.fieldOf(entity, field);
    }
    /** @internal SimulatedHost's. */
    entitiesOf(componentName) {
        const type = this.typeOf.get(componentName);
        if (type === undefined)
            return [];
        this.atHand();
        this.wantType(type);
        return this.packet.entitiesWith(type, []);
    }
    /** @internal SimulatedHost's: one of an entity's built-in components, with the members TypeScript has of it. */
    componentOf(entity, componentName, part) {
        return part ? partView(this, entity, part, componentName) : componentView(this, entity, componentName);
    }
    /** @internal SimulatedHost's: live Simulated object for an entity. */
    simulatedFor(type, entity) {
        return this.objectOf(type, entity);
    }
    /** @internal SimulatedHost's. */
    singleValues(singleton) {
        let type = this.singletonTypeCache.get(singleton);
        if (type === undefined) {
            type = this.typeNumber(singleton, "single", "singleton");
            this.singletonTypeCache.set(singleton, type);
        }
        return this.boundSingleton(type);
    }
    /** @internal Resolve the link on demand, preserving the page object's identity. */
    parentOf(entity) {
        this.check();
        this.atHand();
        const child = entity;
        const parent = child.alive && child.parent;
        if (!parent)
            return null;
        for (const { info } of boundEntities) {
            if (!this.isOurGame(info.game))
                continue;
            const type = this.typeOf.get(info.component.name);
            if (type === undefined)
                continue;
            this.wantType(type);
            if (this.packet.valueOf(type, parent) >= 0)
                return this.definedObjectOf(info, parent);
        }
        return this.entityObject(parent);
    }
    /** @internal Packet transforms are relative to the parent. */
    localPositionOf(entity) { return this.fieldOf(entity, this.place.position); }
    /** @internal */
    localRotationOf(entity) { return this.fieldOf(entity, this.place.rotation); }
    /** @internal */
    localScaleOf(entity) { return this.fieldOf(entity, this.place.scale); }
    /** @internal SimulatedHost's: by its Transform and its parents', or its Box3D.Body's or Box2D.Body's, blended between ticks. */
    positionOf(entity) {
        let position = this.localPositionOf(entity);
        if (position) {
            for (let up = entity.parent; up; up = up.parent) {
                const by = this.localPositionOf(up);
                if (by)
                    position = by.add(this.localRotationOf(up).rotate(this.localScaleOf(up).mul(position)));
            }
            return position;
        }
        const { body3dPosition, body2dPosition } = this.place;
        if (position = this.fieldOf(entity, body3dPosition))
            return position;
        const flat = this.fieldOf(entity, body2dPosition);
        return flat && new Vec3(flat.x, flat.y, 0);
    }
    /** @internal SimulatedHost's: as positionOf. */
    rotationOf(entity) {
        let rotation = this.localRotationOf(entity);
        if (rotation) {
            for (let up = entity.parent; up; up = up.parent) {
                const by = this.localRotationOf(up);
                if (by)
                    rotation = by.mul(rotation);
            }
            return rotation;
        }
        const { body3dRotation, body2dAngle } = this.place;
        if (rotation = this.fieldOf(entity, body3dRotation))
            return rotation;
        const angle = this.fieldOf(entity, body2dAngle);
        return angle === undefined ? undefined : Quat.axisAngle(Vec3.forward, angle);
    }
    /** @internal SimulatedHost's: the entity's Owner's player, 0 for none. */
    ownerOf(entity) { return Number(this.fieldOf(entity, this.place.owner) ?? 0); }
    /** @internal SimulatedHost's. */
    isOwner(entity) { return entity.isOwner; }
    /**
     * @internal Session's: asks the running program to open, join, leave, kick, ban, unban, close, end or start a match.
     * The request's number, or 0 for a join of the match this page's address joins already.
     */
    request(kind, member, text = null, number = 0) {
        this.check();
        const host = this.page.host;
        if (!host.has("request")) {
            throw new PurrError("PWB0003", `${member} isn't in this build. Build the game again with \`purr web\`.`);
        }
        // Reopening the invite here would close its signaling socket while it is still connecting.
        const invite = this.page.initialJoin;
        if (invite) {
            this.page.initialJoin = "";
            if (kind === SessionRequest.Join && this.packet.frame === 0 && text === invite)
                return 0;
        }
        this.statusFrame = -1;
        const request = host.ask("request", kind, text ?? 0, number >>> 0);
        if (!request) {
            const why = utf8(host.refused());
            this.check(); // It may be the request that stopped the game
            throw new PurrError("PWB0014", why);
        }
        return request;
    }
    /** @internal SimulatedHost's. */
    isAlive(entity) { return entity.alive; }
    /** @internal SimulatedHost's: a simulated class's command method, called on one of its objects, or a static one, on the class. */
    sendCommand(command, values, entity) {
        this.sendValues(command, values, entity, this.boundValues);
    }
    /** @internal A binding's: asks the program to include `type` in the view packet, rewriting this frame if needed. */
    wantType(type) {
        type = this.partOf.get(type) ?? type;
        if (type < 0 || type >= this.schema.types.length)
            return;
        const word = type >>> 5;
        const mask = 1 << (type & 31);
        if ((this.wanted[word] & mask) !== 0)
            return;
        this.markWanted(type);
        if (!this.viewWantEnabled)
            return;
        if (this.packet.view && !this.sentAll && (this.sent[word] & mask) === 0) {
            this.sendWant();
            this.reread();
        }
    }
    /** @internal Test/benchmark helper: enables or disables `purr_page_view_want` filtering (default: true). */
    setViewWant(enabled) {
        this.check();
        if (this.viewWantEnabled === enabled)
            return;
        this.viewWantEnabled = enabled;
        if (!enabled) {
            this.wantedDirty = false;
            this.wantedSent = false;
            this.page.host.viewWant(0, null);
            if (this.packet.view)
                this.reread();
            else
                this.sentAll = true;
            return;
        }
        this.wantedDirty = this.schema.types.length > 0;
        if (this.wantedDirty)
            this.sendWant();
        if (this.packet.view)
            this.reread();
    }
    markWanted(type) {
        type = this.partOf.get(type) ?? type;
        if (type < 0 || type >= this.schema.types.length)
            return;
        const word = type >>> 5;
        const mask = 1 << (type & 31);
        if ((this.wanted[word] & mask) !== 0)
            return;
        this.wanted[word] |= mask;
        const name = this.schema.types[type]?.name;
        if (name)
            this.wantedNames.add(name);
        this.wantedDirty = true;
    }
    syncWantAfterBind() {
        if (!this.wantedDirty || !this.viewWantEnabled || !this.packet.view || this.sentAll)
            return;
        let missing = false;
        for (let i = 0; i < this.wanted.length; i++) {
            if ((this.wanted[i] & ~this.sent[i]) !== 0) {
                missing = true;
                break;
            }
        }
        if (!missing)
            return;
        this.sendWant();
        this.reread();
    }
    /** Sends the current wanted bitset to the page program (`purr_page_view_want`). */
    sendWant() {
        const types = this.schema.types.length;
        this.wantedDirty = false;
        this.wantedSent = types > 0 && this.page.host.viewWant(types, new Uint8Array(this.wanted.buffer));
    }
    /** Rewrites and re-parses the last frame's view packet (`purr_page_view_again`) so a first read sees live values. */
    reread() {
        if (this.packet.held || !this.page.host.ask("view_again"))
            return false;
        const problem = this.packet.reread(this.page.host.view());
        if (problem)
            throw this.fail(new PurrError("PWB0007", problem));
        this.takeInHand();
        this.takeSent();
        return true;
    }
    /** Records what bitset the packet currently in hand was written with. */
    takeSent() {
        if (!this.wantedSent) {
            this.sentAll = true;
            return;
        }
        if (this.sent.length !== this.wanted.length)
            this.sent = new Uint32Array(this.wanted.length);
        this.sent.set(this.wanted);
        this.sentAll = false;
    }
    /** @internal */
    startWork(...args) {
        this.check();
        return this.workQueue.startWork(...args);
    }
    /** @internal */
    endWork(work) { this.workQueue.endWork(work); }
    /** @internal */
    workPriority(work, priority) { this.workQueue.workPriority(work, priority); }
    /** @internal SimulatedHost's: whether `game` is this simulation's current or pre-HMR game. */
    matchesGame(game) { return this.isOurGame(game); }
    /** @internal SimulatedHost's: singleton values looked up by Purr type name (used across HMR). */
    singleValuesByName(singletonName) {
        this.check();
        const type = this.typeOf.get(singletonName);
        return type === undefined ? undefined : this.boundSingleton(type);
    }
    boundSingleton(type) {
        this.check();
        this.atHand();
        this.wantType(type);
        const section = this.packet.sectionByType[type];
        if (!section)
            return undefined;
        let cache = section.cached;
        if (cache !== null) {
            const hit = cache[0];
            if (hit !== undefined)
                return hit;
        }
        else {
            section.cached = cache = [undefined];
        }
        const values = this.pageValues.read(this.packet, type, section.values);
        cache[0] = values;
        return values;
    }
    isOurGame(game) {
        if (!game)
            return false;
        return game === this._game || game.typesHash === this._game.typesHash
            || (game.name === this._game.name && this.previousHashes.has(game.typesHash));
    }
    /** Installs a schema (at startup, on layout change, or on live hot reload) and remaps wanted types by name. */
    applySchema(next) {
        this.schema = next;
        this.typeOf.clear();
        this.partOf.clear();
        next.types.forEach((type, i) => {
            if (type.local !== undefined && type.local >= 0)
                this.partOf.set(type.local, i);
            if (!this.typeOf.has(type.name))
                this.typeOf.set(type.name, i);
        });
        this.values = new Values(next.types, next.shapes, next.enums ?? [], this._game.flags ?? []);
        this.boundValues = new Values(next.types, next.shapes, next.enums ?? [], this._game.flags ?? [], { simulated: true, game: this._game });
        this.workQueue.bind(this.page.host.work, next, this.boundValues);
        this.pageValues = new Values(next.types, next.shapes, next.enums ?? [], this._game.flags ?? [], {
            simulated: true,
            game: this._game,
            freeze: true,
            cloneMaps: true,
            resolveEntity: entity => this.entityObject(entity),
        });
        this.classValues = new Values(next.types, next.shapes, next.enums ?? [], this._game.flags ?? [], {
            simulated: true,
            game: this._game,
            resolveEntity: entity => this.entityObject(entity),
        });
        this.schemaGen++;
        this.fields.clear();
        this.namedFields.clear();
        this.asked.clear();
        this.singletonTypeCache.clear();
        const field = (type, name) => this.pageValues.field(this.typeOf.get(type) ?? -1, name);
        this.place = {
            position: field("Transform", "localPosition"), rotation: field("Transform", "localRotation"), scale: field("Transform", "localScale"),
            body3dPosition: field("Box3D.Body", "position"), body3dRotation: field("Box3D.Body", "rotation"),
            body2dPosition: field("Box2D.Body", "position"), body2dAngle: field("Box2D.Body", "angle"),
            owner: field("Owner", "player"),
        };
        this.cameraNumber = this.typeOf.get("PurrPageCamera") ?? -1;
        const camera = next.types[this.cameraNumber];
        const at = (name) => camera?.fields.find(f => f.name === name)?.offset ?? -1;
        this.cameraOffsets = camera ? ["toWorld0", "toWorld1", "toWorld2", "toWorld3", "position", "forward", "screen"].map(at) : [];
        this.sendsCamera = this.typeOf.has("PurrCameraNow");
        const words = (next.types.length + 63) >>> 6;
        this.wanted = new Uint32Array(words * 2);
        this.sent = new Uint32Array(words * 2);
        this.sentAll = true;
        this.wantedSent = false;
        this.wantedDirty = next.types.length > 0;
        for (const name of ["Transform", "Box3D.Body", "Box2D.Body"])
            this.markWanted(this.typeOf.get(name) ?? -1);
        for (const name of this.wantedNames) {
            const index = this.typeOf.get(name);
            if (index !== undefined)
                this.markWanted(index);
        }
        this.bindHearers();
    }
    /** Resets and remaps the wanted bitset when a hot-reloaded build changes the layout (`gameHash`). */
    reloadLayout() {
        const schema = this.page.host.work.schema();
        this.applySchema(schema ? JSON.parse(new TextDecoder().decode(schema.slice())) : this.schema);
        this.clearReadCache();
        this.onLayoutReload(this.schema);
        if (this.viewWantEnabled)
            this.sendWant();
    }
    /** @internal Hook for bindings (`@purrnet/three`) to refresh cached schema offsets on hot reload. */
    onLayoutReload(_schema) { }
    clearReadCache() {
        this.packet.forget();
    }
    cached(entity, type) {
        this.check();
        this.atHand();
        this.wantType(type);
        const section = this.packet.sectionByType[type];
        if (!section || !entity.alive)
            return undefined;
        const i = this.packet.entryIndexOf(section, entity);
        if (i < 0)
            return undefined;
        let cache = section.cached;
        if (cache !== null) {
            const hit = cache[i];
            if (hit !== undefined)
                return hit;
        }
        else {
            section.cached = cache = new Array(section.count);
        }
        const values = this.pageValues.read(this.packet, type, section.values + i * section.stride);
        cache[i] = values;
        return values;
    }
    check() {
        if (this.closed) {
            throw new PurrError("PWB0009", "This simulation is closed. Call Simulation.load to start the game again.");
        }
        if (this.failure)
            throw this.failure;
    }
    /** @internal The program stopped: every later call says so. */
    fail(error) {
        if (!this.failure)
            this.failure = error;
        this.workQueue.dropWork(() => this.failure); // What awaits a worker hears why none comes back
        return this.failure;
    }
}
/** How a refusal names what `get` was given. */
function labelOf(component) {
    return entityInfo(component, "get")?.name ?? simulatedInfo(component, "get")?.name ?? eventInfo(component, "on")?.name ?? component.name;
}
function checkListenOptions(options) {
    if (options === undefined)
        return;
    if (!options || typeof options !== "object")
        throw new PurrError("PWB0010", `on's options are an object, like { verified: true }, not ${described(options)}`);
    for (const key of Object.keys(options))
        if (key !== "verified")
            throw new PurrError("PWB0010", `on has no option "${key}". It has verified.`);
    if (options.verified !== undefined && typeof options.verified !== "boolean") {
        throw new PurrError("PWB0010", `on's verified is true or false, not ${described(options.verified)}`);
    }
}
function checkGame(game) {
    const g = game;
    if (!g || typeof g !== "object" || typeof g.runtime !== "string" || !g.program || typeof g.program.url !== "string"
        || typeof g.typesHash !== "string") {
        const component = g && typeof g === "object" && "kind" in g;
        throw new PurrError("PWB0003", `Simulation.load needs the game, \`import { game } from "./game/game.js"\`, not ${described(game)}` +
            (component ? ". Pass `game` itself." : ""));
    }
}
function checkOptions(options, known) {
    if (!options || typeof options !== "object") {
        throw new PurrError("PWB0010", `Simulation.load's options must be an object, like { canvas: renderer.domElement }, not ${described(options)}`);
    }
    for (const key of Object.keys(options)) {
        if (key === "host" || key === "join") {
            throw new PurrError("PWB0010", `Simulation.load has no \`${key}\` option. Call \`await Simulation.load(game)\`, ` +
                `then \`Session.${key === "host" ? "open()" : "join(code)"}\`.`);
        }
        if (!known.includes(key)) {
            throw new PurrError("PWB0010", `Simulation.load has no option "${key}". Use ${known.join(", ")}.`);
        }
    }
    if (options.canvas !== undefined && (typeof HTMLElement === "undefined" || !(options.canvas instanceof HTMLElement))) {
        throw new PurrError("PWB0010", `Simulation.load's \`canvas\` must be an element, like renderer.domElement, not ${described(options.canvas)}`);
    }
    if (options.camera !== undefined)
        checkCamera(options.camera, "Simulation.load's `camera`");
    for (const key of ["relay", "projectKey", "region"]) {
        if (options[key] !== undefined && typeof options[key] !== "string") {
            throw new PurrError("PWB0010", `Simulation.load's \`${key}\` must be a string, not ${described(options[key])}`);
        }
    }
    if (options.start !== undefined && typeof options.start !== "boolean") {
        throw new PurrError("PWB0010", `Simulation.load's \`start\` must be true or false, not ${described(options.start)}`);
    }
    if (options.hosting !== undefined && !Object.hasOwn(HOSTING_WORDS, options.hosting)) {
        throw new PurrError("PWB0010", `Simulation.load's \`hosting\` must be ${Object.keys(HOSTING_WORDS).map(mode => `"${mode}"`).join(", ").replace(/, (?=[^,]*$)/, " or ")}, not ${described(options.hosting)}`);
    }
    if (options.region && options.hosting !== undefined && options.hosting !== "consensus") {
        throw new PurrError("PWB0010", `Simulation.load's \`region\` is where a Consensus room opens. Remove \`region\`, or \`hosting: "${options.hosting}"\`.`);
    }
    if (options.lateJoiners !== undefined)
        checkLateJoiners(options.lateJoiners, "Simulation.load's `lateJoiners`");
    if (options.lateJoinLimit !== undefined)
        checkLateJoinLimit(options.lateJoinLimit, options.lateJoiners, "Simulation.load's `lateJoinLimit`");
    if (options.consoleKey != null && !KEYS.includes(options.consoleKey)) {
        throw new PurrError("PWB0010", `Simulation.load's \`consoleKey\` must be a key as KeyboardEvent.code names it, like "F10" or "Backquote", or null for no key, not ${described(options.consoleKey)}`);
    }
    if (options.checkpoint !== undefined && !(options.checkpoint instanceof Uint8Array)) {
        throw new PurrError("PWB0010", `Simulation.load's \`checkpoint\` must be a Uint8Array from sim.saveCheckpoint(), not ${described(options.checkpoint)}`);
    }
}
/** A camera the page names: Three.js's, or anything with its two matrices of 16 numbers. */
function checkCamera(camera, where) {
    const matrix = (name) => {
        const m = camera[name];
        const e = m?.elements;
        return !!e && typeof e === "object" && e.length === 16 && typeof e[0] === "number";
    };
    if (!camera || typeof camera !== "object" || !matrix("matrixWorld") || !matrix("projectionMatrixInverse")) {
        throw new PurrError("PWB0010", `${where} must be the camera the page draws with, like the THREE.PerspectiveCamera ` +
            `it gives renderer.render(scene, camera) (anything with Three.js's matrixWorld and projectionMatrixInverse), ` +
            `not ${described(camera)}`);
    }
}
function activeSimulation(member) {
    if (!current || current === "loading") {
        throw new PurrError("PWB0009", `${member} needs a running simulation. Call \`await Simulation.load(game)\` first.`);
    }
    return current;
}
function checkPlayer(member, player) {
    if (typeof player !== "number" || !Number.isInteger(player) || player < 1) {
        throw new PurrError("PWB0010", `${member} needs a player number from 1, not ${described(player)}`);
    }
    return player;
}
/** Opens, joins, leaves and manages the page's match. Call `await Simulation.load(game)` first. */
export const Session = Object.freeze({
    open(options = {}) {
        const sim = activeSimulation("Session.open()"), code = options?.code;
        if (code != null && typeof code !== "string") {
            throw new PurrError("PWB0010", `Session.open takes the room's code as text, like { code: "K7QF2M" }, not ${described(code)}`);
        }
        return sim.ask(SessionRequest.Open, "Session.open()", code || null);
    },
    join(code) {
        const sim = activeSimulation("Session.join(...)");
        if (typeof code !== "string") {
            throw new PurrError("PWB0010", `Session.join needs a room code from the host's Session.room, like "K7QF2M", not ${described(code)}`);
        }
        const typed = code.trim();
        if (!typed)
            return Promise.resolve(failed("Enter the match's code."));
        if (!/^[\w-]+(\/[0-9]+)?$/.test(typed)) { // A pass has - and _ too
            return Promise.resolve(failed(`"${typed}" isn't a match's code. A code is letters and numbers, like K7QF2M.`));
        }
        return sim.ask(SessionRequest.Join, "Session.join(...)", typed);
    },
    leave() {
        activeSimulation("Session.leave()").request(SessionRequest.Leave, "Session.leave()");
    },
    kick(player, message = "") {
        const sim = activeSimulation("Session.kick(...)");
        sim.request(SessionRequest.Kick, "Session.kick(...)", message, checkPlayer("Session.kick(...)", player));
    },
    kickAll(message = "") {
        activeSimulation("Session.kickAll()").request(SessionRequest.KickAll, "Session.kickAll()", message);
    },
    ban(player, message = "") {
        const sim = activeSimulation("Session.ban(...)");
        sim.request(SessionRequest.Ban, "Session.ban(...)", message, checkPlayer("Session.ban(...)", player));
    },
    unban(player) {
        const sim = activeSimulation("Session.unban(...)");
        sim.request(SessionRequest.Unban, "Session.unban(...)", null, checkPlayer("Session.unban(...)", player));
    },
    close() {
        activeSimulation("Session.close()").request(SessionRequest.Close, "Session.close()");
    },
    end() {
        activeSimulation("Session.end()").request(SessionRequest.End, "Session.end()");
    },
    start() {
        activeSimulation("Session.start()").request(SessionRequest.Start, "Session.start()");
    },
    onConnected: (listener) => listen("onConnected", "", listener),
    onDisconnected: (listener) => listen("onDisconnected", "({ reason, message })", listener),
    onRoomChanged: (listener) => listen("onRoomChanged", "the room's code", listener),
    onPlayerJoined: (listener) => listen("onPlayerJoined", "a player", listener),
    onPlayerLeft: (listener) => listen("onPlayerLeft", "a player", listener),
    onHostChanged: (listener) => listen("onHostChanged", "whether this machine runs the match", listener),
    sendPacket: (packet, ...to) => current && current !== "loading" ? current.sendPacket(packet, to) : sendPacket(null, packet, to),
    onPacket: hearPacket,
    get room() {
        if (!current || current === "loading")
            return "";
        return current.status.room;
    },
    get region() {
        return current && current !== "loading" ? current.status.region : "";
    },
    get players() {
        return current && current !== "loading" ? current.players : [];
    },
});
// Scripts read two page globals. Keep overlapping rebuilds from booting each other's program.
let installing = Promise.resolve();
function programSchema(game, program) {
    // Copied out: the browser's decoder won't read memory the program shares with its threads
    const schema = JSON.parse(new TextDecoder().decode(program.schema()?.slice()) || "{}");
    if (schema.typesHash !== game.typesHash) {
        throw new PurrError("PWB0007", `game.js and the game program are from different builds (${game.typesHash} and ${schema.typesHash}). ` +
            "Run `purr web` again, then reload the page without its cache.");
    }
    return schema;
}
// Load only on the first independent call. Until the program is ready the page owns
// a snapshot, and cancellation or a priority change applies to that submission.
const independent = new WeakMap();
export function workerHost(game) {
    const cached = independent.get(game);
    if (cached)
        return cached;
    const queue = new WorkQueue(false);
    let program;
    let scheduled = false;
    function pump() {
        scheduled = false;
        if (!queue.pending || !program)
            return;
        program.frame();
        queue.takeWork();
        schedule();
    }
    function schedule() {
        if (queue.pending && !scheduled) {
            scheduled = true;
            requestAnimationFrame(pump);
        }
    }
    function prepare({ workers }) {
        if (program)
            return;
        if (!workers.create()) {
            throw new PurrError("PWB0018", "Can't start compiled workers. Rebuild the game and serve it with cross-origin isolation and WebAssembly threads enabled.");
        }
        const schema = programSchema(game, workers);
        queue.bind(workers, schema, new Values(schema.types, schema.shapes, schema.enums ?? [], game.flags ?? [], { simulated: true, game }));
        program = workers;
    }
    const host = {
        startWork(worker, asking, values, written, priority, resolve, reject) {
            const submission = { priority, cancelled: false };
            const start = () => {
                if (submission.cancelled)
                    return;
                submission.work = queue.startWork(worker, asking, values, written, submission.priority, resolve, reject);
                schedule();
            };
            if (program)
                start();
            else {
                values = structuredClone(values);
                nativeProgram(game).then(page => {
                    if (submission.cancelled)
                        return;
                    prepare(page);
                    start();
                }).catch(error => { if (!submission.cancelled)
                    reject(error); });
            }
            return submission;
        },
        endWork(started) {
            const submission = started;
            submission.cancelled = true;
            if (submission.work)
                queue.endWork(submission.work);
        },
        workPriority(started, priority) {
            const submission = started;
            submission.priority = priority;
            if (submission.work)
                queue.workPriority(submission.work, priority);
        },
    };
    independent.set(game, host);
    return host;
}
const nativePrograms = new WeakMap();
/** Use the same loader and thread/memory negotiation as a match, without running main. */
export function nativeProgram(game) {
    const cached = nativePrograms.get(game);
    if (cached)
        return cached;
    const config = { nativeOnly: true, pageFrames: true };
    const installed = installing.then(async () => {
        const previous = globalThis.Purr, files = globalThis.PURR_FILES;
        try {
            globalThis.Purr = config;
            globalThis.PURR_FILES = { program: game.program };
            await script(game.runtime);
        }
        finally {
            globalThis.Purr = previous;
            globalThis.PURR_FILES = files;
        }
    });
    installing = installed.catch(() => { });
    const program = installed.then(() => config.nativeReady).catch(cause => {
        nativePrograms.delete(game);
        throw new PurrError("PWB0020", "Could not load compiled functions. Rebuild the game and serve its WebAssembly files.", { cause });
    });
    nativePrograms.set(game, program);
    return program;
}
const START_AGAIN = "Call Simulation.load to start again.";
/** Downloads purr.js and boots the WASM program: resolves when it's ready for its first frame. */
async function boot(game, options, attach, resumes = false) {
    // Give main the invite explicitly so the first Session.join can recognize the same request.
    // purr.js still handles ?host, latency and the other page arguments, and skips its own join for --join.
    // A build that takes a running one's place goes on with its match, or starts one (reload): none by itself.
    const initialJoin = resumes || typeof location === "undefined" ? "" : (new URLSearchParams(location.search).get("join") ?? "").replace(/[^0-9a-z/]/gi, "");
    const words = initialJoin ? ["--join", initialJoin] : options.start ? ["--start"] : [];
    words.push("--hosting", HOSTING_WORDS[options.hosting ?? "consensus"]);
    if (options.region)
        words.push("--region", options.region);
    if (options.lateJoiners) {
        words.push("--late-joiners", options.lateJoiners === "always-checked" ? "always" : options.lateJoiners === "never-checked" ? "never"
            : String(options.lateJoinLimit ?? LATE_JOIN_LIMIT));
    }
    let refuse = () => { };
    const failed = new Promise((_, no) => { refuse = no; });
    failed.catch(() => { });
    let over = false; // Its first failure is the one said: purr.js hears one from each thread that stops
    const stopped = (error, failing = true) => {
        if (over)
            return;
        over = true;
        const target = attach?.() ?? null;
        if (target)
            target.fail(error);
        else
            refuse(error);
        if (failing)
            reportFailure(error);
    };
    const config = {
        wait: true, // It starts when this says (Purr.start), its frames the page's (pageFrames)
        pageFrames: true,
        arguments: words,
        initialJoin,
        unlinked: globalThis.PURR_DEV_SERVER === true,
        resumes, // The running build's match is to go on in it: not the one the page's address says
        onBackgroundFrame: () => {
            const target = attach?.() ?? null;
            if (target)
                target.backgroundFrame();
        },
        print: options.print ?? ((line) => console.log(line)),
        printErr: options.printErr ?? ((line) => console.error(line)),
        again: START_AGAIN,
        onAbort: (error, { message, ...known }) => stopped(new PurrError("PWB0005", message, { cause: error, ...known })),
        onExit: (code, why) => {
            const { message, ...known } = why ?? { message: `the game ended itself.\n${START_AGAIN}` };
            stopped(new PurrError("PWB0005", message, known), code !== 0);
        },
    };
    if (options.relay)
        config.relay = options.relay;
    if (options.projectKey)
        config.projectKey = options.projectKey;
    const page = config;
    const installed = installing.then(() => {
        globalThis.Purr = config;
        globalThis.PURR_FILES = { program: game.program, ...(game.pack ? { pack: game.pack } : {}) };
        return script(game.runtime);
    });
    installing = installed.catch(() => { });
    try {
        await Promise.race([installed, failed]);
        if (!page.host) {
            throw new PurrError("PWB0003", `${game.runtime} is from another version of PurrNet Cheetah than this package. Build the game again with \`purr web\`, then reload the page without its cache.`);
        }
        return await ready(game, page, failed);
    }
    catch (error) {
        page.dispose?.();
        throw error;
    }
}
async function ready(game, page, failed) {
    page.start().catch(() => { }); // Its first frame is the page's to run; a failure comes through onAbort
    // The program is ready once purr.js has downloaded and started it: its main makes the game, then waits for frames
    for (;;) {
        if (page.host.ready())
            break;
        const exports = page.exports();
        if (exports && !exports.purr_page_ready) {
            throw new PurrError("PWB0003", "This build isn't for a web page. Build the game with `purr web`, not `purr build --web` or `purr unity --web`.");
        }
        await Promise.race([new Promise(next => setTimeout(next, 4)), failed]);
    }
    return { page, schema: programSchema(game, page.host.work) };
}
/** Downloads purr.js and starts the program: resolves when it's ready for its first frame. */
async function start(game, options, create) {
    let simulation = null;
    const { page, schema } = await boot(game, options, () => simulation);
    try {
        simulation = create(page, schema);
    }
    catch (error) {
        page.dispose?.();
        throw error;
    }
    return simulation;
}
/** Runs purr.js in the page, as a script of its own (it reads its configuration from the page's globals). */
function script(url) {
    return new Promise((done, refuse) => {
        const element = document.createElement("script");
        element.src = url;
        element.async = true;
        element.onload = () => { element.remove(); done(); };
        element.onerror = () => {
            element.remove();
            refuse(new PurrError("PWB0004", `Couldn't download ${url}, which runs the game. Open the page from a web server, not from disk. ` +
                "If the file is missing, run `purr web` again."));
        };
        document.head.appendChild(element);
    });
}
//# sourceMappingURL=simulation.js.map