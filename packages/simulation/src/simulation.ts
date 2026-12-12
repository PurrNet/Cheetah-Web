// A game on the page: purr.js runs its program (built by purr web), whose frames the page runs from its own loop
// (`sim.frame()`), handing it the page's devices and reading what it shows from the frame's view packet.

import {
    bodyView,
    boundClasses,
    boundEntities,
    boundEvents,
    definedEntityObject,
    entityInfo,
    entityOfObject,
    eventObject,
    hostStarted,
    hostStopped,
    refreshSimulatedBindings,
    simulatedInfo,
    simulatedObject,
    type DefinedEntity,
    type DefinedEntityInfo,
    type EntityDefinition,
    type EntityInstance,
    type PlayerID,
    type Simulated,
    type SimulatedHost,
    type SimulatedInfo,
} from "./authoring.js";
import { described, PurrError } from "./errors.js";
import { described as failure, Output, reportFailure, type RunningProgram } from "./failure.js";
import { Quat, Vec2, Vec3 } from "./math.js";
import { PageDevices } from "./input.js";
import { FramePacket, PacketEntity, type HeardEvent } from "./packet.js";
import type { Command, Component, Entity, Game, Singleton } from "./types.js";
import { Values, type SchemaEnum, type SchemaType } from "./values.js";

/** Time-travel and recording options passed to `Simulation.load`. */
export interface TimeTravelOptions {
    /** Seconds of recent tick worlds to keep in memory for scrubbing and recording (0 disables). */
    readonly keepSeconds?: number;
}

/** Snapshot of time-travel and replay state (`sim.travel`). */
export interface TravelInfo {
    /** Current session mode: `"off"`, `"none"`, `"live"`, `"paused"`, or `"replay"`. */
    readonly state: "off" | "none" | "live" | "paused" | "replay";
    /** First tick recorded in the current session or replay. */
    readonly first: number;
    /** Oldest tick index whose full snapshot is still kept in the time-travel ring buffer (not a snapshot count). */
    readonly kept: number;
    /** Latest simulated tick index. */
    readonly last: number;
    /** Tick index currently displayed by the view layer. */
    readonly shown: number;
    readonly tickRate: number;
    readonly paused: boolean;
    readonly replaying: boolean;
    readonly playing: boolean;
    /** Replay ticks checked against recorded hashes. Live desyncCheck reports mismatches separately as errors. */
    readonly checked: number;
    /** Replay ticks whose world hash differed from the recording. */
    readonly differs: number;
    readonly unreadable: number;
    readonly otherBuild: number;
    readonly background: boolean;
    readonly followed: number;
    /** Hex world hash at `shown` (available when paused, replaying, or after a check). */
    readonly hash: string;
    readonly expected: string;
    readonly got: string;
    readonly why: string;
    readonly refused: string;
    readonly fieldsReset: number;
    readonly entitiesDropped: number;
    readonly tasksDropped: number;
}

/** How the game's page connects to the runtime and reads devices. Use `Session` to open, join or leave a match. */
export interface LoadOptions {
    /** Another relay's address, where the default (PurrLay) isn't the one. */
    readonly relay?: string;
    /** The PurrNet project a room on PurrLay belongs to: its public key, as the project's link holds it. */
    readonly projectKey?: string;
    /** Where the game's own prints go (Debug.Log); the console's log by default. */
    readonly print?: (line: string) => void;
    /** Where the program's errors go; the console's error by default. */
    readonly printErr?: (line: string) => void;
    /**
     * The element the game is played on (`renderer.domElement`): the mouse and touches are read where they are on it,
     * presses and the wheel when they're over it, and its size is the game's screen. The whole window when left out.
     */
    readonly canvas?: HTMLElement;
    /** Re-run every tick twice and report exact differing entity fields on nondeterminism. */
    readonly desyncCheck?: boolean;
    /** Keep recent ticks and record the match for time travel (`sim.pause()`, `sim.showTick(...)`, `sim.recording()`). */
    readonly timeTravel?: TimeTravelOptions;
    /** Optional in-memory checkpoint bytes (`sim.saveCheckpoint()`) to restore/migrate immediately after startup. */
    readonly checkpoint?: Uint8Array;
}

/** Payload of the `purr:reload` custom event dispatched during Vite live hot reload. */
export interface HotReloadDetail {
    readonly module?: string;
    readonly game?: Game;
    readonly typesHash?: string;
    readonly revision?: number;
}

/** The session, as the program says it after each frame. */
export interface Status {
    /** In no match, waiting for one, or playing. */
    readonly state: "offline" | "connecting" | "connected";
    /** This machine's player (1 on), 0 for none. */
    readonly player: number;
    /** The code others join the match by (LoadOptions.join), "" for none. */
    readonly room: string;
    /** This machine runs the match's server. */
    readonly server: boolean;
    /** The round trip to the server, in milliseconds. */
    readonly ping: number;
    /** What was said as the last match ended (a kick's message, a network that failed), "" for nothing. */
    readonly message: string;
}

/** @internal purr.js, as the page reaches it (platform/web/purr.js). */
export interface PurrPage {
    start(): Promise<void>;
    dispose?(): void;
    frame(): void;
    exports(): PageExports | null;
    memory(): WebAssembly.Memory | null;
    program(): RunningProgram | null;
}

/** @internal */
export interface PageExports {
    purr_page_ready(): number;
    purr_page_input(): number;
    purr_page_frame_info(seconds: number, width: number, height: number): void;
    purr_page_status(): number;
    purr_page_view(): number;
    purr_page_view_size(): number;
    purr_page_view_want?(bits: number, types: number, prefabs: number): void;
    purr_page_view_again?(): number;
    purr_page_desync_check?(on: number): void;
    purr_page_travel?(): number;
    purr_page_travel_keep?(seconds: number): void;
    purr_page_pause?(paused: number): number;
    purr_page_step?(): number;
    purr_page_show?(tick: number): number;
    purr_page_continue?(): number;
    purr_page_recording?(): number;
    purr_page_recording_size?(): number;
    purr_page_replay?(data: number, size: number): number;
    purr_page_replay_end?(): void;
    purr_page_inspect?(): number;
    purr_page_inspect_size?(): number;
    purr_page_checkpoint_save?(): number;
    purr_page_checkpoint_size?(): number;
    purr_page_checkpoint_load?(data: number, size: number): number;
    purr_page_schema(): number;
    purr_page_schema_size(): number;
    purr_page_buffer(size: number): number;
    purr_page_request?(kind: number, text: number, port: number): number;
    purr_page_command(type: number, birthLow: number, birthHigh: number, lineageLow: number, lineageHigh: number,
                      value: number, size: number): number;
}

/** @internal The schema the program says its types by (purr_schema_json). */
export interface Schema {
    readonly typesHash: string;
    readonly types: readonly SchemaType[];
    readonly enums: readonly SchemaEnum[];
}

/** A page's method that hears an event, handed the event's record and its values. */
type Hearer = (event: HeardEvent, values: Record<string, unknown>) => void;

/** The arguments `send` takes after the command: its values, which may be left out when all have defaults, then the
 * entity it's for, when its code takes an entity's components. */
type SendArguments<V> = {} extends V ? [values?: V, target?: Entity] : [values: V, target?: Entity];

/** What `entities`, `get` and a binding's `models` take: one of the module's components, a simulated class, or a defined entity. */
export type ComponentOf<V> = Component<V> | (abstract new () => Simulated & V) | DefinedEntity;

const STATES = ["offline", "connecting", "connected"] as const;
const TRAVEL_STATES = ["off", "none", "live", "paused", "replay"] as const;

/** The page's one simulation, while it's loading or running: purr.js runs one program a page. */
let current: Simulation | "loading" | null = null;

/** A listener of each frame's packet: a binding (`@purrnet/three`) reads what it shows from it. */
export type FrameListener = (packet: FramePacket) => void;

/** @internal What Simulation.load makes: Simulation, or a binding's class that extends it (`@purrnet/three`'s). */
export interface SimulationKind<T extends Simulation, O extends LoadOptions> {
    /** The options its load takes, which it says by name when one isn't. */
    readonly optionNames: readonly string[];
    /** Checks a binding's own options before anything loads: throws what's wrong. */
    checkOwnOptions(options: O): void;
    create(game: Game, page: PurrPage, schema: Schema, options: O): T;
}

