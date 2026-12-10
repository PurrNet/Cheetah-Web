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
    /** What to do where the fetch can't be made to work: said after every failure. */
    readonly otherwise: string;
    readonly retryMs: number;
}
/** Fetches the purr into its folder; throws an Error whose message says why it wasn't, and what to do. */
export declare function fetchPurr(job: Job): Promise<void>;
//# sourceMappingURL=fetch.d.ts.map