/** A build machine's own credential, from the project's Relay page. */
export declare const PUBLISHER = "PURR_CONSENSUS_PUBLISHER_TOKEN";
/** purrnet.dev, or a test's own. */
export declare function site(): string;
/** PurrNet's folder in this user's config folder, outside every project. */
export declare function configFolder(): string;
/** Where the account's key is kept. */
export declare function accountFile(): string;
/** The account's key, "" when signed out. */
export declare function account(): string;
/** What `purr register` answers: "" and "" once the build is registered, or a word of its own list and what to do. */
export interface Answer {
    readonly word: string;
    readonly why: string;
}
/**
 * Registers a build, `what` naming it and its project as `purr register` takes them, by the purr that built it: every
 * engine's builds are registered by the same code. purr is handed the account's key on its input, where no other program
 * of the machine reads it, or with `publisher` takes the publisher token out of the environment itself.
 */
export declare function register(purr: string, what: readonly string[], root: string, publisher?: boolean): Promise<Answer>;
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