export class Simulation implements SimulatedHost {
    /** The game this runs. */
    private _game: Game;
    get game(): Game { return this._game; }
    /** Each simulated class's objects, one an entity, made as the page first asks for it. */
    private readonly objects = new Map<Function, WeakMap<PacketEntity, Simulated>>();
    /** Each defined entity bundle's live objects, one per entity, made as the page first asks for it. */
    private readonly definedObjects = new Map<DefinedEntityInfo, WeakMap<PacketEntity, EntityInstance>>();
    /** The values the page read of an entity this frame, by component: read once a frame. */
    private read = new WeakMap<PacketEntity, Map<number, Record<string, unknown> | undefined>>();
    private readFrame = -1;
    private transformNumber = -1;
    private body3dNumber = -1;
    private body2dNumber = -1;
    private ownerNumber = -1;
    private page: PurrPage;
    private readonly options: LoadOptions;
    private readonly previousHashes = new Set<string>();
    private desyncCheckOn = false;
    private timeTravelKeepSeconds = 0;
    private readonly devices: PageDevices;
    private readonly packet = new FramePacket(this);
    private readonly typeOf = new Map<string, number>();
    private schema!: Schema;
    /** Deepest class first. Keep sibling types too for events heard on the frame an entity disappears. */
    private readonly classOfEntity = new WeakMap<PacketEntity, Function | Function[]>();
    private readonly bundled = new Set<Function>();
    /** The page's methods that hear each event, by its type; made again when more classes are bound. */
    private hearers = new Map<number, Hearer[]>();
    /** Those that hear it once the server confirmed its tick (@verified). */
    private verifiedHearers = new Map<number, Hearer[]>();
    private hearersOf = -1;
    private readonly staticViews: (() => void)[] = [];
    /** The bound classes of this game, with their component's type. */
    private classes: { readonly type: Function; readonly info: SimulatedInfo; readonly component: number }[] = [];
    private values!: Values;
    /** Simulated TypeScript sees numeric enums. Raw game.js descriptors expose their string unions. */
    private boundValues!: Values;
    private readonly listeners: FrameListener[] = [];
    /** Schema types wanted in the view packet: little-endian 64-bit word bitset stored as u32 pairs. */
    private wanted = new Uint32Array(0);
    /** The bitset the packet currently in hand was written with. */
    private sent = new Uint32Array(0);
    /** Names of wanted types, kept so a layout change remaps them by name. */
    private readonly wantedNames = new Set<string>();
    private wantedDirty = false;
    private wantedSent = false;
    private sentAll = true;
    private viewWantEnabled = true;
    private lastGameHash: bigint | null = null;
    private closed = false;
    private reloadNumber = 0;
    private pendingHotReload: Promise<boolean> | null = null;
    private failure: PurrError | null = null;
    private lastStatus: Status | null = null;
    private statusFrame = -1;

    /** @internal Made by load(), through create(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: LoadOptions) {
        this._game = game;
        this.page = page;
        this.options = options;
        this.devices = new PageDevices(window, options.canvas ?? null);
        this.applySchema(schema);
        if (options.desyncCheck) this.setDesyncCheck(true);
        if (options.checkpoint && options.checkpoint.byteLength > 0) {
            this.loadCheckpoint(options.checkpoint);
        }
        if (options.timeTravel?.keepSeconds && options.timeTravel.keepSeconds > 0) {
            this.setTimeTravel(options.timeTravel.keepSeconds);
        }
        hostStarted(this);
    }

    /** Turns single-machine tick re-execution desync checks on or off (reports differing fields as problems). */
    setDesyncCheck(on: boolean): void {
        this.check();
        this.desyncCheckOn = on;
        this.page.exports()?.purr_page_desync_check?.(on ? 1 : 0);
    }

    /** Keeps the last `keepSeconds` of tick worlds for time travel and recording (0 turns it off). */
    setTimeTravel(keepSeconds: number): void {
        this.check();
        this.timeTravelKeepSeconds = keepSeconds;
        this.page.exports()?.purr_page_travel_keep?.(keepSeconds);
    }

    /** Pauses the match (or active recording) to inspect or scrub ticks. */
    pause(): boolean {
        this.check();
        return (this.page.exports()?.purr_page_pause?.(1) ?? 0) !== 0;
    }

    /** Resumes the match from its latest tick (or resumes recording playback). */
    resume(): boolean {
        this.check();
        return (this.page.exports()?.purr_page_pause?.(0) ?? 0) !== 0;
    }

    /** While paused, steps one tick forward. */
    step(): boolean {
        this.check();
        return (this.page.exports()?.purr_page_step?.() ?? 0) !== 0;
    }

    /** While paused or replaying, shows the world after `tick` ticks. */
    showTick(tick: number): boolean {
        this.check();
        return (this.page.exports()?.purr_page_show?.(tick >>> 0) ?? 0) !== 0;
    }

    /** While paused on an earlier tick, rewinds the match to that tick and continues from there. */
    continueFromHere(): boolean {
        this.check();
        return (this.page.exports()?.purr_page_continue?.() ?? 0) !== 0;
    }

