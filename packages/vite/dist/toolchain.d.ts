/**
 * Which release file and version the package's own purr is read from: its own purr.json and package.json's version
 * unless a test names others (`file` null goes back to the package's own).
 */
export declare function useRelease(file: string | null, version?: string, retryMs?: number): void;
/** The purr to run, or a refusal that says how to get one. Waits for the package's own while it's fetched. */
export declare function findPurr(named: string | undefined, root: string): Promise<string>;
//# sourceMappingURL=toolchain.d.ts.map