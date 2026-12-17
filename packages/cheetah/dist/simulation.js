// A game on the page: purr.js runs its program (built by purr web), whose frames the page runs from its own loop
// (`sim.frame()`), handing it the page's devices and reading what it shows from the frame's view packet.
import { bodyView, boundClasses, boundEntities, boundEvents, definedEntityObject, entityInfo, entityOfObject, eventObject, hostStarted, hostStopped, refreshSimulatedBindings, simulatedInfo, simulatedObject, } from "./authoring.js";
import { Authentication, keepAuthenticator, namedAuthenticator } from "./authentication.js";
import { described, PurrError } from "./errors.js";
import { described as failure, Output, reportFailure } from "./failure.js";
import { Quat, Vec2, Vec3 } from "./math.js";
import { PageDevices } from "./input.js";
import { FramePacket, IN_MATCH, PacketEntity } from "./packet.js";
import { Values } from "./values.js";
const REASONS = ["left", "timed-out", "wrong-build", "server-left", "failed", "ended", "kicked", "banned", "full", "closed", "denied"];
const disconnectedHearers = new Set();
/** Where the status has how many matches this machine left or lost (purr_embed_status.disconnects). */
const DISCONNECTS_AT = 384;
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
    /** The values the page read of an entity this frame, by component: read once a frame. */
    read = new WeakMap();
    readFrame = -1;
    transformNumber = -1;
    body3dNumber = -1;
    body2dNumber = -1;
    ownerNumber = -1;
    page;
    options;
    previousHashes = new Set();
    desyncCheckOn = false;
    timeTravelKeepSeconds = 0;
    devices;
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
    /** The bound classes of this game, with their component's type. */
    classes = [];
    values;
    /** Simulated TypeScript sees numeric enums. Raw game.js descriptors expose their string unions. */
    boundValues;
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
    authentication = null;
    disconnects = 0;
    /** @internal Made by load(), through create(). */
    constructor(game, page, schema, options) {
        this._game = game;
        this.page = page;
        this.options = options;
        this.devices = new PageDevices(window, options.canvas ?? null);
        this.applySchema(schema);
        this.authenticate(); // Before its first frame: the match it starts with asks too
        if (options.desyncCheck)
            this.setDesyncCheck(true);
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
    /** While paused or replaying, shows the world after `tick` ticks. */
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
        this.read = new WeakMap();
        return exports.purr_page_checkpoint_load(at, bytes.byteLength) !== 0;
    }
    /**
     * Swaps in a new build of the game without reloading the page, keeping the match's state. Returns true if the state
     * carried over.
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
        if (page !== this.page)
            this.page.dispose?.();
        keepAuthenticator(this._game, nextGame);
        this._game = nextGame;
        this.page = page;
        this.packet.hold(schema.typesHash === this.schema.typesHash);
        this.applySchema(schema);
        this.authenticate();
        if (this.desyncCheckOn)
            this.setDesyncCheck(true);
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
        if (this.timeTravelKeepSeconds > 0)
            this.setTimeTravel(this.timeTravelKeepSeconds);
        this.lastGameHash = null;
        this.statusFrame = -1;
        this.lastStatus = null;
        this.read = new WeakMap();
        this.readFrame = -1;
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
        "relay", "projectKey", "print", "printErr", "canvas", "desyncCheck", "timeTravel", "checkpoint",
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
        this.devices.write(this.page.memory().buffer, exports.purr_page_input());
        const [width, height] = this.devices.size();
        exports.purr_page_frame_info(0, width, height);
        this.page.frame();
        if (this.failure)
            throw this.failure;
        this.syncPacket();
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
                this.authentication?.frame(); // The host asks who this is before it has it back
                if (this.sharing)
                    this.hearShare();
                return;
            }
        }
        const problem = this.packet.parse(buffer, exports.purr_page_view(), exports.purr_page_view_size());
        if (problem)
            throw this.fail(new PurrError("PWB0007", problem));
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
        this.authentication?.frame();
        this.hear();
        this.hearDisconnects();
        for (const show of this.staticViews)
            show();
        for (const listener of this.listeners)
            listener(this.packet);
        if (this.sharing)
            this.hearShare();
    }
    /** Each match gone from since the last frame. Only one it left for another is there beside a later one, in a frame. */
    hearDisconnects() {
        const at = this.page.exports().purr_page_status() + DISCONNECTS_AT;
        const count = new DataView(this.page.memory().buffer).getUint32(at, true);
        if (count === this.disconnects)
            return;
        const went = Math.max(1, count - this.disconnects);
        this.disconnects = count;
        if (!count)
            return;
        const { state, reason, message } = this.status;
        for (let i = 1; i <= went; i++) {
            const gone = i < went || state !== "offline" ? { reason: "left", message: "" } : { reason, message };
            for (const hearer of [...disconnectedHearers])
                hearer(gone);
        }
    }
    /** Re-parses if a background frame rewrote the packet buffer in WASM memory before the page's next `frame()`. */
    ensureFreshPacket() {
        const cur = this.packet.view;
        if (!cur || this.packet.held)
            return;
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports || !memory)
            return;
        const at = exports.purr_page_view();
        const size = exports.purr_page_view_size();
        if (cur.buffer === memory.buffer && cur.byteOffset === at && cur.byteLength === size) {
            const header = this.packet.header;
            if (!header || (cur.getUint32(24, true) === header.tick
                && cur.getFloat32(32, true) === header.alpha
                && cur.getUint32(36, true) === this.packet.entities.length)) {
                return;
            }
        }
        this.syncPacket();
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
            const values = this.boundValues.read(this.packet, event.type, event.value);
            for (const hearer of hearers)
                hearer(event, values);
        }
    }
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
            const bindRows = (method, names) => {
                const slots = names.map(name => {
                    const index = this.typeOf.get(name) ?? -1;
                    if (index >= 0)
                        this.markWanted(index);
                    const script = this.classes.find(c => c.component === index);
                    const dim = name === "Box3D.Body" ? "3d" : name === "Box2D.Body" ? "2d" : undefined;
                    if (dim) {
                        const filter = this.typeOf.get(name.replace(".Body", ".CollisionFilter"));
                        if (filter !== undefined)
                            this.markWanted(filter);
                    }
                    return { index, script, name, dim };
                });
                const rows = [];
                const args = [];
                const call = (entity, values) => {
                    for (const slot of slots) {
                        if (entity.alive ? this.packet.valueOf(slot.index, entity) < 0
                            : !slot.script || !this.classOf(entity, slot.script.type))
                            return;
                    }
                    args.length = 0;
                    for (const value of values)
                        args.push(value);
                    for (const slot of slots)
                        args.push(slot.script ? this.objectOf(slot.script.type, entity)
                            : slot.dim ? bodyView(this, entity, slot.name, slot.dim) : this.cached(entity, slot.index));
                    methods[method].apply(type, args);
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
                const show = bindRows(view.method, view.components);
                const empty = [];
                this.staticViews.push(() => show(empty));
            }
            for (const heard of info.heard) {
                const bound = boundEvents.get(heard.event);
                const argsFor = (values) => {
                    if (heard.changedParams !== undefined) {
                        if (heard.changedParams === 0)
                            return [];
                        if (heard.changedParams === 1)
                            return [this.pageValue(values.value)];
                        return [this.pageValue(values.old), this.pageValue(values.value)];
                    }
                    return [bound && ours(bound.info.game)
                            ? eventObject(bound.type, Object.fromEntries(Object.entries(bound.info.fields)
                                .map(([field, purr]) => [field, this.pageValue(values[purr])])))
                            : Object.freeze(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, this.pageValue(v)])))];
                };
                if (heard.components) {
                    const dispatch = bindRows(heard.method, heard.components);
                    add(heard.event, heard.verified, (event, values) => {
                        const args = heard.eventParam || heard.changedParams !== undefined ? argsFor(values) : [];
                        if (event.target.every(word => word === 0))
                            dispatch(args);
                        else {
                            const target = this.packet.heardEntity(...event.target);
                            if (target)
                                dispatch(args, target);
                        }
                    });
                    continue;
                }
                const declared = type.prototype[heard.method];
                add(heard.event, heard.verified, heard.isStatic
                    ? (_event, values) => methods[heard.method].apply(type, argsFor(values))
                    : (event, values) => {
                        // For an entity of the class or one under it; one that overrides the method hears it itself
                        const target = this.packet.heardEntity(...event.target);
                        if (!target || (target.alive ? this.packet.valueOf(component, target) < 0 : !this.classOf(target, type)))
                            return;
                        const object = this.objectOf(type, target);
                        if (object[heard.method] !== declared)
                            return;
                        object[heard.method].apply(object, argsFor(values));
                    });
            }
            for (const shown of info.shown) {
                const self = this.schema.types[this.typeOf.get(shown.event) ?? -1]?.fields.find(f => f.name === "self");
                add(shown.event, shown.verified, (event, values) => {
                    const captured = {};
                    for (const [k, v] of Object.entries(values))
                        if (k !== "self" && k !== "line")
                            captured[k] = this.pageValue(v);
                    if (shown.isStatic) {
                        methods[shown.method].call(type, Object.freeze(captured));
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
                    type.prototype[shown.method].call(object, Object.freeze(captured));
                });
            }
        }
    }
    /** @internal SimulatedHost's: one of the match's entities is the object of its simulated class. */
    pageValue(value) {
        if (Array.isArray(value))
            return Object.freeze(value.map(v => this.pageValue(v)));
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
        if (!(value instanceof PacketEntity))
            return value;
        const type = this.classOf(value);
        return type ? this.objectOf(type, value) : value;
    }
    /** The session as of the last frame. */
    get status() {
        this.check();
        this.ensureFreshPacket();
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
        this.ensureFreshPacket();
        this.wantType(type);
        const entities = this.packet.entitiesWith(type, []);
        if (def)
            return entities.map(entity => this.definedObjectOf(def, entity));
        if (typeof component !== "function")
            return entities;
        return entities.map(entity => this.objectOf(component, entity));
    }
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
        const type = this.classOf(entity, asked) ?? asked;
        let objects = this.objects.get(type);
        if (!objects)
            this.objects.set(type, objects = new WeakMap());
        let object = objects.get(entity);
        if (!object)
            objects.set(entity, object = simulatedObject(type, entity, this));
        return object;
    }
    /**
     * `entity`'s `component` as of the last frame, blended between ticks, or undefined. Each call returns a new object, so
     * don't keep it across frames.
     */
    get(entity, component) {
        const type = this.typeNumber(component, "get", "component");
        const def = entityInfo(component, "get");
        const label = def ? def.name : component.name;
        const packetEntity = this.entity(entity, `get(entity, ${label})`);
        this.ensureFreshPacket();
        this.wantType(type);
        const at = this.packet.valueOf(type, packetEntity);
        const reader = typeof component === "function" ? this.boundValues : this.values;
        return at < 0 ? undefined : reader.read(this.packet, type, at);
    }
    /** The match's `singleton` as of the last frame, or undefined before the first frame. */
    single(singleton) {
        const type = this.typeNumber(singleton, "single", "singleton");
        this.ensureFreshPacket();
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
                : "Its values are over 1024 bytes, or a string isn't valid UTF-8."));
        }
    }
    /** Stops the game. The page can then load another. */
    close() {
        if (this.closed)
            return;
        this.closed = true;
        this.page.dispose?.();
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
    /** @internal SimulatedHost's: an entity's component, as the last frame showed it, read once a frame. */
    valuesOf(entity, component) {
        const type = this.typeNumber(component, "a simulated class's field", "component");
        return this.cached(entity, type);
    }
    /** @internal SimulatedHost's: an entity's component by schema name (e.g. "Box3D.Body"), or undefined if absent. */
    valuesByName(entity, componentName) {
        const type = this.typeOf.get(componentName);
        if (type === undefined)
            return undefined;
        return this.cached(entity, type);
    }
    /** @internal SimulatedHost's: live Simulated object for an entity. */
    simulatedFor(type, entity) {
        return this.objectOf(type, entity);
    }
    /** @internal SimulatedHost's. */
    singleValues(singleton) {
        const type = this.typeNumber(singleton, "single", "singleton");
        return this.boundSingleton(type);
    }
    /** @internal Resolve the link on demand, preserving the page object's identity. */
    parentOf(entity) {
        this.check();
        this.ensureFreshPacket();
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
        return this.pageValue(parent);
    }
    /** @internal Packet transforms are relative to the parent. */
    localPlaceOf(entity) {
        if (this.transformNumber < 0)
            return undefined;
        return this.cached(entity, this.transformNumber);
    }
    /** @internal SimulatedHost's: an entity's Transform, or its Box3D.Body / Box2D.Body pose, blended between ticks. */
    placeOf(entity) {
        const packetEntity = entity;
        const transform = this.localPlaceOf(packetEntity);
        if (transform) {
            let position = transform.localPosition, rotation = transform.localRotation;
            for (let up = packetEntity.parent; up; up = up.parent) {
                const pose = this.localPlaceOf(up);
                if (!pose)
                    continue;
                position = pose.localPosition.add(pose.localRotation.rotate(pose.localScale.mul(position)));
                rotation = pose.localRotation.mul(rotation);
            }
            return { position, rotation };
        }
        if (this.body3dNumber >= 0) {
            const body = this.cached(packetEntity, this.body3dNumber);
            if (body)
                return { position: body.position, rotation: body.rotation };
        }
        if (this.body2dNumber >= 0) {
            const body = this.cached(packetEntity, this.body2dNumber);
            if (body) {
                const p = body.position;
                const angle = Number(body.angle ?? 0);
                return { position: new Vec3(p.x, p.y, 0), rotation: Quat.axisAngle(Vec3.forward, angle) };
            }
        }
        return undefined;
    }
    /** @internal SimulatedHost's: the entity's Owner's player, 0 for none. */
    ownerOf(entity) {
        if (this.ownerNumber < 0)
            return 0;
        return Number(this.cached(entity, this.ownerNumber)?.player ?? 0);
    }
    /** @internal SimulatedHost's. */
    isOwner(entity) { return entity.isOwner; }
    /** @internal Session's: asks the running program to open, join, leave, kick, ban, unban, close, end or start a match. */
    request(kind, member, text = null, number = 0) {
        this.check();
        const exports = this.page.exports();
        if (!exports?.purr_page_request) {
            throw new PurrError("PWB0003", `${member} isn't in this build. Build the game again with \`purr web\`.`);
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
        this.read = new WeakMap();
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
    /** @internal SimulatedHost's: whether `game` is this simulation's current or pre-HMR game. */
    matchesGame(game) { return this.isOurGame(game); }
    /** @internal SimulatedHost's: singleton values looked up by Purr type name (used across HMR). */
    singleValuesByName(singletonName) {
        this.check();
        const type = this.typeOf.get(singletonName);
        return type === undefined ? undefined : this.boundSingleton(type);
    }
    boundSingleton(type) {
        this.ensureFreshPacket();
        this.wantType(type);
        const section = this.packet.sections.get(type);
        return section ? this.boundValues.read(this.packet, type, section.values) : undefined;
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
        this.transformNumber = this.typeOf.get("Transform") ?? -1;
        this.body3dNumber = this.typeOf.get("Box3D.Body") ?? -1;
        this.body2dNumber = this.typeOf.get("Box2D.Body") ?? -1;
        this.ownerNumber = this.typeOf.get("Owner") ?? -1;
        const words = (next.types.length + 63) >>> 6;
        this.wanted = new Uint32Array(words * 2);
        this.sent = new Uint32Array(words * 2);
        this.sentAll = true;
        this.wantedSent = false;
        this.wantedDirty = next.types.length > 0;
        if (this.transformNumber >= 0)
            this.markWanted(this.transformNumber);
        if (this.body3dNumber >= 0)
            this.markWanted(this.body3dNumber);
        if (this.body2dNumber >= 0)
            this.markWanted(this.body2dNumber);
        for (const name of this.wantedNames) {
            const index = this.typeOf.get(name);
            if (index !== undefined)
                this.markWanted(index);
        }
        this.bindHearers();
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
        this.read = new WeakMap();
        this.onLayoutReload(this.schema);
        if (this.viewWantEnabled)
            this.sendWant();
    }
    /** @internal Hook for bindings (`@purrnet/three`) to refresh cached schema offsets on hot reload. */
    onLayoutReload(_schema) { }
    cached(entity, type) {
        this.check();
        this.ensureFreshPacket();
        this.wantType(type);
        if (this.readFrame !== this.packet.frame) {
            this.readFrame = this.packet.frame;
            // A new frame: what was read before is stale (entries of a WeakMap can't be cleared, so it's a new one)
            this.read = new WeakMap();
        }
        let byType = this.read.get(entity);
        if (!byType)
            this.read.set(entity, byType = new Map());
        if (byType.has(type))
            return byType.get(type);
        const at = entity.alive ? this.packet.valueOf(type, entity) : -1;
        const values = at < 0 ? undefined : this.boundValues.read(this.packet, type, at);
        byType.set(type, values);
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
        return this.failure;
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
    for (const key of ["relay", "projectKey"]) {
        if (options[key] !== undefined && typeof options[key] !== "string") {
            throw new PurrError("PWB0010", `Simulation.load's \`${key}\` must be a string, not ${described(options[key])}`);
        }
    }
    if (options.checkpoint !== undefined && !(options.checkpoint instanceof Uint8Array)) {
        throw new PurrError("PWB0010", `Simulation.load's \`checkpoint\` must be a Uint8Array from sim.saveCheckpoint(), not ${described(options.checkpoint)}`);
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
/** Downloads purr.js and boots the WASM program: resolves when it's ready for its first frame. */
async function boot(game, options, attach, resumes = false) {
    const words = [];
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
    const exports = page.exports();
    const memory = page.memory();
    const at = exports.purr_page_schema();
    const size = exports.purr_page_schema_size();
    // Copied out: the browser's decoder won't read memory the program shares with its threads
    const schema = JSON.parse(new TextDecoder().decode(new Uint8Array(memory.buffer).slice(at, at + size)));
    if (schema.typesHash !== game.typesHash) {
        throw new PurrError("PWB0007", `game.js and the game program are from different builds (${game.typesHash} and ${schema.typesHash}). ` +
            "Run `purr web` again, then reload the page without its cache.");
    }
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