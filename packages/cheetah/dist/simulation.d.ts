import { Input, type DefinedEntity, type DefinedEntityInfo, type EntityDefinition, type EntityInstance, type MatchEvent, type PlayerID, SharedComponent, type Simulated, type SimulatedHost, type WorkerHost } from "./authoring.js";
import { PurrError } from "./errors.js";
import { DISCONNECT_REASONS } from "./embed.g.js";
import { Quat, Vec3 } from "./math.js";
import { KEYS } from "./input.js";
import { FramePacket, PacketEntity } from "./packet.js";
import { type MatchPacket, type PacketClass } from "./packets.js";
import { type PageHost } from "./page.js";
import { ComponentRows } from "./rows.js";
import type { Command, Component, Entity, Game, GameEvent, Singleton } from "./types.js";
import { type FieldAt, type SchemaEnum, type SchemaShape, type SchemaType } from "./values.js";
/** Time travel options for `Simulation.load`. */
export interface TimeTravelOptions {
    /** Seconds of recent ticks to keep for scrubbing and recording. 0 turns it off. */
    readonly keepSeconds?: number;
}
/** State of time travel and replay (`sim.travel`). */
export interface TravelInfo {
    /** `"off"`, `"none"`, `"live"`, `"paused"` or `"replay"`. */
    readonly state: "off" | "none" | "live" | "paused" | "replay";
    /** First tick that can be shown. */
    readonly first: number;
    /** Oldest tick still kept in full. */
    readonly kept: number;
    /** Latest simulated tick. */
    readonly last: number;
    /** The tick on screen. */
    readonly shown: number;
    /** Ticks a second. */
    readonly tickRate: number;
    /** Whether the match is paused, with a kept tick on screen. */
    readonly paused: boolean;
    /** Whether a recording is on screen, not a match. */
    readonly replaying: boolean;
    /** Whether the recording goes on by itself. */
    readonly playing: boolean;
    /** Replayed ticks checked against the recording. */
    readonly checked: number;
    /** The first replayed tick this build gives another result for than the recording has, 0 for none. */
    readonly differs: number;
    /** The first tick of the recording this build couldn't replay, 0 for none. */
    readonly unreadable: number;
    /**
     * Which build made the recording. 0: this one. 1: another, with the same fields. 2: another, with other fields, so
     * its hashes no longer apply.
     */
    readonly otherBuild: number;
    /** Whether the match goes on behind what's shown, since others play in it. */
    readonly background: boolean;
    /**
     * 0 for a match this machine runs alone. Else it's followed: 1 for another machine's or a Consensus room's, 2 for a
     * sharded one, 3 for another machine's that can still be recorded here.
     */
    readonly followed: number;
    /** Hash of the world at `shown`, in hex. Set when paused, replaying or after a check. */
    readonly hash: string;
    /** The hash the recording has for the tick at `differs`, in hex. */
    readonly expected: string;
    /** The hash this build got there, in hex. */
    readonly got: string;
    /** Why the match can't be paused now, or "". */
    readonly why: string;
    /** Why the last recording wasn't replayed, or "". */
    readonly refused: string;
    /** For a recording of another build: how many fields changed type, and start at their defaults. */
    readonly fieldsReset: number;
    /** For a recording of another build: how many entities this one has no place for. */
    readonly entitiesDropped: number;
    /** For a recording of another build: how many waiting tasks were dropped, as their code changed. */
    readonly tasksDropped: number;
}
/** Who runs a match: see `LoadOptions.hosting`. */
export type HostingMode = "single-player" | "consensus" | "player-hosted" | "dedicated-server";
/**
 * How this page joins a Consensus match that's under way. "checked": it plays every tick since the start itself, so a
 * cheater can't give it a false state, and takes a player's copy only if that would take longer than `lateJoinLimit`.
 * "always-checked": it never takes a copy, however long the join takes. "never-checked": it takes one right away, for the
 * fastest joins.
 */
