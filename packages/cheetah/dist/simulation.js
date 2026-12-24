// A game on the page: purr.js runs its program (built by purr web), whose frames the page runs from its own loop
// (`sim.frame()`), handing it the page's devices and reading what it shows from the frame's view packet.
import { boundClasses, boundEntities, boundEvents, definedEntityObject, entityInfo, entityOfObject, eventMaker, fieldsAreComponents, fieldsOfClass, hostStarted, hostStopped, Input, inputInfo, refreshSimulatedBindings, simulatedInfo, simulatedObject, ViewWaits, } from "./authoring.js";
import { componentsRead, componentView, partView } from "./components.js";
import { Authentication, keepAuthenticator, namedAuthenticator } from "./authentication.js";
import { described, PurrError } from "./errors.js";
import { described as failure, Output, reportFailure } from "./failure.js";
import { Quat, Vec2, Vec3 } from "./math.js";
import { localConsole } from "./local-commands.js";
import { attachConsole } from "./console.js";
import { PageDevices } from "./input.js";
import { FramePacket, IN_MATCH, PacketEntity } from "./packet.js";
import { ComponentRows } from "./rows.js";
import { Values } from "./values.js";
const REASONS = ["left", "timed-out", "wrong-build", "server-left", "failed", "ended", "kicked", "banned", "full", "closed", "denied"];
const disconnectedHearers = new Set();
/** Where the status has how many matches this machine left or lost (purr_embed_status.disconnects). */
const DISCONNECTS_AT = 384;
/** purr_embed_work_state (purr/embed.h). */
const WORK_RESULT = 2, WORK_REFUSED = 3;
const NO_TEXTS = Object.freeze({});
const BUILD_AGAIN = "The page's bundle and the game were built from different code. Build the game again (`purr web`, or let " +
    "the dev server finish), then reload the page without its cache.";
const NO_PLACE = { position: null, rotation: null, scale: null, body3dPosition: null, body3dRotation: null,
    body2dPosition: null, body2dAngle: null, owner: null };