    /** Returns the match recording bytes (`.purrrec` format), or null if nothing is recorded. */
    recording(): Uint8Array | null {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_recording || !exports.purr_page_recording_size || !memory) return null;
        const ptr = exports.purr_page_recording();
        const size = exports.purr_page_recording_size();
        if (!ptr || !size) return null;
        return new Uint8Array(memory.buffer).slice(ptr, ptr + size);
    }

    /** Replays a `.purrrec` recording from its first tick, paused. */
    replay(bytes: Uint8Array): boolean {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_replay || !memory || bytes.byteLength === 0) return false;
        const at = exports.purr_page_buffer(bytes.byteLength);
        if (!at) return false;
        new Uint8Array(this.page.memory()!.buffer, at, bytes.byteLength).set(bytes);
        return exports.purr_page_replay(at, bytes.byteLength) !== 0;
    }

    /** Ends replay mode and returns to the match. */
    endReplay(): void {
        this.check();
        this.page.exports()?.purr_page_replay_end?.();
    }

    /** Full unblended inspect snapshot packet of the currently shown tick, or null if unavailable. */
    inspect(): Uint8Array | null {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_inspect || !exports.purr_page_inspect_size || !memory) return null;
        const ptr = exports.purr_page_inspect();
        const size = exports.purr_page_inspect_size();
        if (!ptr || !size) return null;
        return new Uint8Array(memory.buffer).slice(ptr, ptr + size);
    }

    /** Packs the current match world and data layout into in-memory checkpoint bytes, or null if unavailable. */
    saveCheckpoint(): Uint8Array | null {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_checkpoint_save || !exports.purr_page_checkpoint_size || !memory) return null;
        const ptr = exports.purr_page_checkpoint_save();
        const size = exports.purr_page_checkpoint_size();
        if (!ptr || !size) return null;
        return new Uint8Array(memory.buffer).slice(ptr, ptr + size);
    }

    /**
     * Restores the match from in-memory checkpoint bytes, migrating world state by name (`purr_migrate`) if this
     * build's data layout changed. Returns false if the runtime refused the checkpoint.
     * Call `frame(0)` (or wait for the next `frame()`) to refresh the view packet before reading restored fields.
     */
    loadCheckpoint(bytes: Uint8Array): boolean {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports?.purr_page_checkpoint_load || !memory || bytes.byteLength === 0) return false;
        const at = exports.purr_page_buffer(bytes.byteLength);
        if (!at) return false;
        new Uint8Array(this.page.memory()!.buffer, at, bytes.byteLength).set(bytes);
        this.statusFrame = -1;
        this.lastStatus = null;
        this.read = new WeakMap();
        return exports.purr_page_checkpoint_load(at, bytes.byteLength) !== 0;
    }

    /**
     * Live-reloads this simulation with an updated game build (`nextGame`), saving the current match world as an
     * in-memory checkpoint, booting the updated WASM runtime, and restoring/migrating the world via `purr_migrate`
     * without reloading the page. Returns true if the saved checkpoint was restored into the new build.
     */
    async reload(nextGame: Game, nextPage?: PurrPage): Promise<boolean> {
        this.check();
        checkGame(nextGame);
        const request = ++this.reloadNumber;
        let page: PurrPage;
        let schema: Schema;
        if (nextPage) {
            page = nextPage;
            const exports = page.exports();
            const memory = page.memory();
            if (!exports || !memory) {
                throw new PurrError("PWB0003", "reload: the replacement page runtime is not ready");
            }
            const at = exports.purr_page_schema();
            const size = exports.purr_page_schema_size();
            schema = JSON.parse(new TextDecoder().decode(new Uint8Array(memory.buffer).slice(at, at + size))) as Schema;
            if (schema.typesHash !== nextGame.typesHash) {
                throw new PurrError("PWB0007", `game.js is of a build whose types hash is ${nextGame.typesHash}, and the program it ` +
                    `loaded is of ${schema.typesHash}: the page has a module and a program of two builds. Run \`purr web\` again, ` +
                    "and reload the page with its cache emptied (the program may be an old copy)");
            }
        } else {
            if (typeof window === "undefined" || typeof document === "undefined") {
                throw new PurrError("PWB0001", "Simulation.reload runs in a web page, and this is no page (no `window`)");
            }
            let nextRuntime: PurrPage | null = null;
            const started = await boot(nextGame, this.options, () => (nextRuntime && this.page === nextRuntime ? this : null));
            nextRuntime = started.page;
            page = started.page;
            schema = started.schema;
            if (this.closed || request !== this.reloadNumber) {
                page.dispose?.();
                return false;
            }
        }
        // The old game may have advanced while the replacement was downloading.
        let checkpoint: Uint8Array | null;
        try {
            checkpoint = this.saveCheckpoint();
        } catch (error) {
            if (!nextPage) page.dispose?.();
            throw error;
        }
        if (this._game.name === nextGame.name) this.previousHashes.add(this._game.typesHash);
        if (page !== this.page) this.page.dispose?.();
        this._game = nextGame;
        this.page = page;
        this.packet.view = null;
        this.applySchema(schema);
        if (this.desyncCheckOn) this.setDesyncCheck(true);
        const restored = checkpoint !== null && checkpoint.byteLength > 0 ? this.loadCheckpoint(checkpoint) : false;
        if (this.timeTravelKeepSeconds > 0) this.setTimeTravel(this.timeTravelKeepSeconds);
        this.lastGameHash = null;
        this.statusFrame = -1;
        this.lastStatus = null;
        this.read = new WeakMap();
        this.readFrame = -1;
        this.onLayoutReload(this.schema);
        refreshSimulatedBindings(this, this.schema.types);
        if (this.viewWantEnabled) this.sendWant();
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("purr:reloaded", { detail: { typesHash: nextGame.typesHash, restored } }));
        }
        return restored;
    }

    /**
     * Live-reloads the page's currently running simulation with `nextGame` (preserving and migrating its world state
     * through an in-memory checkpoint). Returns false if no simulation is currently running.
     */
    static async hotReload(nextGame: Game, nextPage?: PurrPage): Promise<boolean> {
        if (!current || current === "loading") return false;
        // A false result makes Vite navigate. Don't let an overlapping save
        // cancel a healthy update and discard the match in that fallback.
        const sim = current;
        const update = () => sim.reload(nextGame, nextPage);
        const pending = sim.pendingHotReload ? sim.pendingHotReload.then(update, update) : update();
        sim.pendingHotReload = pending;
        try {
            return await pending;
        } finally {
            if (sim.pendingHotReload === pending) sim.pendingHotReload = null;
        }
    }

    /** Current time-travel and replay status (`first`, `kept`, `last`, `shown`, `hash`, `paused`, ...). */
    get travel(): TravelInfo {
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
        const text = (from: number, size: number) => {
            const end = bytes.indexOf(0, from);
            return new TextDecoder().decode(bytes.subarray(from, end < 0 || end > from + size ? from + size : end));
        };
        const hex64 = (offset: number) => view.getBigUint64(offset, true).toString(16).padStart(16, "0");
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
            otherBuild: bytes[37]!,
            background: bytes[38] !== 0,
            followed: bytes[39]!,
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

    /**
     * Loads the game's program and starts it: its match is Main's, or the one `options` says. Resolves once it's ready
     * for its first frame, which the page runs with `frame()`.
     */
    static async load<T extends Simulation = Simulation, O extends LoadOptions = LoadOptions>(
        this: SimulationKind<T, O>, game: Game, options?: O): Promise<T> {
        const given = (options ?? {}) as O;
        checkGame(game);
        checkOptions(given, this.optionNames);
        this.checkOwnOptions(given);
        if (typeof window === "undefined" || typeof document === "undefined") {
            throw new PurrError("PWB0001", "Simulation.load runs in a web page, and this is no page (no `window`): " +
                "load the game from the page's own script, not on a server or in a worker");
        }
        if (current) {
            throw new PurrError("PWB0002", "the page has a simulation already, and one page runs one: " +
                "call close() on the first before loading another, or keep the first");
        }
        current = "loading";
        try {
            const simulation = await start(game, given, (page, schema) => this.create(game, page, schema, given));
            current = simulation;
            return simulation;
        } catch (error) {
            current = null;
            throw error;
        }
    }

    /** @internal The options load takes. */
    static readonly optionNames: readonly string[] = [
        "relay", "projectKey", "print", "printErr", "canvas", "desyncCheck", "timeTravel", "checkpoint",
    ];

    /** @internal A binding's options, checked by its class. */
    static checkOwnOptions(_options: LoadOptions): void {}

    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, _options: LoadOptions): Simulation {
        return new Simulation(game, page, schema, _options);
    }

    /**
     * Runs a frame of the game: the page's devices since the last frame go in, the match ticks as many times as the
     * time since then needs, and what it shows is read. Call it once a frame, from the page's own loop
     * (`renderer.setAnimationLoop`), before drawing.
     */
    frame(): void {
        this.check();
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports || !memory) return;
        if (this.hearersOf !== boundClasses.length) this.bindHearers();
        if (this.wantedDirty && this.viewWantEnabled) this.sendWant();
        this.devices.write(this.page.memory()!.buffer, exports.purr_page_input());
        const [width, height] = this.devices.size();
        exports.purr_page_frame_info(0, width, height);
        this.page.frame();
        if (this.failure) throw this.failure;
        this.syncPacket();
    }

    /** @internal Called by purr.js after a background heartbeat frame rewrites the view packet in WASM memory. */
    backgroundFrame(): void {
        if (this.closed || this.failure) return;
        if (this.hearersOf !== boundClasses.length) this.bindHearers();
        if (this.wantedDirty && this.viewWantEnabled) this.sendWant();
        this.syncPacket();
    }

    private syncPacket(): void {
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports || !memory || this.closed) return;
        // The program's memory may have grown in the frame: read it as it is now
        const buffer = memory.buffer;
        const problem = this.packet.parse(buffer, exports.purr_page_view(), exports.purr_page_view_size());
        if (problem) throw this.fail(new PurrError("PWB0007", problem));
        const gameHash = this.packet.header?.gameHash ?? null;
        if (gameHash !== null && this.lastGameHash !== null && gameHash !== this.lastGameHash) {
            this.lastGameHash = gameHash;
            this.reloadLayout(exports);
        } else {
            if (gameHash !== null) this.lastGameHash = gameHash;
            this.takeSent();
        }
        this.hear();
        for (const show of this.staticViews) show();
        for (const listener of this.listeners) listener(this.packet);
    }

    /** Re-parses if a background frame rewrote the packet buffer in WASM memory before the page's next `frame()`. */
    private ensureFreshPacket(): void {
        const cur = this.packet.view;
        if (!cur) return;
        const exports = this.page.exports();
        const memory = this.page.memory();
        if (!exports || !memory) return;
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
    private hear(): void {
        if (this.hearersOf !== boundClasses.length) {
            this.bindHearers();
            this.syncWantAfterBind();
        }
        for (const entity of this.packet.fresh) this.classify(entity);
        if (!this.packet.heard.length || (!this.hearers.size && !this.verifiedHearers.size)) return;
        for (let i = 0; i < this.packet.heard.length; i++) {
            const event = this.packet.heard[i]!;
            const hearers = (event.verified ? this.verifiedHearers : this.hearers).get(event.type);
            if (!hearers) continue;
            const values = this.boundValues.read(this.packet, event.type, event.value);
            for (const hearer of hearers) hearer(event, values);
        }
    }

    /**
     * Which bound class an entity is of, as it first shows: the deepest whose component it has (an entity of Harvester,
     * which extends Unit, has both components, and is a Harvester).
     */
    private classify(entity: PacketEntity): Function | Function[] | undefined {
        let found: Function | Function[] | undefined;
        for (const c of this.classes) {
            if (this.packet.valueOf(c.component, entity) < 0) continue;
            if (!found) {
                found = c.type;
                if (!this.bundled.has(c.type)) break;
            } else if (Array.isArray(found)) found.push(c.type);
            else if (!(found.prototype instanceof c.type)) found = [found, c.type];
        }
        if (found) this.classOfEntity.set(entity, found);
        return found;
    }

    /** The entity's class, found now where it wasn't yet (a reference read before the entity's first frame here). */
    private classOf(entity: PacketEntity, asked?: Function): Function | undefined {
        let known = this.classOfEntity.get(entity);
        if (!known && entity.alive) {
            if (this.hearersOf !== boundClasses.length) {
                this.bindHearers();
                this.syncWantAfterBind();
            }
            known = this.classify(entity);
        }
        if (Array.isArray(known)) {
            if (!asked) return known[0];
            for (const type of known) if (type === asked || type.prototype instanceof asked) return type;
            return undefined;
        }
        return !asked || known === asked || known?.prototype instanceof asked ? known : undefined;
    }

    private bindHearers(): void {
        this.hearersOf = boundClasses.length;
        this.hearers = new Map();
        this.verifiedHearers = new Map();
        this.classes = [];
        this.staticViews.length = 0;
        const ours = (game: Game) => this.isOurGame(game);
        this.bundled.clear();
        for (const { info } of boundEntities) {
            if (!ours(info.game)) continue;
            const slots = info.slots.filter(s => s.simulated);
            if (slots.length > 1) for (const slot of slots) this.bundled.add(slot.simulated!);
        }
        for (const { type, info } of boundClasses) {
            if (!ours(info.game)) continue;
            const component = this.typeOf.get(info.component.name);
            if (component !== undefined) {
                this.classes.push({ type, info, component });
                this.markWanted(component);
            }
        }
        // The classes under others first: an entity is of the deepest class whose component it has
        const depth = (type: Function) => {
            let n = 0;
            for (let at = Object.getPrototypeOf(type); at && at !== Function.prototype; at = Object.getPrototypeOf(at)) n++;
            return n;
        };
        this.classes.sort((a, b) => depth(b.type) - depth(a.type));
        const add = (name: string, verified: boolean, hearer: Hearer) => {
            const number = this.typeOf.get(name);
            if (number === undefined) return; // A program of another build: PWB0007 says so where it matters
            this.markWanted(number);
            const hearers = verified ? this.verifiedHearers : this.hearers;
            const list = hearers.get(number) ?? [];
            list.push(hearer);
            hearers.set(number, list);
        };
        for (const { type, info, component } of this.classes) {
            const methods = type as unknown as Record<string, (...args: unknown[]) => void>;
            // Resolve once per layout. Static handlers need no instance of the declaring class.
            const bindRows = (method: string, names: readonly string[]) => {
                const slots = names.map(name => {
                    const index = this.typeOf.get(name) ?? -1;
                    if (index >= 0) this.markWanted(index);
                    const script = this.classes.find(c => c.component === index);
                    const dim = name === "Box3D.Body" ? "3d" : name === "Box2D.Body" ? "2d" : undefined;
                    if (dim) {
                        const filter = this.typeOf.get(name.replace(".Body", ".CollisionFilter"));
                        if (filter !== undefined) this.markWanted(filter);
                    }
                    return { index, script, name, dim } as const;
                });
                const rows: PacketEntity[] = [];
                const args: unknown[] = [];
                const call = (entity: PacketEntity, values: readonly unknown[]) => {
                    for (const slot of slots) {
                        if (entity.alive ? this.packet.valueOf(slot.index, entity) < 0
                            : !slot.script || !this.classOf(entity, slot.script.type)) return;
                    }
                    args.length = 0;
                    for (const value of values) args.push(value);
                    for (const slot of slots) args.push(slot.script ? this.objectOf(slot.script.type, entity)
                        : slot.dim ? bodyView(this, entity, slot.name, slot.dim) : this.cached(entity, slot.index));
                    methods[method]!.apply(type, args);
                };
                return (values: readonly unknown[], target?: PacketEntity) => {
                    if (target) call(target, values);
                    else for (const row of this.packet.entitiesWith(slots[0]!.index, rows)) call(row, values);
                };
            };
            for (const view of info.staticViews ?? []) {
                const show = bindRows(view.method, view.components);
                const empty: never[] = [];
                this.staticViews.push(() => show(empty));
            }
            for (const heard of info.heard) {
                const bound = boundEvents.get(heard.event);
                const argsFor = (values: Record<string, unknown>): unknown[] => {
                    if (heard.changedParams !== undefined) {
                        if (heard.changedParams === 0) return [];
                        if (heard.changedParams === 1) return [this.pageValue(values.value)];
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
                        if (event.target.every(word => word === 0)) dispatch(args);
                        else {
                            const target = this.packet.heardEntity(...event.target);
                            if (target) dispatch(args, target);
                        }
                    });
                    continue;
                }
                const declared = (type.prototype as Record<string, unknown>)[heard.method];
                add(heard.event, heard.verified, heard.isStatic
                    ? (_event, values) => methods[heard.method]!.apply(type, argsFor(values))
                    : (event, values) => {
                        // For an entity of the class or one under it; one that overrides the method hears it itself
                        const target = this.packet.heardEntity(...event.target);
                        if (!target || (target.alive ? this.packet.valueOf(component, target) < 0 : !this.classOf(target, type))) return;
                        const object = this.objectOf(type, target) as unknown as Record<string, (...args: unknown[]) => void>;
                        if (object[heard.method] !== declared) return;
                        object[heard.method]!.apply(object, argsFor(values));
                    });
            }
            for (const shown of info.shown) {
                const self = this.schema.types[this.typeOf.get(shown.event) ?? -1]?.fields.find(f => f.name === "self");
                add(shown.event, shown.verified, (event, values) => {
                    const captured: Record<string, unknown> = {};
                    for (const [k, v] of Object.entries(values)) if (k !== "self" && k !== "line") captured[k] = this.pageValue(v);
                    if (shown.isStatic) {
                        methods[shown.method]!.call(type, Object.freeze(captured));
                        return;
                    }
                    // Its entity, even where the tick that showed it destroyed it
                    const view = this.packet.view!;
                    const at = event.value + (self?.offset ?? 0);
                    const entity = self && this.packet.heardEntity(view.getUint32(at, true), view.getUint32(at + 4, true),
                        view.getUint32(at + 8, true), view.getUint32(at + 12, true));
                    if (!entity) return;
                    // The declaring class's lambda, on the entity's object (a class under it, where it's one)
                    const object = this.objectOf(type, entity);
                    (type.prototype as Record<string, (...args: unknown[]) => void>)[shown.method]!.call(object,
                        Object.freeze(captured));
                });
            }
        }
    }

    /** @internal SimulatedHost's: one of the match's entities is the object of its simulated class. */
    pageValue(value: unknown): unknown {
        if (Array.isArray(value)) return Object.freeze(value.map(v => this.pageValue(v)));
        if (value instanceof Map) {
            const out = new Map<unknown, unknown>();
            for (const [k, v] of value) out.set(this.pageValue(k), this.pageValue(v));
            return out;
        }
        if (value instanceof Set) {
            const out = new Set<unknown>();
            for (const v of value) out.add(this.pageValue(v));
            return out;
        }
        if (!(value instanceof PacketEntity)) return value;
        const type = this.classOf(value);
        return type ? this.objectOf(type, value) : value;
    }

    /** The session as the last frame left it. */
    get status(): Status {
        this.check();
        this.ensureFreshPacket();
        if (this.lastStatus && this.statusFrame === this.packet.frame) return this.lastStatus;
        const exports = this.page.exports()!;
        const at = exports.purr_page_status();
        const bytes = new Uint8Array(this.page.memory()!.buffer).slice(at, at + 384);
        const view = new DataView(bytes.buffer);
        const text = (from: number, size: number) => {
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
        };
        this.statusFrame = this.packet.frame;
        return this.lastStatus;
    }

    /**
     * The entities that have `component` in the last frame, in the match's order: a new array each call. Of a simulated
     * class (`sim.entities(Runner)`) or defined entity (`sim.entities(Crate)`), its live objects: one an entity, the
     * same one each frame while it lives.
     */
    entities<D extends EntityDefinition>(def: DefinedEntity<D>): EntityInstance<D>[];
    entities<T extends Simulated>(type: abstract new () => T): T[];
    entities<V>(component: Component<V>): Entity[];
    entities(component: ComponentOf<unknown>): Entity[] {
        const def = entityInfo(component, "entities");
        const type = this.typeNumber(component, "entities", "component");
        this.ensureFreshPacket();
        this.wantType(type);
        const entities = this.packet.entitiesWith(type, []);
        if (def) return entities.map(entity => this.definedObjectOf(def, entity));
        if (typeof component !== "function") return entities;
        return entities.map(entity => this.objectOf(component, entity));
    }

    /** @internal A binding's: the live object for a `defineEntity` bundle, the same one while the entity lives. */
    definedObjectOf<D extends EntityDefinition>(info: DefinedEntityInfo, entity: PacketEntity): EntityInstance<D> {
        let map = this.definedObjects.get(info);
        if (!map) this.definedObjects.set(info, map = new WeakMap());
        let object = map.get(entity);
        if (!object) map.set(entity, object = definedEntityObject<D>(info, entity, this));
        return object as EntityInstance<D>;
    }

    /**
     * @internal A binding's: the object that stands for `entity`, the same one while it lives. It's of the entity's own
     * class where that's `type` or a class under it (sim.entities(Unit) gives a Harvester its Harvester object).
     */
    objectOf(asked: Function, entity: PacketEntity): Simulated {
        const type = this.classOf(entity, asked) ?? asked;
        let objects = this.objects.get(type);
        if (!objects) this.objects.set(type, objects = new WeakMap());
        let object = objects.get(entity);
        if (!object) objects.set(entity, object = simulatedObject(type as abstract new () => Simulated, entity, this));
        return object;
    }

    /**
     * `entity`'s `component` as the last frame showed it (blended between ticks, as the models are placed), or
     * undefined when it has none. A new object each call: keep the value, not the object, across frames.
     */
    get<V>(entity: Entity, component: ComponentOf<V>): V | undefined {
        const type = this.typeNumber(component, "get", "component");
        const def = entityInfo(component, "get");
        const label = def ? def.name : (component as Component | Function).name;
        const packetEntity = this.entity(entity, `get(entity, ${label})`);
        this.ensureFreshPacket();
        this.wantType(type);
        const at = this.packet.valueOf(type, packetEntity);
        const reader = typeof component === "function" ? this.boundValues : this.values;
        return at < 0 ? undefined : reader.read(this.packet, type, at) as V;
    }

    /** The match's `singleton` as the last frame showed it, or undefined before the first frame of a match. */
    single<V>(singleton: Singleton<V>): V | undefined {
        const type = this.typeNumber(singleton, "single", "singleton");
        this.ensureFreshPacket();
        this.wantType(type);
        const section = this.packet.sections.get(type);
        return section ? this.values.read(this.packet, type, section.values) as V : undefined;
    }

    /**
     * Sends `command` as this machine's player, with `values` (a value left out gets its declared default), for
     * `target` when its code takes an entity's components: the server's tick runs it on every machine, as a call in
     * the game's own code does. Throws what's wrong with the values or the target; outside a match it's refused.
     */
    send<V>(command: Command<V>, ...[values, target]: SendArguments<V>): void {
        this.sendValues(command, values, target, this.values);
    }

    private sendValues(command: Command, values: unknown, target: Entity | undefined, writer: Values): void {
        const type = this.typeNumber(command, "send", "command");
        const asking = `send(${command.name}, ...)`;
        if (values !== undefined && (values === null || typeof values !== "object")) {
            throw new PurrError("PWB0013", `${asking} takes ${command.name}'s values as an object, like ` +
                `sim.send(${command.name}, { ... }), and was given ${described(values)}`);
        }
        let words: readonly number[] = [0, 0, 0, 0];
        if (command.perEntity) {
            if (target === undefined) {
                throw new PurrError("PWB0013", `${command.name}'s code takes an entity's components, so a send names the ` +
                    `entity it's for: sim.send(${command.name}, { ... }, entity)`);
            }
            const entity = this.entity(target, asking);
            if (entity.local) {
                throw new PurrError("PWB0013", `${asking} was given one of this machine's local entities: a command is for ` +
                    "one of the match's");
            }
            words = entity.words;
        } else if (target !== undefined) {
            throw new PurrError("PWB0013", `${command.name}'s code takes no entity's components, so it's for the match ` +
                `as a whole: leave the entity out, sim.send(${command.name}, { ... })`);
        }
        const bytes = writer.write(type, command.name, (values ?? {}) as Record<string, unknown>, command.texts ?? {});
        const exports = this.page.exports()!;
        const at = exports.purr_page_buffer(bytes.length);
        if (!at) {
            throw new PurrError("PWB0014", `${asking}: its values are ${bytes.length} bytes, too many to send: a command ` +
                "holds 1024; send a URL of a big file instead");
        }
        new Uint8Array(this.page.memory()!.buffer, at, bytes.length).set(bytes);
        if (!exports.purr_page_command(type, words[0]!, words[1]!, words[2]!, words[3]!, at, bytes.length)) {
            throw new PurrError("PWB0014", `the program refused ${asking}: ` +
                (this.status.state !== "connected"
                    ? `this page isn't in a match yet (sim.status.state is "${this.status.state}"); send once it's "connected"`
                    : "its values are too big for a command (1024 bytes, text and lists included), or a text isn't UTF-8"));
        }
    }

    /** Stops the game and lets the page load another. */
    close(): void {
        if (this.closed) return;
        this.closed = true;
        this.page.dispose?.();
        this.devices.close();
        this.listeners.length = 0;
        hostStopped(this);
        if (current === this) current = null;
    }

    /** @internal A binding's: hears each frame's packet, after it's read. */
    listen(listener: FrameListener): () => void {
        this.check();
        this.listeners.push(listener);
        return () => {
            const i = this.listeners.indexOf(listener);
            if (i >= 0) this.listeners.splice(i, 1);
        };
    }

    /** @internal A binding's: one of this simulation's entities, or a refusal that says what was given. */
    entity(entity: Entity, asking: string): PacketEntity {
        const object = entityOfObject(entity);
        if (object) return object as PacketEntity;
        if (!(entity instanceof PacketEntity)) {
            throw new PurrError("PWB0012", `${asking} takes one of the match's entities, as sim.entities or a model's ` +
                `function was given it, and was given ${described(entity)}`);
        }
        return entity;
    }

    /**
     * @internal A binding's: the packet's number for one of the game's types, or a refusal that says what to do.
     * `kind`, where given, is the one it must be.
     */
    typeNumber(type: ComponentOf<unknown> | Singleton | Command | string, asking: string,
               kind?: "component" | "singleton" | "command"): number {
        this.check();
        let resolved: Component | Singleton | Command | string;
        if (typeof type === "function") {
            const info = simulatedInfo(type, asking);
            if (!info || kind === "singleton" || kind === "command") {
                const what = info ? `${info.name}, a simulated class` : described(type);
                throw new PurrError("PWB0006", `${asking} takes one of the game's ${kind ?? "component"}s, and was given ${what}`);
            }
            resolved = info.component;
        } else if (typeof type === "object" && type !== null && entityInfo(type, asking)) {
            const def = entityInfo(type, asking)!;
            if (kind === "singleton" || kind === "command") {
                throw new PurrError("PWB0006", `${asking} takes one of the game's ${kind}s, and was given ${def.name}, a defined entity`);
            }
            resolved = def.component;
        } else {
            resolved = type as Component | Singleton | Command | string;
        }
        if (typeof resolved !== "string") {
            const kinds = kind ? [kind] : ["component", "singleton", "command"];
            if (!resolved || !kinds.includes(resolved.kind) || typeof resolved.name !== "string") {
                const example = kind === "singleton" ? "Tally" : kind === "command" ? "Mark" : "Runner";
                const what = resolved && typeof resolved === "object" && "kind" in resolved && typeof resolved.name === "string"
                    ? `${resolved.name}, a ${resolved.kind}` : described(resolved);
                throw new PurrError("PWB0006", `${asking} takes one of the game's ${kind ?? "component"}s, as the module ` +
                    `purr web wrote exports it (\`import { ${example} } from "./game/game.js"\`), and was given ${what}`);
            }
            if (!this.isOurGame(resolved.game)) {
                throw new PurrError("PWB0008", `${asking} was given ${resolved.name} of the game "${resolved.game?.name}", ` +
                    `and this simulation runs "${this.game.name}": import ${resolved.name} from the same game.js as the game you loaded`);
            }
        }
        const name = typeof resolved === "string" ? resolved : resolved.name;
        const number = this.typeOf.get(name);
        if (number === undefined) {
            throw new PurrError("PWB0006", `${asking}: the running game has no ${name}. Its module and program are of ` +
                "two builds, or the name is wrong: run `purr web` again and reload the page");
        }
        return number;
    }

    /** @internal SimulatedHost's: an entity's component, as the last frame showed it, read once a frame. */
    valuesOf(entity: object, component: Component): Record<string, unknown> | undefined {
        const type = this.typeNumber(component, "a simulated class's field", "component");
        return this.cached(entity as PacketEntity, type);
    }

    /** @internal SimulatedHost's: an entity's component by schema name (e.g. "Box3D.Body"), or undefined if absent. */
    valuesByName(entity: object, componentName: string): Record<string, unknown> | undefined {
        const type = this.typeOf.get(componentName);
        if (type === undefined) return undefined;
        return this.cached(entity as PacketEntity, type);
    }

    /** @internal SimulatedHost's: live Simulated object for an entity. */
    simulatedFor<T extends Simulated>(type: abstract new () => T, entity: object): T {
        return this.objectOf(type, entity as PacketEntity) as T;
    }

    /** @internal SimulatedHost's. */
    singleValues(singleton: Singleton): Record<string, unknown> | undefined {
        const type = this.typeNumber(singleton, "single", "singleton");
        return this.boundSingleton(type);
    }

    /** @internal Resolve the link on demand, preserving the page object's identity. */
    parentOf(entity: object): Entity | null {
        this.check();
        this.ensureFreshPacket();
        const child = entity as PacketEntity;
        const parent = child.alive && child.parent;
        if (!parent) return null;
        for (const { info } of boundEntities) {
            if (!this.isOurGame(info.game)) continue;
            const type = this.typeOf.get(info.component.name);
            if (type === undefined) continue;
            this.wantType(type);
            if (this.packet.valueOf(type, parent) >= 0) return this.definedObjectOf(info, parent);
        }
        return this.pageValue(parent) as Entity;
    }

    /** @internal Packet transforms are relative to the parent. */
    localPlaceOf(entity: object) {
        if (this.transformNumber < 0) return undefined;
        return this.cached(entity as PacketEntity, this.transformNumber) as
            { localPosition: Vec3; localRotation: Quat; localScale: Vec3 } | undefined;
    }

    /** @internal SimulatedHost's: an entity's Transform, or its Box3D.Body / Box2D.Body pose, blended between ticks. */
    placeOf(entity: object): { position: Vec3; rotation: Quat } | undefined {
        const packetEntity = entity as PacketEntity;
        const transform = this.localPlaceOf(packetEntity);
        if (transform) {
            let position = transform.localPosition, rotation = transform.localRotation;
            for (let up = packetEntity.parent; up; up = up.parent) {
                const pose = this.localPlaceOf(up);
                if (!pose) continue;
                position = pose.localPosition.add(pose.localRotation.rotate(pose.localScale.mul(position)));
                rotation = pose.localRotation.mul(rotation);
            }
            return { position, rotation };
        }
        if (this.body3dNumber >= 0) {
            const body = this.cached(packetEntity, this.body3dNumber);
            if (body) return { position: body.position as Vec3, rotation: body.rotation as Quat };
        }
        if (this.body2dNumber >= 0) {
            const body = this.cached(packetEntity, this.body2dNumber);
            if (body) {
                const p = body.position as Vec2;
                const angle = Number(body.angle ?? 0);
                return { position: new Vec3(p.x, p.y, 0), rotation: Quat.axisAngle(Vec3.forward, angle) };
            }
        }
        return undefined;
    }

    /** @internal SimulatedHost's: the entity's Owner's player, 0 for none. */
    ownerOf(entity: object): number {
        if (this.ownerNumber < 0) return 0;
        return Number(this.cached(entity as PacketEntity, this.ownerNumber)?.player ?? 0);
    }

    /** @internal SimulatedHost's. */
    isOwner(entity: object): boolean { return (entity as PacketEntity).isOwner; }

    /** @internal Session's: asks the running program to open, join, leave, kick, ban, unban, close, end or start a match. */
    request(kind: number, member: string, text: string | null = null, number = 0): void {
        this.check();
        const exports = this.page.exports();
        if (!exports?.purr_page_request) {
            throw new PurrError("PWB0003", `${member}: the loaded program has no purr_page_request export; build it again with \`purr web\``);
        }
        let textPtr = 0;
        if (text !== null) {
            const bytes = new TextEncoder().encode(text);
            textPtr = exports.purr_page_buffer(bytes.length + 1);
            if (!textPtr) {
                throw new PurrError("PWB0014", `${member}: text is too long (${bytes.length} bytes)`);
            }
            const mem = new Uint8Array(this.page.memory()!.buffer, textPtr, bytes.length + 1);
            mem.set(bytes);
            mem[bytes.length] = 0;
        }
        this.statusFrame = -1;
        if (!exports.purr_page_request(kind, textPtr, number >>> 0)) {
            throw new PurrError("PWB0014", `the program refused ${member}`);
        }
    }

    /** @internal SimulatedHost's. */
    isAlive(entity: object): boolean { return (entity as PacketEntity).alive; }

    /** @internal SimulatedHost's: a simulated class's command method, called on one of its objects. */
    sendCommand(command: Command, values: Record<string, unknown>, entity: object): void {
        this.sendValues(command, values, entity as PacketEntity, this.boundValues);
    }

    /** @internal A binding's: asks the program to include `type` in the view packet, rewriting this frame if needed. */
    wantType(type: number): void {
        if (type < 0 || type >= this.schema.types.length) return;
        const word = type >>> 5;
        const mask = 1 << (type & 31);
        if ((this.wanted[word]! & mask) !== 0) return;
        this.markWanted(type);
        if (!this.viewWantEnabled) return;
        if (this.packet.view && !this.sentAll && (this.sent[word]! & mask) === 0) {
            this.sendWant();
            this.reread();
        }
    }

    /** @internal Test/benchmark helper: enables or disables `purr_page_view_want` filtering (default: true). */
    setViewWant(enabled: boolean): void {
        this.check();
        if (this.viewWantEnabled === enabled) return;
        this.viewWantEnabled = enabled;
        const exports = this.page.exports();
        if (!enabled) {
            this.wantedDirty = false;
            this.wantedSent = false;
            exports?.purr_page_view_want?.(0, 0, 0);
            if (this.packet.view) this.reread();
            else this.sentAll = true;
            return;
        }
        this.wantedDirty = this.schema.types.length > 0;
        if (this.wantedDirty) this.sendWant();
        if (this.packet.view) this.reread();
    }

    private markWanted(type: number): void {
        if (type < 0 || type >= this.schema.types.length) return;
        const word = type >>> 5;
        const mask = 1 << (type & 31);
        if ((this.wanted[word]! & mask) !== 0) return;
        this.wanted[word]! |= mask;
        const name = this.schema.types[type]?.name;
        if (name) this.wantedNames.add(name);
        this.wantedDirty = true;
    }

    private syncWantAfterBind(): void {
        if (!this.wantedDirty || !this.viewWantEnabled || !this.packet.view || this.sentAll) return;
        let missing = false;
        for (let i = 0; i < this.wanted.length; i++) {
            if ((this.wanted[i]! & ~this.sent[i]!) !== 0) { missing = true; break; }
        }
        if (!missing) return;
        this.sendWant();
        this.reread();
    }

    /** Sends the current wanted bitset to the page program (`purr_page_view_want`). */
    private sendWant(): void {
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
        const view = new DataView(this.page.memory()!.buffer, at, bytes);
        for (let i = 0; i < words * 2; i++) view.setUint32(i * 4, this.wanted[i]!, true);
        for (let i = words * 2; i < words * 4; i++) view.setUint32(i * 4, 0, true);
        exports.purr_page_view_want(at, types, 0);
        this.wantedSent = true;
    }

    /** Rewrites and re-parses the last frame's view packet (`purr_page_view_again`) so a first read sees live values. */
    private reread(): boolean {
        const exports = this.page.exports();
        if (!exports?.purr_page_view_again) return false;
        if (!exports.purr_page_view_again()) return false;
        const buffer = this.page.memory()!.buffer;
        const problem = this.packet.reread(buffer, exports.purr_page_view(), exports.purr_page_view_size());
        if (problem) throw this.fail(new PurrError("PWB0007", problem));
        this.read = new WeakMap();
        this.takeSent();
        return true;
    }

    /** Records what bitset the packet currently in hand was written with. */
    private takeSent(): void {
        if (!this.wantedSent) {
            this.sentAll = true;
            return;
        }
        if (this.sent.length !== this.wanted.length) this.sent = new Uint32Array(this.wanted.length);
        this.sent.set(this.wanted);
        this.sentAll = false;
    }

    /** @internal SimulatedHost's: whether `game` is this simulation's current or pre-HMR game. */
    matchesGame(game: Game): boolean { return this.isOurGame(game); }

    /** @internal SimulatedHost's: singleton values looked up by Purr type name (used across HMR). */
    singleValuesByName(singletonName: string): Record<string, unknown> | undefined {
        this.check();
        const type = this.typeOf.get(singletonName);
        return type === undefined ? undefined : this.boundSingleton(type);
    }

    private boundSingleton(type: number): Record<string, unknown> | undefined {
        this.ensureFreshPacket();
        this.wantType(type);
        const section = this.packet.sections.get(type);
        return section ? this.boundValues.read(this.packet, type, section.values) : undefined;
    }

    private isOurGame(game: Game | undefined): boolean {
        if (!game) return false;
        return game === this._game || game.typesHash === this._game.typesHash
            || (game.name === this._game.name && this.previousHashes.has(game.typesHash));
    }

    /** Installs a schema (at startup, on layout change, or on live hot reload) and remaps wanted types by name. */
    private applySchema(next: Schema): void {
        this.schema = next;
        this.typeOf.clear();
        next.types.forEach((type, i) => {
            if (!this.typeOf.has(type.name)) this.typeOf.set(type.name, i);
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
        if (this.transformNumber >= 0) this.markWanted(this.transformNumber);
        if (this.body3dNumber >= 0) this.markWanted(this.body3dNumber);
        if (this.body2dNumber >= 0) this.markWanted(this.body2dNumber);
        for (const name of this.wantedNames) {
            const index = this.typeOf.get(name);
            if (index !== undefined) this.markWanted(index);
        }
        this.bindHearers();
    }

    /** Resets and remaps the wanted bitset when a hot-reloaded build changes the layout (`gameHash`). */
    private reloadLayout(exports: PageExports): void {
        const at = exports.purr_page_schema();
        const size = exports.purr_page_schema_size();
        if (at && size > 0) {
            const buffer = this.page.memory()!.buffer;
            const next = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer).slice(at, at + size))) as Schema;
            this.applySchema(next);
        } else {
            this.applySchema(this.schema);
        }
        this.read = new WeakMap();
        this.onLayoutReload(this.schema);
        if (this.viewWantEnabled) this.sendWant();
    }

    /** @internal Hook for bindings (`@purrnet/three`) to refresh cached schema offsets on hot reload. */
    protected onLayoutReload(_schema: Schema): void {}

    private cached(entity: PacketEntity, type: number): Record<string, unknown> | undefined {
        this.check();
        this.ensureFreshPacket();
        this.wantType(type);
        if (this.readFrame !== this.packet.frame) {
            this.readFrame = this.packet.frame;
            // A new frame: what was read before is stale (entries of a WeakMap can't be cleared, so it's a new one)
            this.read = new WeakMap();
        }
        let byType = this.read.get(entity);
        if (!byType) this.read.set(entity, byType = new Map());
        if (byType.has(type)) return byType.get(type);
        const at = entity.alive ? this.packet.valueOf(type, entity) : -1;
        const values = at < 0 ? undefined : this.boundValues.read(this.packet, type, at);
        byType.set(type, values);
        return values;
    }

    private check(): void {
        if (this.closed) {
            throw new PurrError("PWB0009", "this simulation was closed: load the game again with Simulation.load");
        }
        if (this.failure) throw this.failure;
    }

    /** @internal The program stopped: every later call says so. */
    fail(error: PurrError): PurrError {
        if (!this.failure) this.failure = error;
        return this.failure;
    }
}

