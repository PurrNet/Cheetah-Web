import type { ViteDevServer, WebSocketClient } from "vite";
/** What purr web made a build of and with. */
export interface Building {
    readonly command: string;
    readonly source: string;
    readonly out: string;
    readonly packageArgs: readonly string[];
}
export declare class Edits {
    private readonly warn;
    private readonly machine;
    /** Every build of this run by its simulation's identity: what a match runs is one of them. */
    private readonly builds;
    private kept;
    private newest;
    private building;
    private queue;
    private readonly folder;
    private readonly always;
    constructor(purrFolder: string, warn: (text: string) => void);
    /** The project was built, and its pages hear of it next. */
    built(building: Building): void;
    /** Whether this dev server made a build of this simulation. */
    made(identity: string): boolean;
    serve(server: ViteDevServer, reload: (client: WebSocketClient) => void): void;
    private place;
    /** What the newest build has that the running one hasn't: null for nothing. Throws why a match can't take it. */
    private edit;
    /** The host's edit, built here over the sources of the build the match runs. */
    private make;
    /** Puts a build's files where pages start it from, whatever is built next. */
    private keep;
}
//# sourceMappingURL=edits.d.ts.map