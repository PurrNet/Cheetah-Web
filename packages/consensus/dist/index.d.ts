export { Replay, type Replayed, type ReplayMatch } from "./replay.js";
export { PlayableBuild, PlayedMatch, type Control, type Controls, type Fields, type NewPlay, type PlayedRecording, type PlayOptions, type Recorded, type Value } from "./play.js";
export { readResult } from "./result.js";
export { readWebhook } from "./webhook.js";
/**
 * A match as purrnet.dev keeps it. The fields from `endedAt` on are null while it's being played, and all it has of being
 * played is null before that.
 */
export interface ConsensusMatch {
    /** purrnet.dev's ID of the match. */
    id: string;
    /** Your name for a match you made. Null for a room anyone could join. */
    name: string | null;
    /** The players you made it for, the first being player 1. Null for a room anyone could join. */
    players: string[] | null;
    /** The room's name or code, as `Session.join` takes it. */
    room: string;
    /**
     * One you made is `waiting` until somebody comes, `expired` when nobody did, and `lost` when it was played and its
     * inputs couldn't be kept.
     */
    status: "waiting" | "playing" | "ended" | "expired" | "lost";
    /** Why there are no more ticks: `stopped` is a relay that shut down or crashed. It's about the room: a match can be finished and `lost`. */
    ending: "farewell" | "lost" | "limit" | "stopped" | null;
    /** The simulation's ID. Null before a match you made for any build is played. */
    build: string | null;
    /** How many players it has room for. */
    seats: number | null;
    /** The number its randomness starts from. */
    seed: number | null;
    /** When its first tick ran, like `2026-12-31T20:15:00.000Z`. */
    startedAt: string | null;
    /** When its last tick ran. */
    endedAt: string | null;
    /** How many ticks were played. */
    ticks: number | null;
    /** Ticks a second. */
    tickRate: number | null;
    /** What purrnet.dev keeps of the players' inputs: how many parts, how big, and their hash. */
    inputs: {
        format: number;
        parts: number;
        bytes: number;
        sha256: string;
    } | null;
    /** Whether purrnet.dev has the replay file its build sent. */
    replayFile: boolean;
    /** What purrnet.dev's check came to, or null when nobody asked for one. */
    check: HostedCheck | null;
}
/** What a match came to when it was run again. */
export interface Check {
    /**
     * - `finished`: the game finished the match, so its result is final.
     * - `unfinished`: its inputs end before the game finished it. The result is how it stood.
     * - `changed`: the players changed the game's code on the way, and another build has the rest.
     * - `unknown-build`: there is no replay file of its build. With `checkHere` that is a build you didn't release.
     * - `failed`: it isn't a match of its build, or it took too long or too much memory. `reason` says which.
     */
    status: "finished" | "unfinished" | "changed" | "unknown-build" | "failed";
    /**
     * The game's result, each player in it by the ID you made the match with, or by the number of their `PlayerID` in a
     * room anyone could join. Null for a game that marks none.
     */
    result: unknown;
    /** How many ticks ran. */
    ticks: number;
    /** Why, for `failed`. */
    reason: string | null;
}
/** A check of purrnet.dev's. It's `waiting` until a machine there ran it, and has no `ticks`, `checkedAt` or `seconds` before. */
export interface HostedCheck extends Omit<Check, "status" | "ticks"> {
    /** What the match came to, or `waiting`. */
    status: "waiting" | Check["status"];
    /** How many ticks ran. */
    ticks: number | null;
    /** When the check was asked for. */
    askedAt: string;
    /** When it was done. */
    checkedAt: string | null;
    /** How long it kept a processor busy. */
    seconds: number | null;
}
/** What purrnet.dev's checks of the project took this month (UTC). */
export interface CheckUsage {
    /** Like `2026-12`. */
    month: string;
    /** How many matches were checked. */
    checks: number;
    /** How many seconds they kept a processor busy. */
    seconds: number;
    /** The most seconds the project has a month, or null for no limit. */
    limit: number | null;
    /** How many of its matches wait for their check. */
    waiting: number;
}
/** A match to make for players your matchmaker put together. */
export interface NewMatch {
    /** Your own name for it, 1 to 128 characters. Each match needs another. */
    name: string;
    /** 1 to 64 of your player IDs, in the order of their `PlayerID`. IDs that say nothing on their own, never an email. */
    players: string[];
    /** Where its room opens, like `france`. The region nearest the player who comes first when left out. */
    region?: string;
    /** The only simulation ID it can be played with. */
    build?: string;
    /** How many seconds the passes can open its room for, 60 to 604800. An hour when left out. */
    expiresIn?: number;
}
/** A match you made, with the passes its players join with. */
export interface MadeMatch extends ConsensusMatch {
    /**
     * Each player's pass by their ID. It's the code their game joins with, and whoever has it is that player: send it to
     * them alone, over your own login.
     */
    passes: Record<string, string>;
}
/** The address of yours that purrnet.dev tells of each match once it's over, and once it's checked. */
export interface Webhook {
    /** The address purrnet.dev sends to. */
    url: string;
    /** For `readWebhook`. It starts with `whsec_`, and stays the same when the address changes. */
    secret: string;
    /** How many messages the address hasn't taken yet. */
    waiting: number;
    /** When the address last took a message, or null for never. */
    lastDeliveredAt: string | null;
    /** The last message it didn't take: when, and why. Null for none. */
    lastFailure: {
        at: string;
        reason: string;
    } | null;
}
/** What `new ConsensusServer()` takes. */
export interface ConsensusServerOptions {
    /** The project's secret key (`sk_`), from its API keys page. On your own servers only. */
    secretKey: string;
    /**
     * For `checkHere` alone: the replay files of the builds you released. A folder with each as `<simulation ID>.prw`, or
     * a function that gives one's bytes and null for a build that isn't yours.
     */
    replays?: string | ((build: string) => Uint8Array | null | Promise<Uint8Array | null>);
    /** For `checkHere` alone: the most seconds one match may run. 300 when left out. */
    seconds?: number;
    /** purrnet.dev, unless a test has its own. */
    site?: string;
}
/** purrnet.dev refused or couldn't be reached. `again` says whether the same request may work later. */
export declare class ConsensusError extends Error {
    readonly status: number;
    constructor(message: string, /** The answer's status, or 0 for none. */ status: number);
    /** Whether the same request may work later. */
    get again(): boolean;
}
/**
 * Consensus from your own servers: makes matches for your players, reads the project's matches, and finds out what each
 * one came to.
 */
