/** A build machine's own credential, from the project's Relay page. */
export declare const PUBLISHER = "PURR_CONSENSUS_PUBLISHER_TOKEN";
/** Where the account's key is kept: PurrNet's folder in this user's config folder, outside every project. */
export declare function accountFile(): string;
/** The account's key, "" when signed out. */
export declare function account(): string;
/** A build of a game, as its rooms' project knows it. */
export interface GameBuild {
    readonly project: string;
    /** The simulation's identity, 64 hex digits. */
    readonly build: string;
    readonly players: number;
}
/** Registers a build with its project. "" or why it isn't registered, with what to do; `signIn` says how to sign in. */
export declare function register(game: GameBuild, signIn: () => string | Promise<string>, publisher?: string): Promise<string>;
/**
 * Signing in from a dev server, which opens no browser by itself: a link to purrnet.dev, whose page hands the account's
 * key to a listener on this machine once the person signed in there. One link at a time, which lasts ten minutes.
 */
export declare class SignIn {
    private server;
    private link;
    /** The link to open; `done` hears that it worked, or why the key couldn't be kept. */
    open(done: (problem: string) => void): Promise<string>;
    close(): void;
    private listen;
}
//# sourceMappingURL=consensus.d.ts.map