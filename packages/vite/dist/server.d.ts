import { type ChildProcess } from "node:child_process";
export interface BuildServerOptions {
    /** Project root folder containing `tsconfig.json`. */
    readonly root: string;
    /** Output directory for the server executable and lowered source (default: `<root>/dist/server`). */
    readonly outDir?: string;
    /** Game title written into Purr `settings` (default: `package.json`'s name, or `"game"`). */
    readonly title?: string;
    /** Match ticks per second (60 when omitted). */
    readonly tickRate?: number;
    /** Players a match takes (16 when omitted). */
    readonly maxPlayers?: number;
    /** Lag-compensation collider history window in seconds (`0` disables history). */
    readonly maxRewind?: number;
    /** Hand the match over to another peer when the host leaves. */
    readonly hostMigration?: boolean;
    /** Explicit path to the `purr` executable (otherwise `PURR_COMMAND`, package toolchain, or `PATH`). */
    readonly purr?: string;
    /**
     * Build mode: `"debug"` (default, matches `vite dev`), `"release"` (optimized, symbols kept),
     * or `"distribution"` (optimized and stripped; matches `vite build`).
     */
    readonly mode?: "debug" | "release" | "distribution";
    /** When true, lowers TypeScript to `<outDir>/source/game.purr` without invoking `purr build`. */
    readonly dryRun?: boolean;
}
export interface BuiltServer {
    readonly executable: string;
    readonly purrFile: string;
    readonly packages: readonly string[];
    readonly outDir: string;
}
export interface RunServerOptions {
    /** Path to the built dedicated server executable. */
    readonly executable: string;
    /** UDP port the dedicated server listens on (1–65535; server default: 7777). */
    readonly port?: number;
    /**
     * Optional room label. The dedicated server allocates its live room code through PurrLay / `PURR_RELAY`
     * and prints `purr: server room <CODE>; join <CODE>/0 to request a match` on stderr.
     */
    readonly room?: string;
    /** PurrLay balancer (`https://...`) or signaling relay (`ws://`/`wss://`), passed as `PURR_RELAY`. */
    readonly relay?: string;
    /** PurrLay project key, passed as `PURR_PROJECT_KEY`. */
    readonly projectKey?: string;
    /** Maximum concurrent player connections (`--max-connections`, 1–65536). */
    readonly maxPlayers?: number;
    /** Maximum concurrent matches hosted by this process (`--max-matches`, 1–4096). */
    readonly maxMatches?: number;
    /** Allow anonymous match creation and joins (`--anonymous`, default: true). */
    readonly anonymous?: boolean;
    /** Listen on UDP only without opening a relay room (`--udp-only`). */
    readonly udpOnly?: boolean;
    /** Bound the server loop to `n` updates (`--frames`, required when `PURR_HIDDEN=1`). */
    readonly frames?: number;
    /** Directory where each match is recorded as `<run>-<match>.recording` (`--record-matches`). */
    readonly recordMatches?: string;
    /** Additional environment variables merged into the spawned process environment. */
    readonly env?: Record<string, string>;
}
/**
 * Lowers a project's simulated TypeScript and builds a native dedicated server executable with
 * `purr build --server --embedded-clients`.
 */
export declare function buildDedicatedServer(options: BuildServerOptions): Promise<BuiltServer>;
/**
 * Builds the CLI arguments for Purr's native dedicated server (`platform/src/serve.c`).
 * Relay and project key settings are passed through `serverEnv` (`PURR_RELAY`, `PURR_PROJECT_KEY`).
 */
export declare function serverArgs(options: RunServerOptions): string[];
/**
 * Builds the environment for spawning Purr's dedicated server, inheriting `process.env`
 * (including `PURR_HIDDEN`) and applying `relay` (`PURR_RELAY`), `projectKey` (`PURR_PROJECT_KEY`),
 * and any custom `env` overrides.
 */
export declare function serverEnv(options: RunServerOptions): NodeJS.ProcessEnv;
/**
 * Spawns a built dedicated server with `stdio: "pipe"`, clean `PURR_HIDDEN` inheritance,
 * and `PURR_RELAY` / `PURR_PROJECT_KEY` forwarded via environment variables.
 */
export declare function spawnDedicatedServer(options: RunServerOptions): ChildProcess;
//# sourceMappingURL=server.d.ts.map