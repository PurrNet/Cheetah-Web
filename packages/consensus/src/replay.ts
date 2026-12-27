import { createHash } from "node:crypto";
import { Worker } from "node:worker_threads";
import { readReplayFile } from "./file.js";
import type { ReplayAnswer, ReplayJob } from "./replay-worker.js";

/** What a replay needs to know of a match besides its inputs. */
export interface ReplayMatch {
    /** The simulation's ID, 64 hex digits. */
    build: string;
    seats: number;
    seed: number;
    ticks: number;
    /** The room's ticks a second; the game's own when null. */
    tickRate: number | null;
    inputs: { format: number; bytes: number; sha256: string };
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

const failed = (reason: string): Replayed => ({ outcome: "failed", ticks: 0, result: null, reason });

/** One build's replay file (`.prw`), compiled once and then run for as many of its matches as you like. */
export class Replay {
    private constructor(private readonly module: WebAssembly.Module, private readonly pack: Uint8Array) {}

    /** Reads a replay file. Throws when it isn't one. */
    static async load(file: Uint8Array): Promise<Replay> {
        const { module, pack } = await readReplayFile(file);
        return new Replay(module, pack);
    }

    /**
     * Runs a match again from its inputs, in a thread of its own, for `seconds` at most. It never throws for what a match
     * holds: `outcome` says what came of it.
     */
    run(match: ReplayMatch, inputs: Uint8Array, seconds = 300): Promise<Replayed> {
        const { format, sha256 } = match.inputs, digest = createHash("sha256").update(inputs).digest();
        if (digest.toString("hex") !== sha256) return Promise.resolve(failed("The inputs aren't the ones the match says."));
        if (format !== 3 && format !== 4) return Promise.resolve(failed(`These inputs are of format ${format}, which this version doesn't read. Update @purrnet/consensus.`));
        const job: ReplayJob = {
            module: this.module, pack: this.pack, build: Buffer.from(match.build, "hex"), sha256: digest, inputs,
            seats: match.seats, seed: match.seed, ticks: match.ticks, tickRate: match.tickRate ?? 0, compact: format === 4,
        };
        return new Promise(done => {
            const worker = new Worker(new URL("./replay-worker.js", import.meta.url), { workerData: job, env: {}, execArgv: [] });
            const end = (replayed: Replayed) => {
                clearTimeout(clock);
                done(replayed);
                void worker.terminate();
            };
            const clock = setTimeout(() => end(failed(`The replay took longer than ${seconds} seconds.`)), seconds * 1000);
            worker.once("message", (answer: ReplayAnswer) => {
                if (answer.end === "refused") return end(failed("The replay file refused these inputs: it's of another build, or they are no match of it."));
                end({ outcome: answer.end === "whole" ? "unfinished" : answer.end, ticks: answer.ticks, result: answer.result });
            });
            worker.once("error", error => end(failed(`The replay stopped: ${error instanceof Error ? error.message : String(error)}`)));
            worker.once("exit", () => end(failed("The replay stopped.")));
        });
    }
}