export type LateJoiners = "checked" | "always-checked" | "never-checked";
/** A key that can open the dev console (`Simulation.load({ consoleKey })`), as `KeyboardEvent.code` names it. */
export type ConsoleKey = (typeof KEYS)[number];
/** Options for `Simulation.load`. Use `Session` to start, open, join or leave a match. */
export interface LoadOptions {
    /**
     * Starts a match as the game loads, with this page's player alone in it until `Session.open()` lets others in. A page
     * opened with a room's link (`?join=`) joins that room instead. Default: false. The game then loads in no match, until
     * the page calls `Session.start()`, `Session.open()` or `Session.join(code)`.
     */
    readonly start?: boolean;
    /** Address of another relay to use instead of PurrLay. */
    readonly relay?: string;
    /** The PurrNet project's public key, for rooms on PurrLay. A released page needs one: without it, rooms work only on the dev server and on a temporary purrgames.dev link. */
    readonly projectKey?: string;
    /**
     * Who runs the match. "single-player": this page alone, with no network. "consensus": no player hosts, so the match
     * goes on when any of them leaves. A released page needs a `projectKey` for it. "player-hosted": the player who opens
     * the match runs it for everyone. "dedicated-server": a server you deploy, which players join. Default: "consensus".
     */
    readonly hosting?: HostingMode;
    /** Where a Consensus room opens, like "france". Default: the region that answers first. */
    readonly region?: string;
    /**
     * How this page joins a Consensus match that's under way, over the game's own setting (`purr({ lateJoiners })` in the
     * Vite config). `sim.lateJoiners` changes it for the next join. Default: the game's setting.
     */
    readonly lateJoiners?: LateJoiners;
    /**
     * With `lateJoiners: "checked"`, how many seconds this page may take to play the match from its start before it takes a
     * player's copy instead: 1 to 3600. Default: 20.
     */
    readonly lateJoinLimit?: number;
    /** Where the game's `Debug.Log` goes. Default: `console.log`. */
    readonly print?: (line: string) => void;
    /** Where the game's errors go. Default: `console.error`. */
    readonly printErr?: (line: string) => void;
    /**
     * The element the game is played on, like `renderer.domElement`. The mouse, touches and screen size are measured on it.
     * Default: the whole window.
     */
    readonly canvas?: HTMLElement;
    /**
     * The camera the page draws the game with, like the `THREE.PerspectiveCamera` it gives `renderer.render(scene,
     * camera)`: every input carries it, for `PlayerCamera.of` and for a replay seen through the player's eyes, and
     * `devices.camera` asks it in an input's `sample`. A page with its own renderer names it here or with
     * `sim.camera(camera)`; `@purrnet/three` hears the camera its scene is drawn with and needs neither. Anything with
     * Three.js's `matrixWorld` and `projectionMatrixInverse` will do.
     */
    readonly camera?: {
        readonly matrixWorld: {
            readonly elements: ArrayLike<number>;
        };
        readonly projectionMatrixInverse: {
            readonly elements: ArrayLike<number>;
        };
    };
    /**
     * How softly objects move to their right place after a wrong prediction. 1 adapts to the player's ping, 2 takes twice
     * as long, 0 jumps at once. Changes only what this page shows. Default: 1.
     */
    readonly correctionSmoothing?: number;
    /** Runs every tick twice and reports fields that differ, to find nondeterministic code. */
    readonly desyncCheck?: boolean;
    /**
     * The key that opens the dev console, as `KeyboardEvent.code` names it, like "F10". null for no key. A release build
     * has no console. Default: "Backquote".
     */
    readonly consoleKey?: ConsoleKey | null;
    /** Keeps recent ticks and records the match for time travel (`sim.pause()`, `sim.showTick(...)`, `sim.recording()`). */
    readonly timeTravel?: TimeTravelOptions;
    /** Checkpoint from `sim.saveCheckpoint()` to restore at startup. */
    readonly checkpoint?: Uint8Array;
}
/** Payload of the `purr:reload` custom event dispatched during Vite live hot reload. */
export interface HotReloadDetail {
    /** The address of the game module that was built again. */
    readonly module?: string;
    /** The new build of the game. */
    readonly game?: Game;
    /** Identifies the new build. */
    readonly typesHash?: string;
    /** Counts the builds since the dev server started. */
    readonly revision?: number;
}
/** The session as of the last frame. */
export interface Status {
    /** In no match, waiting for one, or playing. */
    readonly state: "offline" | "connecting" | "connected";
    /** This machine's player, from 1, or 0 for none. */
    readonly player: number;
    /** Code for others to join with `Session.join`, or "". */
    readonly room: string;
    /**
     * Where the match's Consensus room is, like "france", for everyone in it. "" in any other match, and in none. After a
     * join it can take a moment to be known.
     */
    readonly region: string;
    /** True if this machine runs the match's server. */
    readonly server: boolean;
    /** Round trip to the server in milliseconds. */
    readonly ping: number;
    /**
     * How far this page is on its way into the match, from 0 to 1, for a loading bar: 1 once it's in, and 0 outside a
     * match. It never goes back during a join.
     */
    readonly joinProgress: number;
    /** Why the match ended or opening the room was refused, or "". */
    readonly message: string;
    /** Why the match ended or opening the room was refused. Defaults to "left". */
    readonly reason: DisconnectReason;
}
/**
 * Why this machine is no longer in a match. "timed-out": the host stopped answering. "wrong-build": the host runs
 * another build of the game. "server-left": the host left. "failed": the match couldn't start or be found.
 * "denied": the game's MatchAuthenticator refused the player.
 */
