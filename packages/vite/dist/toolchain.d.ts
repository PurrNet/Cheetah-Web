/**
 * Which release file and version the package's own purr is read from: its own purr.json and package.json's version
 * unless a test names others (`file` null goes back to the package's own).
 */
export declare function useRelease(file: string | null, version?: string, waitMs?: number, silenceMs?: number): void;
/**
 * The purr to run, or a refusal that says how to get one. Waits for the package's own while it's fetched.
 * `setting` is vite.config's, and `given` this one build's.
 */
export declare function findPurr(setting: string | undefined, root: string, given?: string): Promise<string>;
/** Older installations print this before listing the commands they know. Keep game errors on their usual path. */
export declare function webCommandError(command: string, output: string): string | null;
export declare function packageVersion(): string;
//# sourceMappingURL=toolchain.d.ts.map