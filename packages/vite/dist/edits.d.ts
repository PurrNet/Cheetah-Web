import type { ViteDevServer, WebSocketClient } from "vite";
/** What purr web makes a build of and with. */
export interface Building {
    readonly command: string;
    readonly source: string;
    readonly out: string;
    readonly packageArgs: readonly string[];
}
export declare class Edits {
    private readonly purrFolder;
    private readonly warn;
    /** The simulations this dev server built. */
    private readonly made;
    private readonly pages;
    private readonly names;
    /** Where the builds are that a page was told to load, by their simulation. */
    private readonly folders;
    private count;
    private tool;
    private command;
    /** The line that says where the last build is. */
    private last;
    private reload;
    constructor(purrFolder: string, warn: (text: string) => void);
    /** The project was built, by this process or by its last one, and its pages hear of it next. */
    built({ command, source, out, packageArgs }: Building): void;
    /** Whether this dev server made a build of this simulation. */
    knows(simulation: string): boolean;
    serve(server: ViteDevServer, reload: (client: WebSocketClient) => void): void;
    /** Ends the tool and the build it is at. It has let go of the project's folder once this is done. */
    close(): Promise<void>;
    /** What the tool calls a page's match. */
    private nameOf;
    private tell;
    private start;
    private heard;
}
/** The simulation of a build, which its game.js says: "" where it doesn't. */
export declare function simulationOf(js: string): string;
//# sourceMappingURL=edits.d.ts.map