export type DisconnectReason = typeof DISCONNECT_REASONS[number];
/** What `Session.onDisconnected` gets. `message` is "" if there is nothing to add. */
export interface Disconnected {
    /** Why, for code to test. */
    readonly reason: DisconnectReason;
    /** Why, in words to show the player, or "". */
    readonly message: string;
}
/** How a call of `Session.join` or `Session.open` went. */
export interface SessionResult {
    /** Whether this machine is in the match, or others can join the one it opened. */
    readonly ok: boolean;
    /** Why it failed. "left" if another `Session` call took its place. */
    readonly reason: DisconnectReason;
    /** Why it failed, in words to show the player. "" if there is nothing to add. */
    readonly message: string;
    /** The code others join the match with. "" for a match without one. */
    readonly room: string;
}
/** @internal purr.js, as the page reaches it (platform/web/purr.js). */
export interface PurrPage {
    /** Invite passed to main, until the first explicit session request. */
    initialJoin?: string;
    start(): Promise<void>;
    dispose?(): void;
    /** The running program, whatever build it is: a new build takes a page of its own. */
    readonly host: PageHost;
    exports(): Record<string, unknown> | null;
    /** The room the program is in, "" for none. */
    readonly room?: string;
    /** Gives this page's program the room `last`'s is in, with everyone connected: `last` is disposed of next. */
    takeRoom?(last: PurrPage): boolean;
    leaveRoom?(): void;
}
/** @internal A dev server that registers a build with a project, for its Consensus rooms: "" or why it couldn't be. */
export type Registers = (projectKey: string, build: string, players: number) => Promise<string>;
/** @internal A build ready to take the running one's place (Simulation.prepare). */
export interface PreparedGame {
    readonly game: Game;
    readonly page: PurrPage;
}
/** @internal The schema the program says its types by (purr_schema_json). */
export interface Schema {
    readonly typesHash: string;
    readonly types: readonly SchemaType[];
    /** What each field's value is, and what that holds: `SchemaField.shape`'s. */
    readonly shapes: readonly SchemaShape[];
    readonly enums: readonly SchemaEnum[];
    /** The workers the page starts, each one's place its number: its inputs' type and its result's, -1 for none. */
    readonly workers?: readonly {
        readonly name: string;
        readonly inputs: number;
        readonly result: number;
        readonly shape?: string;
    }[];
    /** The type of a player's input, -1 for a game with none. */
    readonly input?: number;
    readonly inputs?: readonly number[];
}
/** How `sim.on` hears an event. */
export interface ListenOptions {
    /** Hears each event once the server confirmed its tick, and not as this machine predicts it. Default: false. */
    readonly verified?: boolean;
}
/** The arguments `send` takes after the command: its values, which may be left out when all have defaults, then the
 * entity it's for, when its code takes an entity's components. */
type SendArguments<V> = {} extends V ? [values?: V, target?: Entity] : [values: V, target?: Entity];
/** What `entities`, `get` and a binding's `models` take: one of the module's components, a simulated class, a .purr component, or a defined entity. */
export type ComponentOf<V> = Component<V> | (abstract new (...args: never[]) => (Simulated | SharedComponent) & V) | DefinedEntity;
/** The names of `V`'s fields, without its methods and what every `Base` has. */
type OwnFields<V, Base> = {
    [K in Exclude<keyof V, keyof Base>]: V[K] extends (...given: never[]) => unknown ? never : K;
}[Exclude<keyof V, keyof Base>] & string;
/**
 * The names `get` takes for one field of `V`: a component's fields, or a simulated class's own and those of the classes
 * above it. Not its methods, nor what every object has (`position`, `owner`), which are read from the object itself.
 */
export type FieldOf<V> = V extends Simulated ? OwnFields<V, Simulated> : V extends SharedComponent ? OwnFields<V, SharedComponent> : keyof V & string;
/** A listener of each frame's packet: a binding (`@purrnet/three`) reads what it shows from it. */
export type FrameListener = (packet: FramePacket) => void;
/** @internal What Simulation.load makes: Simulation, or a binding's class that extends it (`@purrnet/three`'s). */
export interface SimulationKind<T extends Simulation, O extends LoadOptions> {
    /** The options its load takes, which it says by name when one isn't. */
    readonly optionNames: readonly string[];
    /** Checks a binding's own options before anything loads: throws what's wrong. */
    checkOwnOptions(options: O, game: Game): void;
    create(game: Game, page: PurrPage, schema: Schema, options: O): T;
}
/**
 * A running game: reads what the match shows this frame, hears its events and sends it commands. `Simulation.load`
 * starts one.
 */
