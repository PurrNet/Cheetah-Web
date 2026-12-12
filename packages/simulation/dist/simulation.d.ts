import { type DefinedEntity, type DefinedEntityInfo, type EntityDefinition, type EntityInstance, type PlayerID, type Simulated, type SimulatedHost } from "./authoring.js";
import { PurrError } from "./errors.js";
import { type RunningProgram } from "./failure.js";
import { Quat, Vec3 } from "./math.js";
import { FramePacket, PacketEntity } from "./packet.js";
import type { Command, Component, Entity, Game, Singleton } from "./types.js";
import { type SchemaEnum, type SchemaType } from "./values.js";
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
    purr_page_command(type: number, birthLow: number, birthHigh: number, lineageLow: number, lineageHigh: number, value: number, size: number): number;
}
/** @internal The schema the program says its types by (purr_schema_json). */
export interface Schema {
    readonly typesHash: string;
    readonly types: readonly SchemaType[];
    readonly enums: readonly SchemaEnum[];
}
/** The arguments `send` takes after the command: its values, which may be left out when all have defaults, then the
 * entity it's for, when its code takes an entity's components. */
type SendArguments<V> = {} extends V ? [values?: V, target?: Entity] : [values: V, target?: Entity];
/** What `entities`, `get` and a binding's `models` take: one of the module's components, a simulated class, or a defined entity. */
export type ComponentOf<V> = Component<V> | (abstract new () => Simulated & V) | DefinedEntity;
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
export declare class Simulation implements SimulatedHost {
    /** The game this runs. */
    private _game;
    get game(): Game;
    /** Each simulated class's objects, one an entity, made as the page first asks for it. */
    private readonly objects;
    /** Each defined entity bundle's live objects, one per entity, made as the page first asks for it. */
    private readonly definedObjects;
    /** The values the page read of an entity this frame, by component: read once a frame. */
    private read;
    private readFrame;
    private transformNumber;
    private body3dNumber;
    private body2dNumber;
    private ownerNumber;
    private page;
    private readonly options;
    private readonly previousHashes;
    private desyncCheckOn;
    private timeTravelKeepSeconds;
    private readonly devices;
    private readonly packet;
    private readonly typeOf;
    private schema;
    /** Deepest class first. Keep sibling types too for events heard on the frame an entity disappears. */
    private readonly classOfEntity;
    private readonly bundled;
    /** The page's methods that hear each event, by its type; made again when more classes are bound. */
    private hearers;
    /** Those that hear it once the server confirmed its tick (@verified). */
    private verifiedHearers;
    private hearersOf;
    private readonly staticViews;
    /** The bound classes of this game, with their component's type. */
    private classes;
    private values;
    /** Simulated TypeScript sees numeric enums. Raw game.js descriptors expose their string unions. */
    private boundValues;
    private readonly listeners;
    /** Schema types wanted in the view packet: little-endian 64-bit word bitset stored as u32 pairs. */
    private wanted;
    /** The bitset the packet currently in hand was written with. */
    private sent;
    /** Names of wanted types, kept so a layout change remaps them by name. */
    private readonly wantedNames;
    private wantedDirty;
    private wantedSent;
    private sentAll;
    private viewWantEnabled;
    private lastGameHash;
    private closed;
    private reloadNumber;
    private pendingHotReload;
    private failure;
    private lastStatus;
    private statusFrame;
    /** @internal Made by load(), through create(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: LoadOptions);
    /** Turns single-machine tick re-execution desync checks on or off (reports differing fields as problems). */
    setDesyncCheck(on: boolean): void;
    /** Keeps the last `keepSeconds` of tick worlds for time travel and recording (0 turns it off). */
    setTimeTravel(keepSeconds: number): void;
    /** Pauses the match (or active recording) to inspect or scrub ticks. */
    pause(): boolean;
    /** Resumes the match from its latest tick (or resumes recording playback). */
    resume(): boolean;
    /** While paused, steps one tick forward. */
    step(): boolean;
    /** While paused or replaying, shows the world after `tick` ticks. */
    showTick(tick: number): boolean;
    /** While paused on an earlier tick, rewinds the match to that tick and continues from there. */
    continueFromHere(): boolean;
    /** Returns the match recording bytes (`.purrrec` format), or null if nothing is recorded. */
    recording(): Uint8Array | null;
    /** Replays a `.purrrec` recording from its first tick, paused. */
    replay(bytes: Uint8Array): boolean;
    /** Ends replay mode and returns to the match. */
    endReplay(): void;
    /** Full unblended inspect snapshot packet of the currently shown tick, or null if unavailable. */
    inspect(): Uint8Array | null;
    /** Packs the current match world and data layout into in-memory checkpoint bytes, or null if unavailable. */
    saveCheckpoint(): Uint8Array | null;
    /**
     * Restores the match from in-memory checkpoint bytes, migrating world state by name (`purr_migrate`) if this
     * build's data layout changed. Returns false if the runtime refused the checkpoint.
     * Call `frame(0)` (or wait for the next `frame()`) to refresh the view packet before reading restored fields.
     */
    loadCheckpoint(bytes: Uint8Array): boolean;
    /**
     * Live-reloads this simulation with an updated game build (`nextGame`), saving the current match world as an
     * in-memory checkpoint, booting the updated WASM runtime, and restoring/migrating the world via `purr_migrate`
     * without reloading the page. Returns true if the saved checkpoint was restored into the new build.
     */
    reload(nextGame: Game, nextPage?: PurrPage): Promise<boolean>;
    /**
     * Live-reloads the page's currently running simulation with `nextGame` (preserving and migrating its world state
     * through an in-memory checkpoint). Returns false if no simulation is currently running.
     */
    static hotReload(nextGame: Game, nextPage?: PurrPage): Promise<boolean>;
    /** Current time-travel and replay status (`first`, `kept`, `last`, `shown`, `hash`, `paused`, ...). */
    get travel(): TravelInfo;
    /**
     * Loads the game's program and starts it: its match is Main's, or the one `options` says. Resolves once it's ready
     * for its first frame, which the page runs with `frame()`.
     */
    static load<T extends Simulation = Simulation, O extends LoadOptions = LoadOptions>(this: SimulationKind<T, O>, game: Game, options?: O): Promise<T>;
    /** @internal The options load takes. */
    static readonly optionNames: readonly string[];
    /** @internal A binding's options, checked by its class. */
    static checkOwnOptions(_options: LoadOptions): void;
    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, _options: LoadOptions): Simulation;
    /**
     * Runs a frame of the game: the page's devices since the last frame go in, the match ticks as many times as the
     * time since then needs, and what it shows is read. Call it once a frame, from the page's own loop
     * (`renderer.setAnimationLoop`), before drawing.
     */
    frame(): void;
    /** @internal Called by purr.js after a background heartbeat frame rewrites the view packet in WASM memory. */
    backgroundFrame(): void;
    private syncPacket;
    /** Re-parses if a background frame rewrote the packet buffer in WASM memory before the page's next `frame()`. */
    private ensureFreshPacket;
    /** The frame's heard events, to the page's methods that hear them: before the views, as Purr's local handlers. */
    private hear;
    /**
     * Which bound class an entity is of, as it first shows: the deepest whose component it has (an entity of Harvester,
     * which extends Unit, has both components, and is a Harvester).
     */
    private classify;
    /** The entity's class, found now where it wasn't yet (a reference read before the entity's first frame here). */
    private classOf;
    private bindHearers;
    /** @internal SimulatedHost's: one of the match's entities is the object of its simulated class. */
    pageValue(value: unknown): unknown;
    /** The session as the last frame left it. */
    get status(): Status;
    /**
     * The entities that have `component` in the last frame, in the match's order: a new array each call. Of a simulated
     * class (`sim.entities(Runner)`) or defined entity (`sim.entities(Crate)`), its live objects: one an entity, the
     * same one each frame while it lives.
     */
    entities<D extends EntityDefinition>(def: DefinedEntity<D>): EntityInstance<D>[];
    entities<T extends Simulated>(type: abstract new () => T): T[];
    entities<V>(component: Component<V>): Entity[];
    /** @internal A binding's: the live object for a `defineEntity` bundle, the same one while the entity lives. */
    definedObjectOf<D extends EntityDefinition>(info: DefinedEntityInfo, entity: PacketEntity): EntityInstance<D>;
    /**
     * @internal A binding's: the object that stands for `entity`, the same one while it lives. It's of the entity's own
     * class where that's `type` or a class under it (sim.entities(Unit) gives a Harvester its Harvester object).
     */
    objectOf(asked: Function, entity: PacketEntity): Simulated;
    /**
     * `entity`'s `component` as the last frame showed it (blended between ticks, as the models are placed), or
     * undefined when it has none. A new object each call: keep the value, not the object, across frames.
     */
    get<V>(entity: Entity, component: ComponentOf<V>): V | undefined;
    /** The match's `singleton` as the last frame showed it, or undefined before the first frame of a match. */
    single<V>(singleton: Singleton<V>): V | undefined;
    /**
     * Sends `command` as this machine's player, with `values` (a value left out gets its declared default), for
     * `target` when its code takes an entity's components: the server's tick runs it on every machine, as a call in
     * the game's own code does. Throws what's wrong with the values or the target; outside a match it's refused.
     */
    send<V>(command: Command<V>, ...[values, target]: SendArguments<V>): void;
    private sendValues;
    /** Stops the game and lets the page load another. */
    close(): void;
    /** @internal A binding's: hears each frame's packet, after it's read. */
    listen(listener: FrameListener): () => void;
    /** @internal A binding's: one of this simulation's entities, or a refusal that says what was given. */
    entity(entity: Entity, asking: string): PacketEntity;
    /**
     * @internal A binding's: the packet's number for one of the game's types, or a refusal that says what to do.
     * `kind`, where given, is the one it must be.
     */
    typeNumber(type: ComponentOf<unknown> | Singleton | Command | string, asking: string, kind?: "component" | "singleton" | "command"): number;
    /** @internal SimulatedHost's: an entity's component, as the last frame showed it, read once a frame. */
    valuesOf(entity: object, component: Component): Record<string, unknown> | undefined;
    /** @internal SimulatedHost's: an entity's component by schema name (e.g. "Box3D.Body"), or undefined if absent. */
    valuesByName(entity: object, componentName: string): Record<string, unknown> | undefined;
    /** @internal SimulatedHost's: live Simulated object for an entity. */
    simulatedFor<T extends Simulated>(type: abstract new () => T, entity: object): T;
    /** @internal SimulatedHost's. */
    singleValues(singleton: Singleton): Record<string, unknown> | undefined;
    /** @internal Resolve the link on demand, preserving the page object's identity. */
    parentOf(entity: object): Entity | null;
    /** @internal Packet transforms are relative to the parent. */
    localPlaceOf(entity: object): {
        localPosition: Vec3;
        localRotation: Quat;
        localScale: Vec3;
    } | undefined;
    /** @internal SimulatedHost's: an entity's Transform, or its Box3D.Body / Box2D.Body pose, blended between ticks. */
    placeOf(entity: object): {
        position: Vec3;
        rotation: Quat;
    } | undefined;
    /** @internal SimulatedHost's: the entity's Owner's player, 0 for none. */
    ownerOf(entity: object): number;
    /** @internal SimulatedHost's. */
    isOwner(entity: object): boolean;
    /** @internal Session's: asks the running program to open, join, leave, kick, ban, unban, close, end or start a match. */
    request(kind: number, member: string, text?: string | null, number?: number): void;
    /** @internal SimulatedHost's. */
    isAlive(entity: object): boolean;
    /** @internal SimulatedHost's: a simulated class's command method, called on one of its objects. */
    sendCommand(command: Command, values: Record<string, unknown>, entity: object): void;
    /** @internal A binding's: asks the program to include `type` in the view packet, rewriting this frame if needed. */
    wantType(type: number): void;
    /** @internal Test/benchmark helper: enables or disables `purr_page_view_want` filtering (default: true). */
    setViewWant(enabled: boolean): void;
    private markWanted;
    private syncWantAfterBind;
    /** Sends the current wanted bitset to the page program (`purr_page_view_want`). */
    private sendWant;
    /** Rewrites and re-parses the last frame's view packet (`purr_page_view_again`) so a first read sees live values. */
    private reread;
    /** Records what bitset the packet currently in hand was written with. */
    private takeSent;
    /** @internal SimulatedHost's: whether `game` is this simulation's current or pre-HMR game. */
    matchesGame(game: Game): boolean;
    /** @internal SimulatedHost's: singleton values looked up by Purr type name (used across HMR). */
    singleValuesByName(singletonName: string): Record<string, unknown> | undefined;
    private boundSingleton;
    private isOurGame;
    /** Installs a schema (at startup, on layout change, or on live hot reload) and remaps wanted types by name. */
    private applySchema;
    /** Resets and remaps the wanted bitset when a hot-reloaded build changes the layout (`gameHash`). */
    private reloadLayout;
    /** @internal Hook for bindings (`@purrnet/three`) to refresh cached schema offsets on hot reload. */
    protected onLayoutReload(_schema: Schema): void;
    private cached;
    private check;
    /** @internal The program stopped: every later call says so. */
    fail(error: PurrError): PurrError;
}
/**
 * Opening, joining, leaving and managing the page's match session (plain import, one game loaded at a time).
 * Call after `await Simulation.load(game)`.
 */
export declare const Session: {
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
};
declare global {
    var Purr: Record<string, unknown> | undefined;
    var PURR_FILES: unknown;
}
export {};
//# sourceMappingURL=simulation.d.ts.map