const NOTHING_IN_HAND = new Uint8Array(1);
class WorkQueue {
    page;
    schema;
    boundValues;
    /** The game's workers by name, each one's place in the schema's list, which is its number. */
    workerOf = new Map();
    /** The work the page started and still awaits, by its number. Empty, a frame asks the game nothing of work. */
    works = new Map();
    /** Where a result's packet is read: its own, apart from the frame's. */
    workPacket = null;
    bind(page, schema, values) {
        this.page = page;
        this.schema = schema;
        this.boundValues = values;
        this.workerOf.clear();
        schema.workers?.forEach((worker, i) => this.workerOf.set(worker.name, i));
    }
    get pending() { return this.works.size !== 0; }
    /**
     * @internal SimulatedHost's: starts the game's worker `worker` with `values` (a class's `@worker`; notes/three/workers.md).
     * Its inputs are written as the schema lays that worker's inputs out, as a command's values are.
     */
    startWork(worker, asking, values, written, priority, resolve, reject) {
        const exports = this.page.exports();
        const memory = this.page.memory();
        const number = this.workerOf.get(worker);
        if (!exports?.purr_page_work || !exports.purr_page_work_next || !memory || number === undefined) {
            throw new PurrError("PWB0018", `${asking} can't start: the running game has no worker ${worker}. ${BUILD_AGAIN}`);
        }
        const { inputs, result } = this.schema.workers[number];
        let at = 0, size = 0;
        if (inputs >= 0) {
            const bytes = this.boundValues.write(inputs, asking, values, NO_TEXTS, written);
            size = bytes.length;
            at = exports.purr_page_buffer(size);
            if (!at) {
                throw new PurrError("PWB0013", `${asking} was passed ${size} bytes of values, and a worker takes 64 MiB at most. Pass less.`);
            }
            new Uint8Array(memory.buffer, at, size).set(bytes);
        }
        const low = exports.purr_page_work(number, priority, at, size) >>> 0;
        const high = exports.purr_page_work_high() >>> 0;
        if (!low && !high) {
            throw new PurrError("PWB0018", `${asking} can't start: the running game didn't take the worker ${worker}. ${BUILD_AGAIN}`);
        }
        const work = { resolve, reject, asking, result, low, high };
        this.works.set(high * 4294967296 + low, work);
        return work;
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
        this.works.delete(work.high * 4294967296 + work.low);
        this.page.exports()?.purr_page_work_end?.(work.low, work.high);
    }
    /** @internal SimulatedHost's: the priority of work that still waits for a thread. The game leaves one that runs as it is. */
    workPriority(started, priority) {
        const work = this.awaitedWork(started);
        if (work)
            this.page.exports()?.purr_page_work_priority?.(work.low, work.high, priority);
    }
    /** `started` if it is work this simulation still awaits. */
    awaitedWork(started) {
        const work = started;
        return this.works.get(work.high * 4294967296 + work.low) === work ? work : undefined;
    }
    /**
     * Each work that stopped being pending since this was last asked: its Promise settled with what the worker
     * returned, read where the game has it, and the game told the page is done with it.
     */
    takeWork(exports) {
        const next = exports.purr_page_work_next, state = exports.purr_page_work_result;
        if (!next || !state)
            return;
        for (;;) {
            const low = next() >>> 0, high = exports.purr_page_work_high() >>> 0;
            if (!low && !high)
                return;
            const number = high * 4294967296 + low;
            const work = this.works.get(number);
            if (!work) {
                exports.purr_page_work_end(low, high);
                continue;
            }
            const became = state(low, high);
            this.works.delete(number);
            let value;
            let error = null;
            if (became === WORK_RESULT) {
                try {
                    value = this.workValue(exports, work);
                }
                catch (thrown) {
                    error = thrown;
                }
            }
            else if (became === WORK_REFUSED) {
                error = new PurrError("PWB0018", `${work.asking} was refused: its values aren't what the game's worker takes. ${BUILD_AGAIN}`);
            }
            else {
                error = new PurrError("PWB0019", `${work.asking} has no result: the game was built again while it ran. Start it again.`);
            }
            exports.purr_page_work_end(low, high); // The result's bytes were the game's until here
            if (error)
                work.reject(error);
            else
                work.resolve(value);
        }
    }
    /** What a finished work returned: its result's packet has one section, of the worker's result type, whose `value` it is. */
    workValue(exports, work) {
        if (work.result < 0)
            return undefined;
        const packet = this.workPacket ??= new FramePacket();
        const problem = packet.parse(this.page.memory().buffer, exports.purr_page_work_result_bytes(), exports.purr_page_work_result_size());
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
const STATES = ["offline", "connecting", "connected"];
const TRAVEL_STATES = ["off", "none", "live", "paused", "replay"];
/** The page's one simulation, while it's loading or running: purr.js runs one program a page. */
let current = null;
export class Simulation {
    /** The game this runs. */
    _game;
    get game() { return this._game; }
    /** Each simulated class's objects, one an entity, made as the page first asks for it. */
    objects = new Map();
    /** Each defined entity bundle's live objects, one per entity, made as the page first asks for it. */
    definedObjects = new Map();
    /** @internal Incremented whenever `applySchema` runs, invalidating inline type caches on getters. */
    schemaGen = 0;
    /** The fields bound classes read, by component and name (fieldAt), and those every entity's place is read by. */
    fields = new Map();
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
    /** Frames run with the camera asked of and none given, to say once that none is. */
    cameraMissing = 0;
    /** The camera the page named (load's `camera`, or `sim.camera(...)`): asked each frame, over the one drawn. */
    namedCamera = null;
    /** The last input the page set, a copy: given again to a build that replaces the running one. */
    givenInput = null;
    /** Where PurrPageCamera's fields are: toWorld0..3, position, forward, screen (-1 for one it hasn't). */
    cameraOffsets = [];
    /** The game's PurrCameraNow, the camera every input carries (notes/player-camera.md); -1 for a build without it. */
    cameraNowNumber = -1;
    /** Where PurrCameraNow's numbers are, in PLAYER_CAMERA_PARTS' order (-1 for one it hasn't). */
    cameraNowOffsets = [];
    /** The player's camera as the input sends it, in PLAYER_CAMERA_PARTS' order: kept while no camera is known. */
    sentCamera = new Int32Array(PLAYER_CAMERA_PARTS.length);
    page;
    options;
    previousHashes = new Set();
    desyncCheckOn = false;
    smoothing = 1;
    timeTravelKeepSeconds = 0;
    devices;
    detachConsole;
    packet = new FramePacket(this);
    typeOf = new Map();
    schema;
    /** Deepest class first. Keep sibling types too for events heard on the frame an entity disappears. */
    classOfEntity = new WeakMap();
    bundled = new Set();
    /** The page's methods that hear each event, by its type; made again when more classes are bound. */
    hearers = new Map();
    /** Those that hear it once the server confirmed its tick (@verified). */
    verifiedHearers = new Map();
    hearersOf = -1;
    staticViews = [];
    /** Each static `@view async` method's waits, by `Class.method`: kept when the hearers are bound again. */
    viewWaits = new Map();
    workQueue = new WorkQueue();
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
    sharing = null;
    registers = null;
    /** The build the dev server was asked to register, "" for none. */
    registering = "";
    authentication = null;
    disconnects = 0;
    /** @internal Made by load(), through create(). */
    constructor(game, page, schema, options) {
        this._game = game;
        this.page = page;
        this.options = options;
        this.devices = new PageDevices(window, options.canvas ?? null);
        if ((typeof __PURR_CONSOLE__ === "undefined" || __PURR_CONSOLE__) && page.exports()?.purr_page_console) {
            this.detachConsole = attachConsole(game.name, localConsole(this, (line, mode) => {
                let result = "";
                this.pass(new TextEncoder().encode(line), at => {
                    const ptr = this.page.exports()?.purr_page_console?.(at, mode);
                    if (!ptr)
                        return false;
                    const mem = new Uint8Array(this.page.memory().buffer);
                    result = new TextDecoder().decode(mem.slice(ptr, mem.indexOf(0, ptr)));
                    return true;
                });
                return result;
            }), open => this.devices.capturing = open);
        }
        this.namedCamera = options.camera ?? null;
        this.applySchema(schema);
        this.authenticate(); // Before its first frame: the match it starts with asks too
        if (options.desyncCheck)
            this.setDesyncCheck(true);
        if (options.correctionSmoothing !== undefined)
            this.correctionSmoothing = options.correctionSmoothing;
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
        this.authentication = authenticator
            ? new Authentication(authenticator, { exports: () => this.page.exports(), memory: () => this.page.memory() }) : null;
        this.disconnects = 0;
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
        this.page.exports()?.purr_page_correction_smoothing?.(scale);
    }
    /** Turns the desync check on or off. It runs each tick twice and reports fields that differ. */
    setDesyncCheck(on) {
        this.check();
        this.desyncCheckOn = on;
        this.page.exports()?.purr_page_desync_check?.(on ? 1 : 0);
    }
    /** Keeps the last `keepSeconds` of ticks for time travel and recording. 0 turns it off. */
    setTimeTravel(keepSeconds) {
        this.check();
        this.timeTravelKeepSeconds = keepSeconds;
        this.page.exports()?.purr_page_travel_keep?.(keepSeconds);
    }
    /** Pauses the match or replay. */
    pause() {
        this.check();
        return (this.page.exports()?.purr_page_pause?.(1) ?? 0) !== 0;
    }
    /** Resumes the match from its latest tick, or the replay. */
    resume() {
        this.check();
        return (this.page.exports()?.purr_page_pause?.(0) ?? 0) !== 0;
    }
    /** While paused, runs one tick. */
    step() {
        this.check();
        return (this.page.exports()?.purr_page_step?.() ?? 0) !== 0;
    }
    /** While paused or replaying, selects the world after `tick` ticks. On success, `travel.shown` and
     * `travel.hash` update immediately. The next `frame()` refreshes the fields read through `entities()`. */
    showTick(tick) {
        this.check();
        return (this.page.exports()?.purr_page_show?.(tick >>> 0) ?? 0) !== 0;
    }
    /** While paused on an earlier tick, continues the match from there. */
    continueFromHere() {
        this.check();
        return (this.page.exports()?.purr_page_continue?.() ?? 0) !== 0;
    }
    /** The match's recording (`.purrrec`), or null if there's none. */
    recording() {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_recording || !exports.purr_page_recording_size || !memory)
            return null;
        const ptr = exports.purr_page_recording();
        const size = exports.purr_page_recording_size();
        if (!ptr || !size)
            return null;
        return new Uint8Array(memory.buffer).slice(ptr, ptr + size);
    }
    /** Opens a `.purrrec` recording, paused on its first tick. */
    replay(bytes) {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_replay || !memory || bytes.byteLength === 0)
            return false;
        const at = exports.purr_page_buffer(bytes.byteLength);
        if (!at)
            return false;
        new Uint8Array(this.page.memory().buffer, at, bytes.byteLength).set(bytes);
        return exports.purr_page_replay(at, bytes.byteLength) !== 0;
    }
    /** Ends replay mode and returns to the match. */
    endReplay() {
        this.check();
        this.page.exports()?.purr_page_replay_end?.();
    }
    /** The world at the tick on screen, without blending, or null. */
    inspect() {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_inspect || !exports.purr_page_inspect_size || !memory)
            return null;
        const ptr = exports.purr_page_inspect();
        const size = exports.purr_page_inspect_size();
        if (!ptr || !size)
            return null;
        return new Uint8Array(memory.buffer).slice(ptr, ptr + size);
    }
    /** Saves the match as a checkpoint. Returns null if it can't. */
    saveCheckpoint() {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_checkpoint_save || !exports.purr_page_checkpoint_size || !memory)
            return null;
        const ptr = exports.purr_page_checkpoint_save();
        const size = exports.purr_page_checkpoint_size();
        if (!ptr || !size)
            return null;
        return new Uint8Array(memory.buffer).slice(ptr, ptr + size);
    }
    /**
     * Restores a checkpoint, converting it if the game's data layout changed. Returns false if it can't be restored.
     * Call `frame(0)`, or wait for the next `frame()`, before reading fields.
     */
    loadCheckpoint(bytes) {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_checkpoint_load || !memory || bytes.byteLength === 0)
            return false;
        const at = exports.purr_page_buffer(bytes.byteLength);
        if (!at)
            return false;
        new Uint8Array(this.page.memory().buffer, at, bytes.byteLength).set(bytes);
        this.statusFrame = -1;
        this.lastStatus = null;
        this.clearReadCache();
        return exports.purr_page_checkpoint_load(at, bytes.byteLength) !== 0;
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
            const exports = page.exports();
            const memory = page.memory();
            if (!exports || !memory) {
                throw new PurrError("PWB0003", "Can't reload. The new build isn't ready.");
            }
            const at = exports.purr_page_schema();
            const size = exports.purr_page_schema_size();
            schema = JSON.parse(new TextDecoder().decode(new Uint8Array(memory.buffer).slice(at, at + size)));
            if (schema.typesHash !== nextGame.typesHash) {
                throw new PurrError("PWB0007", `game.js and the game program are from different builds (${nextGame.typesHash} and ${schema.typesHash}). ` +
                    "Run `purr web` again, then reload the page without its cache.");
            }
        }
        else {
            if (typeof window === "undefined" || typeof document === "undefined") {
                throw new PurrError("PWB0001", "Simulation.reload only works in a web page");
            }
            let nextRuntime = null;
            const started = await boot(nextGame, this.options, () => (nextRuntime && this.page === nextRuntime ? this : null), !!this.page.room);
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
        try {
            checkpoint = this.saveCheckpoint();
            carry = this.page.room ? this.bytesOf(e => e.purr_page_carry?.(), e => e.purr_page_carry_size?.()) : null;
        }
        catch (error) {
            if (!nextPage)
                page.dispose?.();
            throw error;
        }
        if (this._game.name === nextGame.name)
            this.previousHashes.add(this._game.typesHash);
        const room = carry !== null && page !== this.page && page.exports()?.purr_page_carried !== undefined
            && (page.takeRoom?.(this.page) ?? false);
        if (page !== this.page) {
            // Its work goes with the program that ran it, and the next program numbers its own from 1
            this.workQueue.dropWork(asking => new PurrError("PWB0019", `${asking} has no result: the game was built again while it ran. Start it again.`));
            this.page.dispose?.();
        }
        keepAuthenticator(this._game, nextGame);
        this._game = nextGame;
        this.page = page;
        this.packet.hold(schema.typesHash === this.schema.typesHash);
        this.takeInHand();
        this.applySchema(schema);
        this.authenticate();
        if (this.desyncCheckOn)
            this.setDesyncCheck(true);
        if (this.smoothing !== 1)
            this.correctionSmoothing = this.smoothing;
        // The match goes on in the room it's in: a player joins it again as who they were, and a server's players come
        // back to it. The edits of the match are heard from before the first frame, as its players may be here already.
        const carried = room && this.pass(carry, (at, size) => page.exports().purr_page_carried(at, size) !== 0);
        if (room && !carried)
            page.leaveRoom?.();
        this.heldUntil = carried && !server ? performance.now() + 5000 : 0;
        let restored = carried && !server;
        if (!restored && checkpoint !== null && checkpoint.byteLength > 0)
            restored = this.loadCheckpoint(checkpoint);
        else if (!restored && state === "offline" && page.exports()?.purr_page_request) {
            this.request(SESSION_REQUEST.LEAVE, "reload"); // The last build was in no match, and this one began its own as it started
            restored = true;
        }
        if (this.sharing)
            this.share(this.sharing.machine, this.sharing.answer, this.sharing.heard);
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
        const started = await boot(nextGame, this.options, () => (page && this.page === page ? this : null), !!this.page.room);
        page = started.page;
        return { game: nextGame, page };
    }
    /** What `write` takes from the program's memory, with `bytes` in it until the next call: false where it has no room. */
    pass(bytes, write) {
        const at = this.page.exports()?.purr_page_buffer(bytes.byteLength + 1) ?? 0;
        if (!at)
            return false;
        const memory = new Uint8Array(this.page.memory().buffer);
        memory.set(bytes, at);
        memory[at + bytes.byteLength] = 0;
        return write(at, bytes.byteLength);
    }
    /** A copy of what the program gives by a pointer and then its size. */
    bytesOf(at, size) {
        const exports = this.page.exports();
        const from = (exports && at(exports)) ?? 0;
        const count = (exports && size(exports)) ?? 0;
        return from && count ? new Uint8Array(this.page.memory().buffer).slice(from, from + count) : null;
    }
    /**
     * @internal The host's edits in every page of its match (purr/share.h), for a dev server's page: what is heard comes
     * after a frame. False for a program built without it, as every one that ships is.
     */
    share(machine, answer, heard) {
        if (!this.page.exports()?.purr_page_share)
            return false;
        this.sharing = { machine, answer, heard };
        return this.pass(new TextEncoder().encode(machine), at => {
            this.page.exports().purr_page_share(at, answer);
            return true;
        });
    }
    /** @internal A purr_share_word, and its bytes. */
    shareSay(word, bytes = new Uint8Array()) {
        if (this.closed || !this.sharing)
            return false;
        if (word === 1 || word === 2)
            this.sharing.answer = word; // Accepted or declined: the next build knows it too
        return this.pass(bytes, (at, size) => this.page.exports().purr_page_share_say(word, at, size) !== 0);
    }
    /** @internal Its Consensus rooms take a build their project doesn't know, once this has registered it. */
    registered(by) {
        this.registers = by;
        this.page.exports()?.purr_page_consensus_registers?.(1);
    }
    /** @internal In a Consensus room, or opening one: everyone in it runs the same build until they leave it. */
    get hostless() {
        const at = this.closed ? 0 : this.page.exports()?.purr_page_status() ?? 0;
        return at !== 0 && new Uint8Array(this.page.memory().buffer)[at + 58] !== 0;
    }
    /** The build a room waits for, asked of the dev server once. */
    askToRegister(by) {
        const at = this.page.exports()?.purr_page_consensus_unregistered?.() ?? 0;
        if (!at) {
            this.registering = "";
            return;
        }
        const memory = this.page.memory().buffer;
        const build = [...new Uint8Array(memory, at, 32)].map(byte => byte.toString(16).padStart(2, "0")).join("");
        if (this.registering === build)
            return;
        this.registering = build;
        const page = this.page;
        const said = (why) => {
            if (this.closed || this.page !== page || this.registering !== build)
                return;
            this.registering = "";
            this.pass(new TextEncoder().encode(why), from => {
                page.exports().purr_page_consensus_registered(from);
                return true;
            });
        };
        by(this.options.projectKey ?? "", build, new DataView(memory).getUint32(at + 32, true)).then(said, error => said(`The dev server didn't register the build (${error?.message ?? error}). Try again.`));
    }
    hearShare() {
        for (let i = 0; i < 64 && this.sharing; i++) {
            const event = this.page.exports()?.purr_page_share_next?.() ?? 0;
            if (!event)
                return;
            this.sharing.heard(event, this.bytesOf(e => e.purr_page_share_told?.(), e => e.purr_page_share_size?.()) ?? new Uint8Array());
        }
    }
    /** Swaps a new build into the page's running simulation, keeping its state. Returns false if none is running. */
    static async hotReload(nextGame, nextPage) {
        if (!current || current === "loading")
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
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_travel || !memory) {
            return {
                state: "off", first: 0, kept: 0, last: 0, shown: 0, tickRate: 0,
                paused: false, replaying: false, playing: false,
                checked: 0, differs: 0, unreadable: 0, otherBuild: 0, background: false, followed: 0,
                hash: "0000000000000000", expected: "0000000000000000", got: "0000000000000000",
                why: "", refused: "", fieldsReset: 0, entitiesDropped: 0, tasksDropped: 0,
            };
        }
        const at = exports.purr_page_travel();
        const bytes = new Uint8Array(memory.buffer).slice(at, at + 336);
        const view = new DataView(bytes.buffer);
        const text = (from, size) => {
            const end = bytes.indexOf(0, from);
            return new TextDecoder().decode(bytes.subarray(from, end < 0 || end > from + size ? from + size : end));
        };
        const hex64 = (offset) => view.getBigUint64(offset, true).toString(16).padStart(16, "0");
        const stateCode = view.getUint32(0, true);
        const state = TRAVEL_STATES[stateCode] ?? "off";
        const playing = bytes[36] !== 0;
        return {
            state,
            first: view.getUint32(4, true),
            kept: view.getUint32(8, true),
            last: view.getUint32(12, true),
            shown: view.getUint32(16, true),
            tickRate: view.getUint32(20, true),
            paused: state === "paused" || (state === "replay" && !playing),
            replaying: state === "replay",
            playing,
            checked: view.getUint32(24, true),
            differs: view.getUint32(28, true),
            unreadable: view.getUint32(32, true),
            otherBuild: bytes[37],
            background: bytes[38] !== 0,
            followed: bytes[39],
            hash: hex64(40),
            expected: hex64(48),
            got: hex64(56),
            why: text(64, 128),
            refused: text(192, 128),
            fieldsReset: view.getUint32(320, true),
            entitiesDropped: view.getUint32(324, true),
            tasksDropped: view.getUint32(328, true),
        };
    }
    /** Loads and starts the game with a match on this page. Resolves when it's ready for the first `frame()`. */
    static async load(game, options) {
        const given = (options ?? {});
        checkGame(game);
        checkOptions(given, this.optionNames);
        this.checkOwnOptions(given);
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
        "relay", "projectKey", "hosting", "region", "print", "printErr", "canvas", "camera", "correctionSmoothing", "desyncCheck", "timeTravel", "checkpoint",
    ];
    /** @internal A binding's options, checked by its class. */
    static checkOwnOptions(_options) { }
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
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports || !memory)
            return;
        if (this.hearersOf !== boundClasses.length)
            this.bindHearers();
        if (this.wantedDirty && this.viewWantEnabled)
            this.sendWant();
        this.devices.write(this.page.memory().buffer, exports.purr_page_input(), exports.purr_page_press);
        const [width, height] = this.devices.size();
        exports.purr_page_frame_info(0, width, height);
        if (this.namedCamera && (this.cameraNumber >= 0 || this.cameraNowNumber >= 0))
            this.askNamedCamera(this.namedCamera);
        if (this.cameraNumber >= 0)
            this.writeCamera(exports, width, height);
        if (this.cameraNowNumber >= 0)
            this.writeCameraNow(exports);
        this.page.frame();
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
     * on press and release. Changing the object alone sends nothing. Throws if `input` isn't this game's input.
     */
    setInput(input) {
        this.check();
        const info = inputInfo(input);
        const own = this.schema.types[this.schema.input ?? -1]?.name;
        if (!info) {
            if (input instanceof Input) {
                throw new PurrError("PWB0016", `sim.setInput was given ${described(input)}, whose class isn't part of the game. Declare the class in a file ` +
                    "that @purrnet/vite builds, as `export class Controls extends Input { ... }`.");
            }
            throw new PurrError("PWB0013", `sim.setInput needs an object of the game's input class, like ` +
                `${own ? `sim.setInput(new ${own}())` : "sim.setInput(new Controls())"}, not ${described(input)}`);
        }
        if (!this.isOurGame(info.game)) {
            throw new PurrError("PWB0008", `${info.name} is another game's input. Pass ${own ? `this game's, ${own}` : "the input of the game this page loaded"}.`);
        }
        if (own !== info.name) {
            throw new PurrError("PWB0013", own ? `${info.name} isn't this game's input, so sim.setInput can't send it. Pass a ${own}.`
                : `This game takes no input, so sim.setInput can't send ${info.name}. Read it in simulated code: @simulate move(controls: ${info.name}).`);
        }
        const given = this.givenInput ??= { info, values: {} };
        given.info = info;
        const from = input;
        for (const field in info.fields)
            given.values[field] = from[field];
        this.giveInput(given.info, given.values);
    }
    giveInput(info, values) {
        const type = this.schema.input ?? -1;
        const size = this.schema.types[type].size;
        const exports = this.page.exports();
        const at = exports?.purr_page_buffer(size);
        if (!exports || !at)
            return; // The program stopped, which frame() says
        this.values.writeInput(type, info.name, values, info.fields, new DataView(this.page.memory().buffer, at, size));
        if (!exports.purr_page_local_value?.(type, 0, 0, 0, 0, at, size)) {
            throw new PurrError("PWB0007", `The running game can't take ${info.name} from sim.setInput, as it's from another build. ` +
                "Build the game again and reload the page.");
        }
    }
    /** Another build of the game runs: the last input the page set is set in it too, as a page may set one only once. */
    giveInputAgain() {
        const given = this.givenInput;
        if (!given)
            return;
        try {
            if (this.schema.types[this.schema.input ?? -1]?.name !== given.info.name) {
                throw new PurrError("PWB0013", `${given.info.name} is no longer this game's input, so the one sim.setInput set is gone. Set the new one.`);
            }
            this.giveInput(given.info, given.values);
        }
        catch (error) { // The build goes on: the page's next setInput fits it, or throws where it's written
            this.givenInput = null;
            console.warn(error.message);
        }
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
     * The camera every input carries, from the camera the page draws with, quantized as the input sends it (compile.c,
     * add_player_camera): its place in tenths of a millimetre; its turn by the convention every engine sends, Unity's
     * (looking along its +z, up its +y: a Three.js camera's world quaternion times half a turn about its own y), as
     * Three.js's Euler in the order 'YXZ' (pitch, yaw, roll: Y times X times Z, as purr_euler_q puts them together,
     * read back for Three.js by PurrCameraLookingBack) in 1/16777216 of a turn, each kept unwrapped
     * (the one nearest the last), so passing a whole turn is a small change; its lens in hundredths of a degree, 1/10000
     * and millimetres. A Three.js camera's lens is its own numbers (`fov`, `aspect`, `near`, `far`, and for an
     * orthographic one `(top - bottom) / 2 / zoom`); a camera of matrices alone has its lens read from its projection.
     */
    takeCamera(camera) {
        const m = camera.matrixWorld.elements, s = this.sentCamera;
        s[0] = quantized(m[12], 10000);
        s[1] = quantized(m[13], 10000);
        s[2] = quantized(m[14], 10000);
        // The turn without the scale, as Three.js's Matrix4.decompose, turned half about its own y (its x and z columns
        // negated: looking along its +z, as sent), then Euler.setFromRotationMatrix's 'YXZ'
        let sx = Math.hypot(m[0], m[1], m[2]);
        const sy = Math.hypot(m[4], m[5], m[6]), sz = Math.hypot(m[8], m[9], m[10]);
        const det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
        if (det < 0)
            sx = -sx;
        if (sx && sy && sz && Number.isFinite(det)) {
            const m11 = -m[0] / sx, m21 = -m[1] / sx, m31 = -m[2] / sx, m22 = m[5] / sy, m13 = -m[8] / sz, m23 = -m[9] / sz, m33 = -m[10] / sz;
            const x = Math.asin(-Math.min(Math.max(m23, -1), 1));
            const level = Math.abs(m23) < 0.9999999;
            s[3] = unwrapped(s[3], x);
            s[4] = unwrapped(s[4], level ? Math.atan2(m13, m33) : Math.atan2(-m31, m11));
            s[5] = unwrapped(s[5], level ? Math.atan2(m21, m22) : 0);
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
        s[6] = quantized(Math.min(Math.max(fov, 0), 180), 100);
        s[7] = quantized(Math.min(Math.max(aspect, 0), 100000), 10000);
        s[8] = quantized(near, 1000);
        s[9] = quantized(far, 1000);
        s[10] = quantized(size, 1000);
        s[11] = orthographic ? 1 : 0;
    }
    /** PurrCameraNow, this frame's: the camera last drawn with (or named), or the last one known. */
    writeCameraNow(exports) {
        const size = this.schema.types[this.cameraNowNumber]?.size ?? 0;
        if (!size || !exports.purr_page_local_value)
            return;
        const at = exports.purr_page_buffer(size);
        if (!at)
            return;
        const memory = this.page.memory().buffer;
        new Uint8Array(memory, at, size).fill(0);
        const view = new DataView(memory, at, size);
        const offsets = this.cameraNowOffsets;
        for (let i = 0; i < offsets.length; i++) {
            if (offsets[i] < 0)
                continue;
            if (i === PLAYER_CAMERA_PARTS.length - 1)
                view.setUint8(offsets[i], this.sentCamera[i]);
            else
                view.setInt32(offsets[i], this.sentCamera[i], true);
        }
        exports.purr_page_local_value(this.cameraNowNumber, 0, 0, 0, 0, at, size);
    }
    /** PurrPageCamera, this frame's: the camera the page last drew with and the screen's size. */
    writeCamera(exports, width, height) {
        const size = this.schema.types[this.cameraNumber]?.size ?? 0;
        if (!size || !exports.purr_page_local_value)
            return;
        if (!this.cameraToWorld && ++this.cameraMissing === 120) {
            console.warn("The game's input reads devices.camera, but the page hasn't said which camera it draws with, so " +
                "the camera's answers are zero. Name it: Simulation.load(game, { canvas, camera }), or sim.camera(camera) " +
                "(again to switch cameras). With @purrnet/three's Simulation, drawing its scene with renderer.render(scene, " +
                "camera) is enough.");
        }
        const at = exports.purr_page_buffer(size);
        if (!at)
            return;
        const memory = this.page.memory().buffer;
        new Uint8Array(memory, at, size).fill(0);
        const view = new DataView(memory, at, size);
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
        exports.purr_page_local_value(this.cameraNumber, 0, 0, 0, 0, at, size);
    }
    /** @internal Called by purr.js after a background heartbeat frame rewrites the view packet in WASM memory. */
    backgroundFrame() {
        if (this.closed || this.failure)
            return;
        if (this.hearersOf !== boundClasses.length)
            this.bindHearers();
        if (this.wantedDirty && this.viewWantEnabled)
            this.sendWant();
        this.syncPacket();
    }
    syncPacket() {
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports || !memory || this.closed)
            return;
        // The program's memory may have grown in the frame: read it as it is now
        const buffer = memory.buffer;
        if (this.packet.held && performance.now() < this.heldUntil) {
            const at = exports.purr_page_view();
            if (!at || (new DataView(buffer, at).getUint32(20, true) & IN_MATCH) === 0) { // In no match yet
                if (this.workQueue.pending)
                    this.workQueue.takeWork(exports); // A worker needs no match
                this.authentication?.frame(); // The host asks who this is before it has it back
                if (this.sharing)
                    this.hearShare();
                if (this.registers)
                    this.askToRegister(this.registers);
                return;
            }
        }
        const problem = this.packet.parse(buffer, exports.purr_page_view(), exports.purr_page_view_size());
        if (problem)
            throw this.fail(new PurrError("PWB0007", problem));
        this.takeInHand();
        const gameHash = this.packet.header?.gameHash ?? null;
        if (gameHash !== null && this.lastGameHash !== null && gameHash !== this.lastGameHash) {
            this.lastGameHash = gameHash;
            this.reloadLayout(exports);
        }
        else {
            if (gameHash !== null)
                this.lastGameHash = gameHash;
            this.takeSent();
        }
        // Before anything of the page's hears the frame: what awaits a result goes on with this frame's match
        if (this.workQueue.pending)
            this.workQueue.takeWork(exports);
        this.authentication?.frame();
        this.hear();
        this.hearDisconnects();
        for (const show of this.staticViews) {
            this.atHand(); // What the page ran before it may have sent a command
            show();
        }
        this.atHand();
        for (const listener of this.listeners)
            listener(this.packet);
        if (this.sharing)
            this.hearShare();
        if (this.registers)
            this.askToRegister(this.registers);
    }
    /** Each match gone from since the last frame (one left for another it started or joined isn't counted). One that ended in a frame where another began is heard as left. */
    hearDisconnects() {
        const at = this.page.exports().purr_page_status() + DISCONNECTS_AT;
        const count = new DataView(this.page.memory().buffer).getUint32(at, true);
        if (count === this.disconnects)
            return;
        const went = Math.max(1, count - this.disconnects);
        this.disconnects = count;
        if (!count)
            return;
        const { state, server, reason, message } = this.status;
        // A refused open reports Denied while the solo match keeps running.
        const report = state === "offline" || (state === "connected" && server && reason === "denied");
        for (let i = 1; i <= went; i++) {
            const gone = i < went || !report ? { reason: "left", message: "" } : { reason, message };
            for (const hearer of [...disconnectedHearers])
                hearer(gone);
        }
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
        const exports = this.page.exports(), memory = this.page.memory();
        if (!exports || !memory)
            return;
        const problem = this.packet.reread(memory.buffer, exports.purr_page_view(), exports.purr_page_view_size());
        if (problem)
            throw this.fail(new PurrError("PWB0007", problem));
        this.takeInHand();
    }
    /** The frame's heard events, to the page's methods that hear them: before the views, as Purr's local handlers. */
    hear() {
        if (this.hearersOf !== boundClasses.length) {
            this.bindHearers();
            this.syncWantAfterBind();
        }
        for (const entity of this.packet.fresh)
            this.classify(entity);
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
            this.classOfEntity.set(entity, found);
        return found;
    }
    /** The entity's class, found now where it wasn't yet (a reference read before the entity's first frame here). */
    classOf(entity, asked) {
        let known = this.classOfEntity.get(entity);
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
                this.classes.push({ type, info, component });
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
        const add = (name, verified, hearer) => {
            const number = this.typeOf.get(name);
            if (number === undefined)
                return; // A program of another build: PWB0007 says so where it matters
            this.markWanted(number);
            const hearers = verified ? this.verifiedHearers : this.hearers;
            const list = hearers.get(number) ?? [];
            list.push(hearer);
            hearers.set(number, list);
        };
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
                const captureKeys = schemaFields
                    .filter(f => f.name !== "self" && f.name !== "line" && f.kind !== "grid")
                    .map(f => f.name);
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
        const exports = this.page.exports();
        const at = exports.purr_page_status();
        const bytes = new Uint8Array(this.page.memory().buffer).slice(at, at + 392);
        const view = new DataView(bytes.buffer);
        const text = (from, size) => {
            const end = bytes.indexOf(0, from);
            return new TextDecoder().decode(bytes.subarray(from, end < 0 || end > from + size ? from + size : end));
        };
        this.lastStatus = {
            state: STATES[view.getUint32(0, true)] ?? "offline",
            player: view.getUint32(8, true),
            ping: view.getUint32(12, true),
            server: bytes[56] !== 0,
            room: text(60, 64),
            message: text(124, 256),
            reason: REASONS[view.getUint32(4, true)] ?? "failed",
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
        return new ComponentRows(this.packet, type, this.schema.types[type], this.refreshRows);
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
            if (read && purr in read)
                value[name] = read[purr];
        }
        return value;
    }
    /** The field `get` was asked for by name, found once. */
    askField(component, name) {
        const type = this.typeNumber(component, "get", "component"), label = labelOf(component);
        let field, names;
        if (typeof component === "function") {
            const fields = fieldsOfClass(component), own = fields.get(name);
            field = own ? this.fieldAt(own.component, own.purr) : null;
            names = [...fields].filter(([, of]) => this.fieldAt(of.component, of.purr)).map(([field]) => field);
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
        const exports = this.page.exports();
        const at = exports.purr_page_buffer(bytes.length);
        if (!at) {
            throw new PurrError("PWB0014", `${asking} has ${bytes.length} bytes of values, and the limit is 1024. Send less, like a URL of a big file.`);
        }
        new Uint8Array(this.page.memory().buffer, at, bytes.length).set(bytes);
        if (!exports.purr_page_command(type, words[0], words[1], words[2], words[3], at, bytes.length)) {
            throw new PurrError("PWB0014", `${asking} wasn't sent. ` + (this.status.state !== "connected"
                ? `This page isn't in a match (sim.status.state is "${this.status.state}"). Wait until it's "connected".`
                : "Check the 1024-byte limit and UTF-8 strings. If 32 commands are already waiting on this channel, let the match send them before trying again."));
        }
    }
    /** Stops the game. The page can then load another. */
    close() {
        if (this.closed)
            return;
        this.closed = true;
        this.workQueue.dropWork(asking => new PurrError("PWB0019", `${asking} has no result: the simulation was closed while it ran.`));
        this.page.dispose?.();
        this.detachConsole?.();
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
            const info = simulatedInfo(type, asking);
            if (!info || kind === "singleton" || kind === "command") {
                const what = info ? `${info.name}, a simulated class` : described(type);
                throw new PurrError("PWB0006", `${asking} needs one of the game's ${kind ?? "component"}s, not ${what}`);
            }
            resolved = info.component;
        }
        else if (typeof type === "object" && type !== null && entityInfo(type, asking)) {
            const def = entityInfo(type, asking);
            if (kind === "singleton" || kind === "command") {
                throw new PurrError("PWB0006", `${asking} needs one of the game's ${kind}s, not ${def.name}, a defined entity`);
            }
            resolved = def.component;
        }
        else {
            resolved = type;
        }
        if (typeof resolved !== "string") {
            const kinds = kind ? [kind] : ["component", "singleton", "command"];
            if (!resolved || !kinds.includes(resolved.kind) || typeof resolved.name !== "string") {
                const example = kind === "singleton" ? "Tally" : kind === "command" ? "Mark" : "Runner";
                const what = resolved && typeof resolved === "object" && "kind" in resolved && typeof resolved.name === "string"
                    ? `${resolved.name}, a ${resolved.kind}` : described(resolved);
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
            if (!(section = packet.sectionByType[type]))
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
    /** @internal Session's: asks the running program to open, join, leave, kick, ban, unban, close, end or start a match. */
    request(kind, member, text = null, number = 0) {
        this.check();
        const exports = this.page.exports();
        if (!exports?.purr_page_request) {
            throw new PurrError("PWB0003", `${member} isn't in this build. Build the game again with \`purr web\`.`);
        }
        // Reopening the invite here would close its signaling socket while it is still connecting.
        const invite = this.page.initialJoin;
        if (invite) {
            this.page.initialJoin = "";
            if (kind === SESSION_REQUEST.JOIN && this.packet.frame === 0 && text === invite)
                return;
        }
        let textPtr = 0;
        if (text !== null) {
            const bytes = new TextEncoder().encode(text);
            textPtr = exports.purr_page_buffer(bytes.length + 1);
            if (!textPtr) {
                throw new PurrError("PWB0014", `${member}: the text is too long (${bytes.length} bytes)`);
            }
            const mem = new Uint8Array(this.page.memory().buffer, textPtr, bytes.length + 1);
            mem.set(bytes);
            mem[bytes.length] = 0;
        }
        this.statusFrame = -1;
        if (!exports.purr_page_request(kind, textPtr, number >>> 0)) {
            throw new PurrError("PWB0014", `The game refused ${member}`);
        }
    }
    /** @internal SimulatedHost's. */
    isAlive(entity) { return entity.alive; }
    /** @internal SimulatedHost's: a simulated class's command method, called on one of its objects. */
    sendCommand(command, values, entity) {
        this.sendValues(command, values, entity, this.boundValues);
    }
    /** @internal A binding's: asks the program to include `type` in the view packet, rewriting this frame if needed. */
    wantType(type) {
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
        const exports = this.page.exports();
        if (!enabled) {
            this.wantedDirty = false;
            this.wantedSent = false;
            exports?.purr_page_view_want?.(0, 0, 0);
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
        const exports = this.page.exports();
        const types = this.schema.types.length;
        this.wantedDirty = false;
        if (!exports?.purr_page_view_want || !types) {
            this.wantedSent = false;
            return;
        }
        const words = (types + 63) >>> 6;
        // purr_page_view_want reads `words` u64s for match types followed by `words` u64s for local entities (zeros)
        const bytes = words * 16;
        const at = exports.purr_page_buffer(bytes);
        if (!at) {
            exports.purr_page_view_want(0, 0, 0);
            this.wantedSent = false;
            return;
        }
        const view = new DataView(this.page.memory().buffer, at, bytes);
        for (let i = 0; i < words * 2; i++)
            view.setUint32(i * 4, this.wanted[i], true);
        for (let i = words * 2; i < words * 4; i++)
            view.setUint32(i * 4, 0, true);
        exports.purr_page_view_want(at, types, 0);
        this.wantedSent = true;
    }
    /** Rewrites and re-parses the last frame's view packet (`purr_page_view_again`) so a first read sees live values. */
    reread() {
        const exports = this.page.exports();
        if (!exports?.purr_page_view_again || this.packet.held)
            return false;
        if (!exports.purr_page_view_again())
            return false;
        const buffer = this.page.memory().buffer;
        const problem = this.packet.reread(buffer, exports.purr_page_view(), exports.purr_page_view_size());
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
    startWork(...args) {
        this.check();
        return this.workQueue.startWork(...args);
    }
    endWork(work) { this.workQueue.endWork(work); }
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
        next.types.forEach((type, i) => {
            if (!this.typeOf.has(type.name))
                this.typeOf.set(type.name, i);
        });
        this.values = new Values(next.types, next.enums ?? [], this._game.flags ?? []);
        this.boundValues = next.enums?.length
            ? new Values(next.types, next.enums, this._game.flags ?? [], true) : this.values;
        this.workQueue.bind(this.page, next, this.boundValues);
        this.pageValues = new Values(next.types, next.enums ?? [], this._game.flags ?? [], {
            simulated: true,
            freeze: true,
            cloneMaps: true,
            resolveEntity: entity => this.entityObject(entity),
        });
        this.classValues = new Values(next.types, next.enums ?? [], this._game.flags ?? [], {
            simulated: true,
            resolveEntity: entity => this.entityObject(entity),
        });
        this.schemaGen++;
        this.fields.clear();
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
        this.cameraNowNumber = this.typeOf.get("PurrCameraNow") ?? -1;
        this.cameraNowOffsets = cameraNowOffsets(next.types, this.cameraNowNumber);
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
        this.giveInputAgain();
    }
    /** Resets and remaps the wanted bitset when a hot-reloaded build changes the layout (`gameHash`). */
    reloadLayout(exports) {
        const at = exports.purr_page_schema();
        const size = exports.purr_page_schema_size();
        if (at && size > 0) {
            const buffer = this.page.memory().buffer;
            const next = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer).slice(at, at + size)));
            this.applySchema(next);
        }
        else {
            this.applySchema(this.schema);
        }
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
    return entityInfo(component, "get")?.name ?? simulatedInfo(component, "get")?.name ?? component.name;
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
    if (options.hosting !== undefined && options.hosting !== "consensus" && options.hosting !== "player-hosted") {
        throw new PurrError("PWB0010", `Simulation.load's \`hosting\` must be "consensus" or "player-hosted", not ${described(options.hosting)}`);
    }
    if (options.region && options.hosting === "player-hosted") {
        throw new PurrError("PWB0010", "Simulation.load's `region` is where a Consensus room opens. Remove `region`, or `hosting: \"player-hosted\"`.");
    }
    if (options.checkpoint !== undefined && !(options.checkpoint instanceof Uint8Array)) {
        throw new PurrError("PWB0010", `Simulation.load's \`checkpoint\` must be a Uint8Array from sim.saveCheckpoint(), not ${described(options.checkpoint)}`);
    }
}
/** PurrCameraNow's numbers, in the order its struct has them (compile.c, add_player_camera), the bool last. */
const PLAYER_CAMERA_PARTS = ["position.x", "position.y", "position.z", "angles.x", "angles.y", "angles.z", "lens.fieldOfView",
    "lens.aspect", "lens.nearClipPlane", "lens.farClipPlane", "lens.orthographicSize", "lens.orthographic"];
/** Where each of PLAYER_CAMERA_PARTS is in PurrCameraNow, -1 for one the build hasn't. */
function cameraNowOffsets(types, now) {
    const camera = types[now]?.fields.find(f => f.name === "camera");
    const sent = camera ? types[camera.ref] : undefined;
    return PLAYER_CAMERA_PARTS.map(part => {
        const [name, member] = part.split(".");
        const field = sent?.fields.find(f => f.name === name);
        if (!camera || !field)
            return -1;
        if (field.kind === "struct") {
            const inner = types[field.ref]?.fields.find(f => f.name === member);
            return inner ? camera.offset + field.offset + inner.offset : -1;
        }
        return camera.offset + field.offset + "xyz".indexOf(member) * 4;
    });
}
/** `value` in `1 / per` of its unit, as a whole number the input holds (0 for one not a number). */
function quantized(value, per) {
    const n = Math.round(Math.min(Math.max(value * per, -2e9), 2e9));
    return Number.isNaN(n) ? 0 : n;
}
/** An angle in radians as 1/16777216 of a turn, moved from `last` the shortest way round. */
function unwrapped(last, radians) {
    if (!Number.isFinite(radians))
        return last;
    const now = Math.round(radians * (16777216 / (2 * Math.PI))) & 0xFFFFFF;
    const change = ((now - (last & 0xFFFFFF) + 8388608) & 0xFFFFFF) - 8388608;
    return (last + change) | 0;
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
const SESSION_REQUEST = {
    START: 1,
    JOIN: 2,
    LEAVE: 4,
    OPEN: 5,
    CLOSE: 6,
    KICK: 7,
    KICK_ALL: 8,
    END: 9,
    BAN: 13,
    UNBAN: 14,
};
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
    open() {
        activeSimulation("Session.open()").request(SESSION_REQUEST.OPEN, "Session.open()");
    },
    join(code) {
        const sim = activeSimulation("Session.join(...)");
        if (typeof code !== "string" || !/^[0-9a-z]+(\/[0-9]+)?$/i.test(code.trim())) {
            throw new PurrError("PWB0010", `Session.join needs a room code from the host's Session.room, like "K7QF2M", not ${described(code)}`);
        }
        sim.request(SESSION_REQUEST.JOIN, "Session.join(...)", code.trim());
    },
    leave() {
        activeSimulation("Session.leave()").request(SESSION_REQUEST.LEAVE, "Session.leave()");
    },
    kick(player, message = "") {
        const sim = activeSimulation("Session.kick(...)");
        sim.request(SESSION_REQUEST.KICK, "Session.kick(...)", message, checkPlayer("Session.kick(...)", player));
    },
    kickAll(message = "") {
        activeSimulation("Session.kickAll()").request(SESSION_REQUEST.KICK_ALL, "Session.kickAll()", message);
    },
    ban(player, message = "") {
        const sim = activeSimulation("Session.ban(...)");
        sim.request(SESSION_REQUEST.BAN, "Session.ban(...)", message, checkPlayer("Session.ban(...)", player));
    },
    unban(player) {
        const sim = activeSimulation("Session.unban(...)");
        sim.request(SESSION_REQUEST.UNBAN, "Session.unban(...)", null, checkPlayer("Session.unban(...)", player));
    },
    close() {
        activeSimulation("Session.close()").request(SESSION_REQUEST.CLOSE, "Session.close()");
    },
    end() {
        activeSimulation("Session.end()").request(SESSION_REQUEST.END, "Session.end()");
    },
    start() {
        activeSimulation("Session.start()").request(SESSION_REQUEST.START, "Session.start()");
    },
    onDisconnected(listener) {
        if (typeof listener !== "function") {
            throw new PurrError("PWB0010", `Session.onDisconnected needs a function that takes ({ reason, message }), not ${described(listener)}`);
        }
        const hearer = (gone) => listener(gone); // One listener given twice hears twice, and each stops by itself
        disconnectedHearers.add(hearer);
        return () => { disconnectedHearers.delete(hearer); };
    },
    get room() {
        if (!current || current === "loading")
            return "";
        return current.status.room;
    },
});
// Scripts read two page globals. Keep overlapping rebuilds from booting each other's program.
let installing = Promise.resolve();
function programSchema(game, exports, memory) {
    const at = exports.purr_page_schema();
    const size = exports.purr_page_schema_size();
    // Copied out: the browser's decoder won't read memory the program shares with its threads
    const schema = JSON.parse(new TextDecoder().decode(new Uint8Array(memory.buffer).slice(at, at + size)));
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
    const queue = new WorkQueue();
    let exports;
    let scheduled = false;
    function pump() {
        scheduled = false;
        if (!queue.pending || !exports)
            return;
        exports.purr_page_workers_frame();
        queue.takeWork(exports);
        schedule();
    }
    function schedule() {
        if (queue.pending && !scheduled) {
            scheduled = true;
            requestAnimationFrame(pump);
        }
    }
    function prepare(wasm) {
        if (exports)
            return;
        if (typeof wasm.purr_page_workers_create !== "function" || !wasm.purr_page_workers_create()) {
            throw new PurrError("PWB0018", "Can't start compiled workers. Rebuild the game and serve it with cross-origin isolation and WebAssembly threads enabled.");
        }
        const page = wasm;
        const schema = programSchema(game, page, page.memory);
        queue.bind({ exports: () => page, memory: () => page.memory }, schema, new Values(schema.types, schema.enums ?? [], game.flags ?? [], true));
        exports = page;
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
            if (exports)
                start();
            else {
                values = structuredClone(values);
                nativeProgram(game).then(wasm => {
                    if (submission.cancelled)
                        return;
                    prepare(wasm);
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
/** Downloads purr.js and boots the WASM program: resolves when it's ready for its first frame. */
async function boot(game, options, attach, resumes = false) {
    // Give main the invite explicitly so the first Session.join can recognize the same request.
    // purr.js still handles ?host, latency and the other page arguments, and skips its own join for --join.
    const initialJoin = resumes || typeof location === "undefined" ? "" : (new URLSearchParams(location.search).get("join") ?? "").replace(/[^0-9a-z/]/gi, "");
    const words = initialJoin ? ["--join", initialJoin] : [];
    if (options.hosting !== "player-hosted")
        words.push("--hosting", "consensus");
    if (options.region)
        words.push("--region", options.region);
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
    // Its last lines are kept, for the failure's message (failure.ts)
    const output = new Output();
    const print = options.print ?? ((line) => console.log(line));
    const printErr = options.printErr ?? ((line) => console.error(line));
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
        print: (line) => { output.heard(line); print(line); },
        printErr: (line) => { output.heard(line); printErr(line); },
        onAbort: (error) => {
            const program = page.program?.() ?? null;
            const { message, ...known } = failure(error, output.all(), program);
            stopped(new PurrError("PWB0005", message, { cause: error, ...known }));
        },
        onExit: (code) => {
            const { message, ...known } = failure(null, output.all(), null, code);
            stopped(new PurrError("PWB0005", message, known), code !== 0); // A game that quit didn't fail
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
        const exports = page.exports();
        if (exports && exports.purr_page_ready && exports.purr_page_ready())
            break;
        if (exports && !exports.purr_page_ready) {
            throw new PurrError("PWB0003", "This build isn't for a web page. Build the game with `purr web`, not `purr build --web` or `purr unity --web`.");
        }
        await Promise.race([new Promise(next => setTimeout(next, 4)), failed]);
    }
    const schema = programSchema(game, page.exports(), page.memory());
    return { page, schema };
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