function checkGame(game: Game): void {
    const g = game as Partial<Game> | null | undefined;
    if (!g || typeof g !== "object" || typeof g.runtime !== "string" || !g.program || typeof g.program.url !== "string"
        || typeof g.typesHash !== "string") {
        const component = g && typeof g === "object" && "kind" in g;
        throw new PurrError("PWB0003", `Simulation.load takes the \`game\` export of the module purr web wrote ` +
            `(\`import { game } from "./game/game.js"\`), and was given ${described(game)}` +
            (component ? ", one of the game's components: pass `game` itself" : ""));
    }
}

function checkOptions(options: LoadOptions, known: readonly string[]): void {
    if (!options || typeof options !== "object") {
        throw new PurrError("PWB0010", `Simulation.load's options are an object, like { canvas: renderer.domElement }, and were ${described(options)}`);
    }
    for (const key of Object.keys(options)) {
        if (key === "host" || key === "join") {
            throw new PurrError("PWB0010", `Simulation.load no longer takes \`${key}\`: call \`await Simulation.load(game)\` ` +
                `and then \`Session.${key === "host" ? "open()" : "join(code)"}\``);
        }
        if (!known.includes(key)) {
            throw new PurrError("PWB0010", `Simulation.load has no option "${key}"; it takes ${known.join(", ")}`);
        }
    }
    if (options.canvas !== undefined && (typeof HTMLElement === "undefined" || !(options.canvas instanceof HTMLElement))) {
        throw new PurrError("PWB0010", `Simulation.load's \`canvas\` is the element the game is played on, like ` +
            `renderer.domElement, and was ${described(options.canvas)}`);
    }
    for (const key of ["relay", "projectKey"] as const) {
        if (options[key] !== undefined && typeof options[key] !== "string") {
            throw new PurrError("PWB0010", `Simulation.load's \`${key}\` is a string, and was ${described(options[key])}`);
        }
    }
    if (options.checkpoint !== undefined && !(options.checkpoint instanceof Uint8Array)) {
        throw new PurrError("PWB0010", `Simulation.load's \`checkpoint\` is a Uint8Array (from sim.saveCheckpoint()), and was ${described(options.checkpoint)}`);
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
} as const;

function activeSimulation(member: string): Simulation {
    if (!current || current === "loading") {
        throw new PurrError("PWB0009", `${member} requires a running simulation: call \`await Simulation.load(game)\` first`);
    }
    return current;
}

function checkPlayer(member: string, player: PlayerID): number {
    if (typeof player !== "number" || !Number.isInteger(player) || player < 1) {
        throw new PurrError("PWB0010", `${member} takes a player of the match (PlayerID from 1), and was given ${described(player)}`);
    }
    return player;
}

/**
 * Opening, joining, leaving and managing the page's match session (plain import, one game loaded at a time).
 * Call after `await Simulation.load(game)`.
 */
export const Session: {
    /** Lets others join the match this machine runs: its code appears in `Session.room`. */
    open(): void;
    /** Joins the match in the room with `code` (its host's `Session.room`). */
    join(code: string): void;
    /** Leaves the current match. */
    leave(): void;
    /** Kicks `player` out of the match this machine runs. */
    kick(player: PlayerID, message?: string): void;
    /** Kicks every other player out of the match this machine runs. */
    kickAll(message?: string): void;
    /** Kicks `player` and keeps them out for the rest of this match. */
    ban(player: PlayerID, message?: string): void;
    /** Lifts `Session.ban` for `player`. */
    unban(player: PlayerID): void;
    /** Stops new players from joining the match this machine runs; current players stay. */
    close(): void;
    /** Ends the match this machine runs, for everyone. */
    end(): void;
    /** Starts a fresh match on this machine in `Main`. */
    start(): void;
    /** The room code others join this match by, or "" when not in an open room. */
    readonly room: string;
} = Object.freeze({
    open(): void {
        activeSimulation("Session.open()").request(SESSION_REQUEST.OPEN, "Session.open()");
    },
    join(code: string): void {
        const sim = activeSimulation("Session.join(...)");
        if (typeof code !== "string" || !/^[0-9a-z]+(\/[0-9]+)?$/i.test(code.trim())) {
            throw new PurrError("PWB0010", `Session.join takes a room code, letters and digits as the host's ` +
                `Session.room says it (like "K7QF2M"), and was given ${described(code)}`);
        }
        sim.request(SESSION_REQUEST.JOIN, "Session.join(...)", code.trim());
    },
    leave(): void {
        activeSimulation("Session.leave()").request(SESSION_REQUEST.LEAVE, "Session.leave()");
    },
    kick(player: PlayerID, message = ""): void {
        const sim = activeSimulation("Session.kick(...)");
        sim.request(SESSION_REQUEST.KICK, "Session.kick(...)", message, checkPlayer("Session.kick(...)", player));
    },
    kickAll(message = ""): void {
        activeSimulation("Session.kickAll()").request(SESSION_REQUEST.KICK_ALL, "Session.kickAll()", message);
    },
    ban(player: PlayerID, message = ""): void {
        const sim = activeSimulation("Session.ban(...)");
        sim.request(SESSION_REQUEST.BAN, "Session.ban(...)", message, checkPlayer("Session.ban(...)", player));
    },
    unban(player: PlayerID): void {
        const sim = activeSimulation("Session.unban(...)");
        sim.request(SESSION_REQUEST.UNBAN, "Session.unban(...)", null, checkPlayer("Session.unban(...)", player));
    },
    close(): void {
        activeSimulation("Session.close()").request(SESSION_REQUEST.CLOSE, "Session.close()");
    },
    end(): void {
        activeSimulation("Session.end()").request(SESSION_REQUEST.END, "Session.end()");
    },
    start(): void {
        activeSimulation("Session.start()").request(SESSION_REQUEST.START, "Session.start()");
    },
    get room(): string {
        if (!current || current === "loading") return "";
        return current.status.room;
    },
});

declare global {
    // purr.js's configuration and the files it downloads, which it reads as it starts (platform/web/purr.js)
    var Purr: Record<string, unknown> | undefined;
    var PURR_FILES: unknown;
}

// Scripts read two page globals. Keep overlapping rebuilds from booting each other's program.
let installing = Promise.resolve();

/** Downloads purr.js and boots the WASM program: resolves when it's ready for its first frame. */
async function boot(game: Game, options: LoadOptions,
                    attach?: () => Simulation | null): Promise<{ page: PurrPage; schema: Schema }> {
    const words: string[] = [];
    let refuse: (error: PurrError) => void = () => {};
    const failed = new Promise<never>((_, no) => { refuse = no; });
    failed.catch(() => {});
    let over = false; // Its first failure is the one said: purr.js hears one from each thread that stops
    const stopped = (error: PurrError, failing = true) => {
        if (over) return;
        over = true;
        const target = attach?.() ?? null;
        if (target) target.fail(error);
        else refuse(error);
        if (failing) reportFailure(error);
    };
    // Its last lines are kept, for the failure's message (failure.ts)
    const output = new Output();
    const print = options.print ?? ((line: string) => console.log(line));
    const printErr = options.printErr ?? ((line: string) => console.error(line));
    const config: Record<string, unknown> = {
        wait: true, // It starts when this says (Purr.start), its frames the page's (pageFrames)
        pageFrames: true,
        arguments: words,
        onBackgroundFrame: () => {
            const target = attach?.() ?? null;
            if (target) target.backgroundFrame();
        },
        print: (line: string) => { output.heard(line); print(line); },
        printErr: (line: string) => { output.heard(line); printErr(line); },
        onAbort: (error: unknown) => {
            const program = page.program?.() ?? null;
            const { message, ...known } = failure(error, output.all(), program);
            stopped(new PurrError("PWB0005", message, { cause: error, ...known }));
        },
        onExit: (code: number) => {
            const { message, ...known } = failure(null, output.all(), null, code);
            stopped(new PurrError("PWB0005", message, known), code !== 0); // A game that quit didn't fail
        },
    };
    if (options.relay) config.relay = options.relay;
    if (options.projectKey) config.projectKey = options.projectKey;
    const page = config as unknown as PurrPage;
    const installed = installing.then(() => {
        globalThis.Purr = config;
        globalThis.PURR_FILES = { program: game.program, ...(game.pack ? { pack: game.pack } : {}) };
        return script(game.runtime);
    });
    installing = installed.catch(() => {});
    try {
        await Promise.race([installed, failed]);
        return await ready(game, page, failed);
    } catch (error) {
        page.dispose?.();
        throw error;
    }
}

async function ready(game: Game, page: PurrPage, failed: Promise<never>): Promise<{ page: PurrPage; schema: Schema }> {
    page.start().catch(() => {}); // Its first frame is the page's to run; a failure comes through onAbort
    // The program is ready once purr.js has downloaded and started it: its main makes the game, then waits for frames
    for (;;) {
        const exports = page.exports();
        if (exports && exports.purr_page_ready && exports.purr_page_ready()) break;
        if (exports && !exports.purr_page_ready) {
            throw new PurrError("PWB0003", "the program the game module names isn't a page's (it has no purr_page_ready): " +
                "build the game with `purr web`, not `purr build --web` or `purr unity --web`");
        }
        await Promise.race([new Promise(next => setTimeout(next, 4)), failed]);
    }
    const exports = page.exports()!;
    const memory = page.memory()!;
    const at = exports.purr_page_schema();
    const size = exports.purr_page_schema_size();
    // Copied out: the browser's decoder won't read memory the program shares with its threads
    const schema = JSON.parse(new TextDecoder().decode(new Uint8Array(memory.buffer).slice(at, at + size))) as Schema;
    if (schema.typesHash !== game.typesHash) {
        throw new PurrError("PWB0007", `game.js is of a build whose types hash is ${game.typesHash}, and the program it ` +
            `loaded is of ${schema.typesHash}: the page has a module and a program of two builds. Run \`purr web\` again, ` +
            "and reload the page with its cache emptied (the program may be an old copy)");
    }
    return { page, schema };
}

/** Downloads purr.js and starts the program: resolves when it's ready for its first frame. */
async function start<T extends Simulation>(game: Game, options: LoadOptions,
                                           create: (page: PurrPage, schema: Schema) => T): Promise<T> {
    let simulation: T | null = null;
    const { page, schema } = await boot(game, options, () => simulation);
    try {
        simulation = create(page, schema);
    } catch (error) {
        page.dispose?.();
        throw error;
    }
    return simulation;
}

/** Runs purr.js in the page, as a script of its own (it reads its configuration from the page's globals). */
function script(url: string): Promise<void> {
    return new Promise((done, refuse) => {
        const element = document.createElement("script");
        element.src = url;
        element.async = true;
        element.onload = () => { element.remove(); done(); };
        element.onerror = () => {
            element.remove();
            refuse(new PurrError("PWB0004", `couldn't download ${url}, which runs the game: ` +
                "serve the folder purr web built into with the page (a page opened from disk can't download it), " +
                "and run `purr web` again if the file isn't there"));
        };
        document.head.appendChild(element);
    });
}
