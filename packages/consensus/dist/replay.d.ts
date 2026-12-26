/** What a replay needs to know of a match besides its inputs. */
export interface ReplayMatch {
    /** The simulation's ID, 64 hex digits. */
    build: string;
    seats: number;
    seed: number;
    ticks: number;
    /** The room's ticks a second; the game's own when null. */
    tickRate: number | null;
    inputs: {
        format: number;
        bytes: number;
        sha256: string;
    };
}
export interface Replayed {
    /**
     * - `finished`: the game finished the match, so its result is final.
     * - `unfinished`: the inputs end before the game finished it. The result is how it stood.
     * - `changed`: the players changed the game's code on the way, and another build has the rest.
     * - `failed`: it isn't a match of this build, or it took too long or too much memory. `reason` says which.
     */
    outcome: "finished" | "unfinished" | "changed" | "failed";
    /** How many ticks this build ran. */
    ticks: number;
    /** The match's result as the game's own JSON, or null for a game that marks none. `readResult` reads it. */
    result: string | null;
    reason?: string;
}
/** One build's replay file (`.prw`), compiled once and then run for as many of its matches as you like. */
export declare class Replay {
    private readonly module;
    private readonly pack;
    private constructor();
    /** Reads a replay file. Throws when it isn't one. */
    static load(file: Uint8Array): Promise<Replay>;
    /**
     * Runs a match again from its inputs, in a thread of its own, for `seconds` at most. It never throws for what a match
     * holds: `outcome` says what came of it.
     */
    run(match: ReplayMatch, inputs: Uint8Array, seconds?: number): Promise<Replayed>;
}
//# sourceMappingURL=replay.d.ts.map