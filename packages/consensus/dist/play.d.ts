import { type ReplayParts } from "./file.js";
import type { ReplayMatch } from "./replay.js";
/** A value as the game's code has it: a vector as `{ x, y }` (or `[x, y]`, to send one), an enum by its member's name, an entity as `"12/3"`. */
export type Value = null | boolean | number | bigint | string | Value[] | {
    [field: string]: Value;
};
/** Values by the names of their fields. */
export type Fields = {
    [field: string]: Value;
};
/** A field a player can send. */
export interface Control {
    /** What you call it by: the field's name, or in Unity and Godot what your code reads there, like `jump.performed`. */
    name: string;
    /** @internal The field's own name, where that isn't it. */
    field?: string;
    /** `bool`, `int`, `float`, `float2`, `quaternion`, `string`, `enum`, `flags`, `player`, `entity`, `struct`, `list`, `array`, `camera`... */
    type: string;
    /** The members of an `enum` or of `flags`. */
    values?: string[];
    /** What a `list` or an `array` holds. */
    of?: Omit<Control, "name">;
    /** How many an `array` holds. */
    length?: number;
    /** The fields of a `struct`. */
    fields?: Control[];
    /** Whether it may be left out. */
    optional?: boolean;
}
/** What a player of the game can do. */
export interface Controls {
    /** The seats a match has. */
    players: number;
    /** The game's own ticks a second. */
    tickRate: number;
    /** The input's fields, and the keys, buttons and sticks the match's code reads, like `keyboard.space`. Empty for a game played with commands alone. */
    input: Control[];
    /** The commands a player can send, and what each one takes. */
    commands: {
        name: string;
        fields: Control[];
    }[];
}
/** How a new match starts. */
export interface NewPlay {
    /** Who is in the match from its first tick: that many, from player 1 on, or their numbers. 1 when left out. */
    players?: number | number[];
    /** From 1 to 2147483647. 1 when left out. */
    seed?: number;
    /** The game's own when left out. */
    tickRate?: number | null;
}
/** How a match is played. */
export interface PlayOptions {
    /** Copies of the match kept to `rewind` from. Each takes the memory the match does. 4 when left out. */
    checkpoints?: number;
}
/** A played match as `Replay.run`, `PlayableBuild.resume` and the replay viewer take one. */
export interface PlayedRecording {
    /** What the recording says of the match. */
    match: ReplayMatch;
    /** Every player's inputs, tick by tick. */
    inputs: Uint8Array;
}
/** What a recorded match says of itself. One still being played has nulls in it, and can't be resumed. */
export type Recorded = {
    [K in keyof ReplayMatch]: ReplayMatch[K] | null;
};
interface PlayExports {
    memory: WebAssembly.Memory;
    purr_replay_rate(rate: number): void;
    purr_replay_begin(ticks: number, players: number, seed: number, capacity: number, inputs: number, pack: number): number;
    purr_replay_schema(): number;
    purr_replay_state(): number;
    purr_replay_result?(): number;
    purr_play_error(): number;
    purr_play_schema(): number;
    purr_play_begin(seed: number, pack: number): number;
    purr_play_open(): number;
    purr_play_seat(seat: number, does: number): number;
    purr_play_text(size: number): number;
    purr_play_input(seat: number): number;
    purr_play_command(seat: number): number;
    purr_play_tick(): number;
    purr_play_row(): number;
    purr_play_state(): number;
}
/** An instance of the module, which has the whole match in its memory. */
declare class Guest {
    private readonly parts;
    readonly run: PlayExports;
    constructor(parts: ReplayParts, memory?: Uint8Array);
    copy(): Uint8Array;
    again(memory: Uint8Array): Guest;
    /** `{u32 size; bytes}` at `at`, copied out. */
    sized(at: number): Uint8Array;
    text(at: number): string;
    /** What a call gave, or the reason it gave nothing, thrown. */
    did(at: number): number;
    put(at: number, ...parts: Uint8Array[]): void;
    say(value: unknown): void;
}
/** A build of the game that matches can be played in: its replay file (`.prw`), made by `purr replay`. */
export declare class PlayableBuild {
    private readonly parts;
    /** What a player can do in it, by the names the game's code has. */
    readonly controls: Controls;
    private constructor();
    /** Reads a replay file. Throws when it isn't one, or is of a version of Cheetah whose matches can only be watched. */
    static load(file: Uint8Array): Promise<PlayableBuild>;
    /** A new match, before its first tick. Whoever is in it is controlled from the start, and holds nothing. */
    start({ players, seed, tickRate }?: NewPlay, options?: PlayOptions): PlayedMatch;
    /**
     * A recorded match, before its first tick. Its players do what they did, until you `control` one. `match` and its
     * `inputs` are what `ConsensusServer` gives, or a `PlayedMatch`'s `recording()`.
     */
    resume(match: Recorded, inputs: Uint8Array, options?: PlayOptions): PlayedMatch;
}
/** A match between two ticks. A player is their `PlayerID`'s number, from 1. Each call that can't be done throws why. */
export declare class PlayedMatch {
    private guest;
    readonly controls: Controls;
    private readonly of;
    private readonly rows;
    /** What was told before each tick, to run it again. */
    private readonly told;
    private kept;
    private every;
    private types;
    private known;
    private fresh;
    private last;
    private readonly checkpoints;
    /** @internal */
    constructor(guest: Guest, /** What a player can do in it. */ controls: Controls, of: Omit<ReplayMatch, "ticks" | "inputs">, options?: PlayOptions);
    /** How many ticks have run. */
    get tick(): number;
    /** The match's hash after the last tick: the same for the same match on every machine. 0 before the first. */
    get hash(): bigint;
    /** Whether the game finished the match. It has no more ticks then. */
    get finished(): boolean;
    /** Whether the recording has no more ticks, or there is none. Whoever followed it let go of everything, and is still there. */
    get recordingOver(): boolean;
    /** Who is in the match. */
    get players(): number[];
    /** Who you control. */
    get controlled(): number[];
    /**
     * Takes a player over from the next tick on. They let go of whatever they held, and what they did in the recording from
     * here no longer counts. One who isn't in the match joins it.
     */
    control(player: number): this;
    /** Gives a player back to the recording, which goes on as if they had never been taken. Where they are in the match stays. */
    follow(player: number): this;
    /** Has a player you control leave the match, as one who quits. `control` brings them back. */
    leave(player: number): this;
    /**
     * What a player you control holds from the next tick on, until you say otherwise: `{ move: [1, 0], jump: true }`. Fields
     * you leave out stay as they are.
     */
    input(player: number, fields: Fields): this;
    /** Sends a command as a player you control, for the next tick: `Rename`, or `Names.Rename` where another class has one too. `target` is the entity it's sent to, for one that has one. */
    command(player: number, name: string, values?: Fields, target?: string | null): this;
    /** Runs up to `ticks` ticks, and says how many it ran: fewer once the match has finished. */
    run(ticks?: number): number;
    /** Goes back to how the match was once `tick` ticks had run. What was done after is undone. */
    rewind(tick: number): this;
    private readonly hashes;
    /** Another match from here on, as this one is. What's done in either stays in it. */
    fork(options?: PlayOptions): PlayedMatch;
    /** A singleton of the match's by its name in the game's code. Undefined before the first tick. */
    singleton(name: string): Fields | undefined;
    /** The input a player had in the last tick, undefined for one who isn't in the match, or a game whose code declares none. */
    inputOf(player: number): Fields | undefined;
    /** Every entity with a component, by its name in the game's code: the entity, like `"12/3"`, to the component's fields. */
    entities(component: string): ReadonlyMap<string, Fields>;
    /** What the match has come to: the game's `[MatchResult]`, final once it's `finished`. Null for a game that marks none. */
    result(name?: (player: number) => string | number): unknown;
    /** The match so far as a recording, which every tool that takes one takes. It's no proof of anything: no relay signed it. */
    recording(): PlayedRecording;
    private tell;
    private next;
    private keep;
    private stands;
    private state;
    /** What changed in the match since it was last looked at, into `known`. */
    private look;
}
export {};
//# sourceMappingURL=play.d.ts.map