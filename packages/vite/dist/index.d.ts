import type { Plugin } from "vite";
export { buildDedicatedServer, serverArgs, serverEnv, spawnDedicatedServer, type BuildServerOptions, type BuiltServer, type RunServerOptions, } from "./server.js";
/** What the `purr(...)` plugin takes in vite.config. */
export interface PurrOptions {
    /** Folder for the generated module the page imports, relative to the project root. Default: "src/game". */
    readonly out?: string;
    /**
     * Build mode: "debug" (the dev server's default), "release" (optimized, keeps names) or "distribution" (`vite build`'s
     * default, optimized and smallest).
     */
    readonly mode?: "debug" | "release" | "distribution";
    /** Path to purr, to use one other than the version this package downloads. */
    readonly purr?: string;
    /** The game's name. Default: the name in package.json. */
    readonly title?: string;
    /**
     * The match counts in the page's pixels, y down, as Phaser and PixiJS do: a sprite's place on the page is its place in
     * the match, and a meter is 100 pixels to `Physics2D`. For 2D games. Default: false, which is in meters, y up.
     */
    readonly pixels?: boolean;
    /** Match ticks per second. Default: 60. */
    readonly tickRate?: number;
    /** Most players in a match. Default: 16. */
    readonly maxPlayers?: number;
    /** Seconds a silent player stays in the match before they're dropped, and that players wait for a silent host. Default: 5. */
    readonly timeout?: number;
    /**
     * How a player who joins a Consensus match under way gets its state. `"checked"`: their page plays every tick since
     * the start itself, so a cheater can't give them a false one, and takes a player's copy only if that would take longer
     * than `lateJoinLimit`. `"always-checked"` never takes a copy, however long the join takes. `"never-checked"` takes one
     * right away, for the fastest joins. `Simulation.load({ lateJoiners })` overrides it. Default: `"checked"`.
     */
    readonly lateJoiners?: "checked" | "always-checked" | "never-checked";
    /** With `lateJoiners: "checked"`, how many seconds playing the match from its start may take, from 1 to 3600. Default: 20. */
    readonly lateJoinLimit?: number;
    /** Seconds of collider history for lag compensation. `0` turns it off. */
    readonly maxRewind?: number;
    /**
     * How clients keep up. `"rollback"` guesses other players' inputs and runs ticks again when a guess was wrong,
     * `"delay"` never guesses and delays input until it reaches the host in time, and `"owned"` predicts what this
     * player owns (and its children) and shows everything else from the host's confirmed ticks. Default: `"rollback"`.
     */
    readonly prediction?: "rollback" | "delay" | "owned";
    /**
     * With `prediction: "rollback"`, how far from this player's entities a client predicts, in world units. Entities
     * farther away show their last confirmed state. Default: everything is predicted.
     */
    readonly predictionRange?: number;
    /**
     * With `prediction: "rollback"`, players hear each other's inputs a little before the tick they're for, as they reach
     * the host or the relay. Clients then guess less and other players look more up to date. `false` turns it off, for a
     * game where a changed client that sees an input a moment early would be unfair. Default: true.
     */
    readonly earlyInputs?: boolean;
    /** Move the match to another player when the host leaves. Needs PurrLay or a relay, and can't be used with hidden state. */
    readonly hostMigration?: boolean;
    /** Give an entity's owner to its children too, and take it from them with it. `false` leaves each child's its own. Default: true. */
    readonly propagateOwnership?: boolean;
    /**
     * The module that checks who joins, like "./src/auth.ts". It exports a class that extends `MatchAuthenticator`.
     * Without it, anyone can join. Dedicated servers built with purr-server use the same one.
     */
    readonly authenticator?: string;
    /**
     * Sends PurrNet anonymous usage data, such as Cheetah's version and how many players a match has. Never names, room
     * codes or anything a player types. The built game sends it too. Default: true.
     */
    readonly telemetry?: boolean;
}
/** The Vite plugin: builds the project's simulated classes into the game as you save, and for `vite build`. */
export default function purr(options?: PurrOptions): Plugin;
//# sourceMappingURL=index.d.ts.map