import type { Plugin } from "vite";
export { buildDedicatedServer, serverArgs, serverEnv, spawnDedicatedServer, type BuildServerOptions, type BuiltServer, type RunServerOptions, } from "./server.js";
export interface PurrOptions {
    /** Where purr web writes the module the page imports, from the project's root: "src/game" when left out. */
    readonly out?: string;
    /**
     * How the game's code is built: "debug" (the dev server's, which says the most when something's wrong), "release"
     * (optimized, its names kept) or "distribution" (`vite build`'s: optimized, as small as it gets).
     */
    readonly mode?: "debug" | "release" | "distribution";
    /** The purr that builds it, where it isn't the one this package fetches (a checkout's, a build server's). */
    readonly purr?: string;
    /** The game's name: the project's package.json's name when left out. */
    readonly title?: string;
    /** The match's ticks a second: 60 when left out. */
    readonly tickRate?: number;
    /** The players a match takes: 16 when left out. */
    readonly maxPlayers?: number;
    /** Lag-compensation collider history window in seconds (`0` disables history). */
    readonly maxRewind?: number;
    /** Hand the match over to another peer when the host leaves (requires a room/signaling transport; incompatible with state hiding). */
    readonly hostMigration?: boolean;
}
export default function purr(options?: PurrOptions): Plugin;
//# sourceMappingURL=index.d.ts.map