export interface ReplayJob {
    module: WebAssembly.Module;
    /** The match's own assets, which the build reads. Empty for a game with none. */
    pack: Uint8Array;
    build: Uint8Array;
    sha256: Uint8Array;
    inputs: Uint8Array;
    seats: number;
    seed: number;
    ticks: number;
    tickRate: number;
    /** The rows of protocol 4 rather than 3's. */
    compact: boolean;
}
export type ReplayAnswer = {
    end: "whole" | "finished" | "changed";
    ticks: number;
    result: string | null;
} | {
    end: "refused";
};
export declare function run(job: ReplayJob): ReplayAnswer;
//# sourceMappingURL=replay-worker.d.ts.map