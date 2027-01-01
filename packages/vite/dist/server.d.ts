import { type ChildProcess } from "node:child_process";
/** Simulation settings override the production build's purr(...) options in vite.config. */
export interface BuildServerOptions {
    /** Project folder with `tsconfig.json`. */
    readonly root: string;
    /** Folder for the server executable and generated source. Default: `<root>/dist/server`. */
    readonly outDir?: string;
    /** The game's name. Default: the name in `package.json`, or `"game"`. */
    readonly title?: string;
    /** The match counts in the page's pixels, y down. Default: false, which is in meters, y up. */
    readonly pixels?: boolean;
    /** Match ticks per second. Default: 60. */
    readonly tickRate?: number;
    /** Most players in a match. Default: 16. */
    readonly maxPlayers?: number;
    /** Seconds a silent player stays in the match before the server drops them. Default: 5. */
    readonly timeout?: number;
    /** Seconds of collider history for lag compensation. `0` turns it off. */
    readonly maxRewind?: number;
    /** How clients keep up: `"rollback"`, `"delay"` or `"owned"`. Default: `"rollback"`. */
    readonly prediction?: "rollback" | "delay" | "owned";
    /** With `"rollback"`, how far from their own entities clients predict, in world units. Default: everything. */
    readonly predictionRange?: number;
    /** With `"rollback"`, players hear each other's inputs a little before the tick they're for. Default: true. */
    readonly earlyInputs?: boolean;
    /** Move the match to another player when the host leaves. */
    readonly hostMigration?: boolean;
    /** Give an entity's owner to its children too. Default: true. */
    readonly propagateOwnership?: boolean;
    /**
     * The module that checks who joins, like "./src/auth.ts". It runs in its own program beside the server.
     * Default: the `authenticator` in vite.config. `false` builds a server with no check.
     */
    readonly authenticator?: string | false;
    /** Path to `purr`. Default: `PURR_COMMAND`, the version this package downloads, or `PATH`. */
    readonly purr?: string;
    /** Build mode: `"debug"` (default), `"release"` (optimized, keeps symbols) or `"distribution"` (optimized and stripped). */
    readonly mode?: "debug" | "release" | "distribution";
    /**
     * The system the server runs on (default: this machine's). `"linux"` builds on any system, for x86-64 with
     * glibc 2.31 or newer (Ubuntu 20.04, Debian 11). `"windows"` and `"macos"` build only on that system.
     */
    readonly system?: "windows" | "linux" | "macos";
    /** Only write `<outDir>/source/game.purr`, without building the server. */
    readonly dryRun?: boolean;
}
/** What `buildDedicatedServer` made. */
export interface BuiltServer {
    /** Path to the server program. Give it to `spawnDedicatedServer`. */
    readonly executable: string;
    /** Path to the generated `game.purr`. */
    readonly purrFile: string;
    /** The folder it was built in. */
    readonly outDir: string;
    /** The module the server checks who joins with, "" for none. */
    readonly authenticator: string;
}
/** How a built server runs. */
export interface RunServerOptions {
    /** Path to the server built by `buildDedicatedServer`. */
    readonly executable: string;
    /** UDP port to listen on, from 1 to 65535. Default: 7777. */
    readonly port?: number;
    /**
     * Room label. The server gets its room code from PurrLay or `relay` and prints
     * `purr: server room <CODE>; join <CODE>/0 to request a match` on stderr.
     */
    readonly room?: string;
    /** PurrLay balancer (`https://...`) or relay (`ws://` or `wss://`), passed as `PURR_RELAY`. */
    readonly relay?: string;
    /** PurrLay project key, passed as `PURR_PROJECT_KEY`. */
    readonly projectKey?: string;
    /** Most players connected at once (`--max-connections`), from 1 to 65536. */
    readonly maxPlayers?: number;
    /** Most matches running at once (`--max-matches`), from 1 to 4096. */
    readonly maxMatches?: number;
    /** Let players create and join matches without signing in (`--anonymous`). Default: true, unless the server was built with an authenticator. */
    readonly anonymous?: boolean;
    /** Listen on UDP only, without opening a relay room (`--udp-only`). */
    readonly udpOnly?: boolean;
    /** Stop after `n` server updates (`--frames`). Needed with `PURR_HIDDEN=1`. */
    readonly frames?: number;
    /** Folder to record each match in, as `<run>-<match>.recording` (`--record-matches`). */
    readonly recordMatches?: string;
    /** Extra environment variables for the server. */
    readonly env?: Record<string, string>;
}
/** Builds a project's simulated TypeScript into a native dedicated server. */
export declare function buildDedicatedServer(options: BuildServerOptions): Promise<BuiltServer>;
/** Command line arguments for a dedicated server. `serverEnv` gives the relay and project key settings. */
export declare function serverArgs(options: RunServerOptions): string[];
/** Environment for a dedicated server: `process.env`, `relay` (`PURR_RELAY`), `projectKey` (`PURR_PROJECT_KEY`) and `env`. */
export declare function serverEnv(options: RunServerOptions): NodeJS.ProcessEnv;
/** Starts a built dedicated server with `stdio: "pipe"`. */
export declare function spawnDedicatedServer(options: RunServerOptions): ChildProcess;
//# sourceMappingURL=server.d.ts.map