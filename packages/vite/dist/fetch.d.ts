/** One fetch: what it asks for and where it goes. */
export interface Job {
    readonly version: string;
    readonly url: string;
    /** The purr's folder, `<root>/<version>-<the hash's first 12 digits>`. */
    readonly folder: string;
    readonly bytes: number;
    readonly sha256: string;
    /** `purr.exe` or `purr`. */
    readonly executable: string;
    /** `<folder>/bin/<executable>`. */
    readonly command: string;
    readonly part: string;
    readonly unpacking: string;
    /** Whose fetch it is, of every engine's on the machine. */
    readonly lock: string;
    /** The first wait before asking again, which the others go by, and what silence ends an ask. */
    readonly waitMs: number;
    readonly silenceMs: number;
}
/** Fetches the purr into its folder; throws an Error whose message says why it wasn't, and what to do. */
export declare function fetchPurr(job: Job): Promise<void>;
//# sourceMappingURL=fetch.d.ts.map