export declare class Simulation implements SimulatedHost {
    /** The game this runs. */
    private _game;
    /** The game it runs. */
    get game(): Game;
    /** Each simulated class's objects, one an entity, made as the page first asks for it. */
    private readonly objects;
    /** Each defined entity bundle's live objects, one per entity, made as the page first asks for it. */
    private readonly definedObjects;
    /** @internal Incremented whenever `applySchema` runs, invalidating inline type caches on getters. */
    schemaGen: number;
    /** The fields bound classes read, by component and name (fieldAt), and those every entity's place is read by. */
    private readonly fields;
    /** `componentField`'s, by the component's name in the game: found once a schema. */
    private readonly namedFields;
    private place;
    private readonly singletonTypeCache;
    private classGen;
    /** The first byte of the packet in hand, which is there no more once the program's memory grew (its buffer is another then). */
    private inHand;
    /** The game's PurrPageCamera, where an input's sample reads `devices.camera` or `devices.screen`; -1 for none. */
    private cameraNumber;
    /** The camera the page draws with (pageCamera): clip space to the world by columns, where it is, the way it looks. */
    private cameraToWorld;
    private readonly cameraPlace;
    /** Frames run with no camera given, to say once that none is. */
    private cameraMissing;
    /** The camera the page named (load's `camera`, or `sim.camera(...)`): asked each frame, over the one drawn. */
    protected namedCamera: {
        readonly matrixWorld: {
            readonly elements: ArrayLike<number>;
        };
        readonly projectionMatrixInverse: {
            readonly elements: ArrayLike<number>;
        };
    } | null;
    /** Where PurrPageCamera's fields are: toWorld0..3, position, forward, screen (-1 for one it hasn't). */
    private cameraOffsets;
    /** Whether the game's inputs carry the page's camera. */
    private sendsCamera;
    /** The camera last drawn with, as purr_embed_player_camera takes it, and whether there has been one. */
    private readonly playerCamera;
    private cameraKnown;
    private page;
    private readonly options;
    private readonly previousHashes;
    private desyncCheckOn;
    private smoothing;
    private late;
    private lateLimit;
    private timeTravelKeepSeconds;
    private readonly devices;
    private readonly devConsole?;
    private readonly packet;
    private readonly typeOf;
    /** Each local part's component: the packet has the part where it has the component, and is asked for that. */
    private readonly partOf;
    private schema;
    private readonly bundled;
    /** The page's methods that hear each event, by its type; made again when more classes are bound. */
    private hearers;
    /** Those that hear it once the server confirmed its tick (@verified). */
    private verifiedHearers;
    private hearersOf;
    /** What the page asked to hear with `on`, for as long as it does. */
    private readonly askedToHear;
    private readonly staticViews;
    /** Each static `@view async` method's waits, by `Class.method`: kept when the hearers are bound again. */
    private readonly viewWaits;
    private readonly workQueue;
    /** The bound classes of this game, with their component's type. */
    private classes;
    private values;
    /** Simulated TypeScript sees numeric enums. Raw game.js descriptors expose their string unions. */
    private boundValues;
    /** Page-bound reads: numeric enums, entities resolved to their Simulated objects, structs and lists frozen. */
    private pageValues;
    /** As boundValues, an entity as the object of its class: what `get` reads a simulated class with. */
    private classValues;
    /** The fields `get` was asked for by name, by what it was given and the name. */
    private readonly asked;
    private readonly listeners;
    /** Schema types wanted in the view packet: little-endian 64-bit word bitset stored as u32 pairs. */
    private wanted;
    /** The loaded game. */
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
    /** A player's next build is joining the match again: till then, and no longer than this, the page shows the last frame. */
    private heldUntil;
    private editsHeard;
    private registers;
    /** The build the dev server was asked to register, "" for none. */
    private registering;
    private authentication;
    private toldRoom;
    private here;
    /** The next build goes on with the last one's match: what it tells of that was told before. */
    private goesOn;
    /** The match this page is in was told to the telemetry. */
    private matchCounted;
    private readonly awaited;
    private invited;
    private framedAt;
    private driver;
    /** @internal Made by load(), through create(). */
    protected constructor(game: Game, page: PurrPage, schema: Schema, options: LoadOptions);
    private authenticate;
    /**
     * How softly objects move to their right place after a wrong prediction. 1 adapts to the player's ping, 2 takes twice
     * as long, 0 jumps at once. Changes only what this page shows.
     */
    get correctionSmoothing(): number;
    set correctionSmoothing(scale: number);
    /**
     * How this page joins a Consensus match that's under way, over the game's own setting, or undefined for that. It
     * applies to the next join, so a game can always check its ranked matches and never those among friends.
     */
    get lateJoiners(): LateJoiners | undefined;
    set lateJoiners(how: LateJoiners | undefined);
    /**
     * With `lateJoiners` at "checked", how many seconds this page may take to play the match from its start before it
     * takes a player's copy instead: 1 to 3600. Set `lateJoiners` to "checked" first: the others have no limit.
     */
    get lateJoinLimit(): number;
    set lateJoinLimit(seconds: number);
    private sayLateJoin;
    /** Turns the desync check on or off. It runs each tick twice and reports fields that differ. */
    setDesyncCheck(on: boolean): void;
    /** Keeps the last `keepSeconds` of ticks for time travel and recording. 0 turns it off. */
    setTimeTravel(keepSeconds: number): void;
    /** Pauses the match or replay. */
    pause(): boolean;
    /** Resumes the match from its latest tick, or the replay. */
    resume(): boolean;
    /** While paused, runs one tick. */
    step(): boolean;
    /** While paused or replaying, selects the world after `tick` ticks. On success, `travel.shown` and
     * `travel.hash` update immediately. The next `frame()` refreshes the fields read through `entities()`. */
    showTick(tick: number): boolean;
    /** While paused on an earlier tick, continues the match from there. */
    continueFromHere(): boolean;
    /** The match's recording (`.purrrec`), or null if there's none. */
    recording(): Uint8Array | null;
    /** Opens a `.purrrec` recording, paused on its first tick. */
    replay(bytes: Uint8Array): boolean;
    /** Ends replay mode and returns to the match. */
    endReplay(): void;
    /** The world at the tick on screen, without blending, or null. */
    inspect(): Uint8Array | null;
    /** Saves the match as a checkpoint. Returns null if it can't. */
    saveCheckpoint(): Uint8Array | null;
    /** Why there's no checkpoint, or none was loaded, on the page's console. */
    private checkpointFailed;
    /**
     * Restores a checkpoint, converting it if the game's data layout changed. Returns false if it can't be restored.
     * Call `frame(0)`, or wait for the next `frame()`, before reading fields.
     */
    loadCheckpoint(bytes: Uint8Array): boolean;
    /**
     * Swaps in a new build of the game without reloading the page, keeping the match's state. Returns true if the state
     * carried over. Everyone in a Consensus room runs the same build, so there it waits until this page left the room.
     */
    reload(nextGame: Game, nextPage?: PurrPage): Promise<boolean>;
    /** @internal Boots `nextGame` beside the running build, for reload to put it in with no wait. */
    prepare(nextGame: Game): Promise<PreparedGame>;
    /** @internal Edits shared in a match (purr_embed_edits_next), for a dev server's page: its lines, after a frame. */
    hearEdits(heard: (line: string) => void): void;
    /** @internal What the dev server's tool answered (purr_embed_edits_take): false for a line that's the page's to do. */
    takeEdits(line: string): boolean;
    /** @internal Has the match's systems and views timed, for a dev server's page of it (purr_embed_profile). */
    timed(on: boolean): void;
    /** @internal Where the time of the last `seconds` went, or of all since this was asked to `clear` for 0. */
    timeSpent(seconds: number, clear: boolean): Uint8Array | null;
    /** @internal Its Consensus rooms take a build their project doesn't know, once this has registered it. */
    registered(by: Registers): void;
    /** @internal In a Consensus room, or opening one: everyone in it runs the same build until they leave it. */
    get hostless(): boolean;
    /** The build a room waits for, asked of the dev server once. */
    private askToRegister;
    private takeEditsSaid;
    /** Swaps a new build into the page's running simulation, keeping its state. Returns false if none is running, or if the build needs the page loaded again. */
    static hotReload(nextGame: Game, nextPage?: PurrPage): Promise<boolean>;
    /** State of time travel and replay. */
    get travel(): TravelInfo;
    /**
     * Loads the game. Resolves when it's ready for the first `frame()`. It's in no match until the page starts, opens or
     * joins one with `Session`, unless the `start` option starts one.
     */
    static load<T extends Simulation = Simulation, O extends LoadOptions = LoadOptions>(this: SimulationKind<T, O>, game: Game, options?: O): Promise<T>;
    /** @internal The options load takes. */
    static readonly optionNames: readonly string[];
    /** @internal A binding's options, checked by its class. */
    static checkOwnOptions(_options: LoadOptions, _game?: Game): void;
    /** @internal */
    static create(game: Game, page: PurrPage, schema: Schema, _options: LoadOptions): Simulation;
    /**
     * Runs a frame: reads the page's devices, runs the ticks that are due and updates what's shown. Call it once per frame
     * from the page's loop (`renderer.setAnimationLoop`), before drawing.
     */
    frame(): void;
    /**
     * @internal The camera the page draws with, which `devices.camera` asks in an input's sample: `toWorld` (16
     * numbers, by columns, as Three.js's Matrix4.elements) takes clip space to the world (the camera's world matrix
     * times its projection's inverse), `position` where it is and `forward` the way it looks. `@purrnet/three` gives
     * the camera each frame was drawn with, and that camera itself (`camera`), whose place, turn and lens every input
     * carries.
     */
    pageCamera(toWorld: ArrayLike<number>, position: {
        x: number;
        y: number;
        z: number;
    }, forward: {
        x: number;
        y: number;
        z: number;
    }, camera?: NamedCamera): void;
    /**
     * Names the camera the page draws the game with, like the `THREE.PerspectiveCamera` it gives `renderer.render(scene,
     * camera)`: what `devices.camera` asks in an input's `sample` from the next frame on. Call it again to switch
     * cameras. With `@purrnet/three` the camera the scene is drawn with is heard by itself; one named here is asked
     * instead.
     */
    camera(camera: {
        readonly matrixWorld: {
            readonly elements: ArrayLike<number>;
        };
        readonly projectionMatrixInverse: {
            readonly elements: ArrayLike<number>;
        };
    }): void;
    /**
     * Sets this player's input: `input` is an object of the game's `Input` class, which simulated code reads as
     * `controls: Controls`. Each call copies the fields. The next local sample takes the latest values and keeps
     * any boolean set true since the previous sample. For a tap that may end before the next frame, call setInput
     * on press and release. An `@accumulate` field is added to what was set since the previous tick, and is zero (or
     * false) in `input` afterwards. Changing the object alone sends nothing. In a game with several input classes, set
     * each on its own: the others stay as they are. Throws if `input` isn't an input of this game.
     */
    setInput(input: Input): void;
    /** The named camera, as its world matrix was last worked out (as Three.js does to draw it). */
    private askNamedCamera;
    /**
     * The camera every input carries, from the camera the page draws with, as the platform wants one said on every engine:
     * its place; its turn by Unity's convention (looking along its +z, up its +y: a Three.js
     * camera's world quaternion times half a turn about its own y), as Three.js's Euler in the order 'YXZ' (pitch, yaw,
     * roll: Y times X times Z, as purr_euler_q puts them together, read back for Three.js by PurrCameraLookingBack) in
     * degrees; its lens. A Three.js camera's lens is its own numbers (`fov`, `aspect`, `near`, `far`, and for an
     * orthographic one `(top - bottom) / 2 / zoom`); a camera of matrices alone has its lens read from its projection.
     */
    private takeCamera;
    /** Says once, two seconds in, that the page hasn't said its camera, and what that leaves empty. */
    private missCamera;
    /** PurrPageCamera, this frame's: the camera the page last drew with and the screen's size. */
    private writeCamera;
    private scratch;
    /** `size` bytes, all 0, for a value written and given to the game at once. */
    private scratchOf;
    private giveLocal;
    /** @internal Called by purr.js after a background heartbeat frame rewrites the view packet in WASM memory. */
    backgroundFrame(): void;
    private syncPacket;
    /** What became of the page's session since the last frame, each thing once and in order. */
    private hearSession;
    /** Tells the telemetry of a match once, from when it has a room or others in it. */
    private countMatch;
    /** A packet's entity, as the object of `type` where it names a class. */
    private readonly entityAt;
    /** @internal Session's `sendPacket`. */
    sendPacket(packet: MatchPacket, to: readonly unknown[]): boolean;
    /** @internal Session's: who is in the match, as its events told. */
    get players(): readonly PlayerID[];
    /** @internal Session's `join` and `open`: a request, and how it went once that's known. It never rejects. */
    ask(kind: number, member: string, text?: string | null): Promise<SessionResult>;
    /** Frames while a call of Session's is waited for and the page runs none: `await Session.join(code)` before its loop starts. */
    private drive;
    private endAsked;
    private takeInHand;
    /**
     * @internal What the page is about to read is there. The program writes the packet in its frames alone, and purr.js calls
     * backgroundFrame() after each one that isn't the page's own, so it's this frame's; but where the program has one
     * thread, its memory growing (as a command is sent) leaves the bytes in another buffer, and they're found there.
     */
    protected atHand(): void;
    /** What a binding shows of the frame, there and in its place before the page's handlers and views run. */
    protected placeFrame(_packet: FramePacket): void;
    /** The classes of the entities the frame has. */
    private meet;
    /** The frame's heard events, to the page's methods that hear them: before the views, as Purr's local handlers. */
    private hear;
    /**
     * Calls `hear` with each `event` of the match, and the entity it was sent to, or null for one sent to the match. This
     * machine's prediction sends them; `{ verified: true }` waits until the server confirmed their tick. Returns a function
     * that stops it.
     */
    on<E extends MatchEvent>(event: abstract new () => E, hear: (event: E, target: Entity | null) => void, options?: ListenOptions): () => void;
    on<V>(event: GameEvent<V>, hear: (event: V, target: Entity | null) => void, options?: ListenOptions): () => void;
    private addHearer;
    /** What `event` carries, a record of its fields made once for all who hear it. */
    private valuesHeard;
    private lastHeard;
    private lastValues;
    /**
     * Which bound class an entity is of, as it first shows: the deepest whose component it has (an entity of Harvester,
     * which extends Unit, has both components, and is a Harvester).
     */
    private classify;
    /**
     * An entity's classes are its for life: one that has others now is another entity at the same identity, as where a tick
     * run again made something else there. The one there was is gone, with its object and its model, and the page meets the
     * other. Only the classes whose entities aren't the last frame's are looked at.
     */
    private findTurned;
    /**
     * The entity's class, found now where it wasn't yet (a reference read before the entity's first frame here). One that's
     * gone keeps its own, by which it hears what happened in its last frame.
     */
    private classOf;
    private bindHearers;
    /** What a handler of `type`'s events is called with: the event, its fields read from the packet one by one. */
    private eventsOf;
    /** The page's object for a match `PacketEntity`, cached directly on the entity while bound classes haven't changed. */
    private entityObject;
    /**
     * @internal SimulatedHost's: one of the match's entities is the object of its simulated class, also in a list, a Map,
     * a Set and a struct. A list and a struct of the match's are frozen: the page reads them.
     */
    pageValue(value: unknown): unknown;
    /** The session as of the last frame. */
    get status(): Status;
    /**
     * Entities with `component` in the last frame, as a new array. For a simulated class (`sim.entities(Runner)`), a .purr
     * component (`sim.entities(Duel.Player)`) or a defined entity (`sim.entities(Crate)`), gives its live objects, the same
     * one per entity each frame.
     */
    entities<D extends EntityDefinition>(def: DefinedEntity<D>): EntityInstance<D>[];
    entities<T extends Simulated | SharedComponent>(type: abstract new (...args: never[]) => T): T[];
    entities<V>(component: Component<V>): Entity[];
    /** This frame's component rows, including entities without a model. */
    findAll<V>(component: ComponentOf<V>): ComponentRows<V>;
    private readonly refreshRows;
    /** @internal A binding's: the live object for a `defineEntity` bundle, the same one while the entity lives. */
    definedObjectOf<D extends EntityDefinition>(info: DefinedEntityInfo, entity: PacketEntity): EntityInstance<D>;
    /**
     * @internal A binding's: the object that stands for `entity`, the same one while it lives. It's of the entity's own
     * class where that's `type` or a class under it (sim.entities(Unit) gives a Harvester its Harvester object).
     */
    objectOf(asked: Function, entity: PacketEntity): Simulated;
    /** `entity`'s object of exactly `type`, made once. */
    private madeObject;
    /**
     * `entity`'s `component` as of the last frame, blended between ticks, or undefined if it has none. Each call makes a
     * new object of all its fields. To read one of them, every frame or of many entities, name it:
     * `sim.get(entity, Runner, "speed")` reads that field alone, and a number or a boolean makes no object.
     */
    get<V>(entity: Entity, component: ComponentOf<V>): V | undefined;
    get<V, K extends FieldOf<V> & keyof V>(entity: Entity, component: ComponentOf<V>, field: K): V[K] | undefined;
    /** Every field `entity` has of simulated class `of` (component `type`) and the classes above it, by their names in TypeScript. */
    private classValue;
    /** The field `get` was asked for by name, found once. */
    private askField;
    /** The match's `singleton` as of the last frame, or undefined before the first frame. */
    single<V>(singleton: Singleton<V>): V | undefined;
    /**
     * Sends `command` as this machine's player. Values left out get their defaults. Pass `target` if the command runs on an
     * entity. Throws if the values or target are wrong, or if the page isn't in a match.
     */
    send<V>(command: Command<V>, ...[values, target]: SendArguments<V>): void;
    private sendValues;
    /** Stops the game. The page can then load another. */
    close(): void;
    /** @internal A binding's: hears each frame's packet, after it's read. */
    listen(listener: FrameListener): () => void;
    /** @internal A binding's: one of this simulation's entities, or a refusal that says what was given. */
    entity(entity: Entity, asking: string): PacketEntity;
    /**
     * @internal A binding's: the packet's number for one of the game's types, or a refusal that says what to do.
     * `kind`, where given, is the one it must be.
     */
    typeNumber(type: ComponentOf<unknown> | Singleton | Command | GameEvent | (abstract new () => MatchEvent) | string, asking: string, kind?: "component" | "singleton" | "command" | "event"): number;
    /** @internal SimulatedHost's. */
    fieldAt(component: Component, name: string): FieldAt | null;
    private classField;
    /** @internal SimulatedHost's: read from the packet in place, so a number costs no object. */
    fieldOf(entity: object, field: FieldAt | null): unknown;
    /** @internal SimulatedHost's: an entity's component by schema name (e.g. "Box3D.Body"), or undefined if absent. */
    valuesByName(entity: object, componentName: string): Record<string, unknown> | undefined;
    /** @internal SimulatedHost's. */
    componentField(entity: object, componentName: string, name: string): unknown;
    /** @internal SimulatedHost's. */
    entitiesOf(componentName: string): object[];
    /** @internal SimulatedHost's: one of an entity's built-in components, with the members TypeScript has of it. */
    componentOf(entity: object, componentName: string, part?: string | null): object | undefined;
    /** @internal SimulatedHost's: live Simulated object for an entity. */
    simulatedFor<T extends Simulated>(type: abstract new (...args: never[]) => T, entity: object): T;
    /** @internal SimulatedHost's. */
    singleValues(singleton: Singleton): Record<string, unknown> | undefined;
    /** @internal Resolve the link on demand, preserving the page object's identity. */
    parentOf(entity: object): Entity | null;
    /** @internal Packet transforms are relative to the parent. */
    localPositionOf(entity: object): Vec3 | undefined;
    /** @internal */
    localRotationOf(entity: object): Quat | undefined;
    /** @internal */
    localScaleOf(entity: object): Vec3 | undefined;
    /** @internal SimulatedHost's: by its Transform and its parents', or its Box3D.Body's or Box2D.Body's, blended between ticks. */
    positionOf(entity: object): Vec3 | undefined;
    /** @internal SimulatedHost's: as positionOf. */
    rotationOf(entity: object): Quat | undefined;
    /** @internal SimulatedHost's: the entity's Owner's player, 0 for none. */
    ownerOf(entity: object): number;
    /** @internal SimulatedHost's. */
    isOwner(entity: object): boolean;
    /**
     * @internal Session's: asks the running program to open, join, leave, kick, ban, unban, close, end or start a match.
     * The request's number, or 0 for a join of the match this page's address joins already.
     */
    request(kind: number, member: string, text?: string | null, number?: number): number;
    /** @internal SimulatedHost's. */
    isAlive(entity: object): boolean;
    /** @internal SimulatedHost's: a simulated class's command method, called on one of its objects, or a static one, on the class. */
    sendCommand(command: Command, values: Record<string, unknown>, entity?: object): void;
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
    /** @internal */
    startWork(...args: Parameters<WorkerHost["startWork"]>): object;
    /** @internal */
    endWork(work: object): void;
    /** @internal */
    workPriority(work: object, priority: number): void;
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
    private clearReadCache;
    private cached;
    private check;
    /** @internal The program stopped: every later call says so. */
    fail(error: PurrError): PurrError;
}
/** A camera the page draws with: Three.js's, or anything with its two matrices of 16 numbers. */
type NamedCamera = {
    readonly matrixWorld: {
        readonly elements: ArrayLike<number>;
    };
    readonly projectionMatrixInverse: {
        readonly elements: ArrayLike<number>;
    };
};
/** Opens, joins, leaves and manages the page's match. Call `await Simulation.load(game)` first. */
export declare const Session: {
    /**
     * Lets others join this machine's match. In no match, it starts one that others can join. The code appears in `Session.room`. To know how it went, await it: the result
     * comes once others can join, with the code in `room`, or `ok` false and why in `message`.
     *
     *     const result = await Session.open();
     *     label.textContent = result.ok ? result.room : result.message;
     *
     * `code` is a room code of your own instead of a random one: 6 letters and digits, without I, O, 0 and 1. If another
     * room has it, `message` says so.
     *
     *     const result = await Session.open({ code: "K7QF2M" });
     */
    open(options?: {
        code?: string;
    }): Promise<SessionResult>;
    /**
     * Joins a match by `code`: its `Session.room`, or the pass your own server made for this player. To know how it went,
     * await it. A join that fails gives a result with `ok` false and why in `message`, and `onDisconnected` hears it too.
     *
     *     const result = await Session.join(code);
     *     if (!result.ok) label.textContent = result.message;
     */
    join(code: string): Promise<SessionResult>;
    /** Leaves the current match. */
    leave(): void;
    /** Kicks `player`. Only works on the machine that runs the match. */
    kick(player: PlayerID, message?: string): void;
    /** Kicks every other player. Only works on the machine that runs the match. */
    kickAll(message?: string): void;
    /** Kicks `player` and keeps them out until the match ends. */
    ban(player: PlayerID, message?: string): void;
    /** Lets a banned `player` join again. */
    unban(player: PlayerID): void;
    /** Stops new players from joining. Current players stay. */
    close(): void;
    /** Ends this machine's match for everyone. */
    end(): void;
    /** Starts a new match on this machine, which it plays alone until `open()`. */
    start(): void;
    /** The code others join this match with, or "" when it isn't open. */
    readonly room: string;
    /**
     * Where the match's Consensus room is, like "france", for everyone in it. "" in any other match, and in none. After a
     * join it can take a moment to be known.
     */
    readonly region: string;
    /** Every player in the match, this machine's included. Empty when this machine is in no match. */
    readonly players: readonly PlayerID[];
    /**
     * Calls `listener` once this machine is in a match, one it starts alone included. `Session.players` already has
     * everyone in it. You can call this before the game loads. Returns a function that removes the listener.
     */
    onConnected(listener: () => void): () => void;
    /**
     * Calls `listener` when `Session.room` changes: with the code once others can join, and with "" once they can't.
     * Returns a function that removes the listener.
     *
     *     Session.onRoomChanged(room => { label.textContent = room; });
     */
    onRoomChanged(listener: (room: string) => void): () => void;
    /**
     * Calls `listener` when another player joins the match this machine is in. Those who were there before this machine are
     * in `Session.players` once `onConnected` is heard. Returns a function that removes the listener.
     */
    onPlayerJoined(listener: (player: PlayerID) => void): () => void;
    /** Calls `listener` when another player leaves the match this machine is in. Returns a function that removes the listener. */
    onPlayerLeft(listener: (player: PlayerID) => void): () => void;
    /**
     * Calls `listener` when another machine takes over the match, as its host left: with true if it's this one. A Consensus
     * room has no host, so it's never heard in one. Returns a function that removes the listener.
     */
    onHostChanged(listener: (here: boolean) => void): () => void;
    /**
     * Calls `listener` when this machine leaves a match, is removed from it, or can't join it. You can call this
     * before the game loads. Returns a function that removes the listener.
     *
     *     Session.onDisconnected(({ reason, message }) => { if (reason === "denied") login.showError(message); });
     */
    onDisconnected(listener: (gone: Disconnected) => void): () => void;
    /**
     * Sends `packet` to other players' pages at once, outside the match: voice, a cursor, a ping on a map. It may not
     * arrive, or arrive after a later one. Give a player or a list of them, or leave it out for everyone else. An empty
     * list is nobody. A page only gets the classes it hears with `onPacket`.
     *
     *     Session.sendPacket(frame);
     *     Session.sendPacket(frame, teammates);
     *
     * False when it can't go, with a warning in the console: this page is in no match, the packet is larger than 512
     * bytes, or more than 60 of its class went out in a second.
     */
    sendPacket(packet: MatchPacket): boolean;
    sendPacket(packet: MatchPacket, to: PlayerID | Iterable<PlayerID>): boolean;
    /**
     * Calls `listener` for each packet of the class `type` that another player's page sends this one. Don't trust what's
     * in it: a player can send anything. You can call this before the game loads. Returns a function that removes the
     * listener.
     *
     *     const stop = Session.onPacket(VoiceFrame, (sender, frame) => { play(sender, frame.data); });
     */
    onPacket<T extends MatchPacket>(type: PacketClass<T>, listener: (sender: PlayerID, packet: T) => void): () => void;
};
declare global {
    var Purr: Record<string, unknown> | undefined;
    var PURR_FILES: unknown;
    var PURR_DEV_SERVER: boolean | undefined;
}
export declare function workerHost(game: Game): WorkerHost;
/** Use the same loader and thread/memory negotiation as a match, without running main. */
export declare function nativeProgram(game: Game): Promise<PageHost>;
export {};
//# sourceMappingURL=simulation.d.ts.map