export declare class ConsensusServer {
    private readonly options;
    private readonly site;
    private readonly replays;
    constructor(options: ConsensusServerOptions);
    /**
     * Makes a match for the players you name, with a pass for each. The same name and players again give the same match
     * and passes, so after a `ConsensusError` whose `again` is true just make it again.
     */
    create(match: NewMatch): Promise<MadeMatch>;
    /** The match you made with that name, or null. */
    named(name: string): Promise<ConsensusMatch | null>;
    /**
     * The finished matches after `after`, oldest first. Store `next` and ask with it the next time: it's the same while
     * nothing is new. `more` says another page is ready now.
     */
    list({ after, limit }?: {
        after?: string | null;
        limit?: number;
    }): Promise<{
        matches: ConsensusMatch[];
        next: string | null;
        more: boolean;
    }>;
    /** Every match a room's name has had, the newest first. One being played is with them. */
    ofRoom(room: string): Promise<ConsensusMatch[]>;
    /** One match, or null when the project has none of that ID. */
    match(id: string): Promise<ConsensusMatch | null>;
    /**
     * Has purrnet.dev tell your server at `url` of each match once it's over, so it needn't keep asking for the list, and
     * again once a check you asked for is done. A project has one address. `readWebhook` reads what comes to it.
     */
    setWebhook(url: string): Promise<Webhook>;
    /** The address and its secret, or null when none is set. */
    webhook(): Promise<Webhook | null>;
    /** Stops telling your address of matches. */
    removeWebhook(): Promise<void>;
    /**
     * Asks purrnet.dev to run a match that ended again, and doesn't wait for it. The match's `check` says what it came to
     * once it's done, and your webhook is told. Asking twice is one check, and one that `failed` is tried again.
     */
    askCheck(match: ConsensusMatch | string): Promise<ConsensusMatch>;
    /**
     * Has purrnet.dev run a match that ended again, and waits for what it came to, for `seconds` at most. Mostly that's a
     * few seconds. It throws a `ConsensusError` when purrnet.dev refuses, doesn't answer or takes longer.
     */
    check(match: ConsensusMatch | string, seconds?: number): Promise<Check>;
    /** What the project's checks took this month. */
    usage(): Promise<CheckUsage>;
    /** The inputs the relay signed for a match that ended. */
    inputs(match: ConsensusMatch): Promise<Uint8Array>;
    /** The replay file the match's build sent to purrnet.dev, or null when it has none. */
    replayFile(match: ConsensusMatch): Promise<Uint8Array | null>;
    /**
     * Runs a match that ended again on this machine, with the replay file you have of its build in `replays`, and says what
     * it came to. Whatever a match holds is a `status`, so a bad one never stops a server that goes through them. It
     * throws when purrnet.dev doesn't answer (`ConsensusError`), or when a replay file of yours can't be read.
     */
    checkHere(match: ConsensusMatch): Promise<Check>;
    private replay;
    private load;
    private ask;
}
//# sourceMappingURL=index.d.ts.map