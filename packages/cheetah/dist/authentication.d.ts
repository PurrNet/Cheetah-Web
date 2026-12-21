import type { PageExports } from "./simulation.js";
import type { Game } from "./types.js";
/** The result of checking a joining player: `AuthenticationResult.accept(account)` or `.deny("why")`. */
export declare class AuthenticationResult {
    /** True if the player can join. */
    readonly accepted: boolean;
    /** The player's account, or "" if they can't join. */
    readonly account: string;
    /** What the player is told, if they can't join. */
    readonly message: string;
    private constructor();
    /**
     * Lets the player in. `account` must be unique to the player and never change, like a login ID. A player who joins
     * again with the same account gets their place back while the slot is still theirs.
     */
    static accept(account: string): AuthenticationResult;
    /** Refuses the player and shows them `message`, up to 255 bytes. */
    static deny(message: string): AuthenticationResult;
}
/**
 * Checks who can join a match, like with a login token or a password. Export it from the module that
 * `purr({ authenticator: "./src/auth.ts" })` names in vite.config.ts. On each join, `getClientPayload` runs on the
 * joining page, then `validateClientPayload` on the host. The player is in the match only once it accepts. With a
 * dedicated server, the check runs in Node without a page (`import.meta.env.SSR` is true there).
 *
 * `T` is what the joining page sends as JSON, up to 4,096 bytes: text, a number, or an object of those.
 */
export declare abstract class MatchAuthenticator<T = string> {
    /** Runs on the joining page. Returns proof of who the player is. Throw to cancel the join. The player is told the error's message. */
    abstract getClientPayload(): T | Promise<T>;
    /**
     * Runs on the host, for up to 30 seconds. Checks `payload` and returns who sent it. Don't trust anything in it, not
     * even its type, until you've checked it.
     */
    abstract validateClientPayload(payload: T): AuthenticationResult | Promise<AuthenticationResult>;
}
/** @internal What a game's module says of its authenticator, where the build put one there (@purrnet/vite). */
export declare function nameAuthenticator(game: Game, module: Record<string, unknown>, file: string): void;
/** @internal A build put in a running one's place checks who joins as that one did: one from elsewhere than the project's
 * own game.js, the host's edit built here, names no authenticator. */
export declare function keepAuthenticator(from: Game, to: Game): void;
/** @internal The game's authenticator, made, or null for a game that names none. */
export declare function namedAuthenticator(game: Game): MatchAuthenticator<unknown> | null;
/** @internal The class a module exports that checks who joins, made: `file` is the module's, as the settings name it. */
export declare function authenticatorOf(module: Record<string, unknown>, file: string): MatchAuthenticator<unknown>;
/** @internal What a player reads whose check broke: what broke is the host's to read, in its console. */
export declare const BROKE = "The host couldn't check this player. Try again.";
/** @internal Runs a check, whatever the class does: what came of it, or `broke`. */
export declare function validated(authenticator: MatchAuthenticator<unknown>, payload: string, broke: string): Promise<AuthenticationResult>;
/** The program's side of it, as the page reaches it. */
type Running = {
    readonly exports: () => PageExports | null;
    readonly memory: () => WebAssembly.Memory | null;
};
/** @internal A running game's: what the match asks, answered. */
export declare class Authentication {
    private readonly authenticator;
    private readonly page;
    private readonly answers;
    private proof;
    constructor(authenticator: MatchAuthenticator<unknown>, page: Running);
    /** After the game's frame: what it asks now, and the answers that came. */
    frame(): void;
    private prove;
    private check;
    /** Text as the program takes it: its bytes in the program's memory, and a 0 after. */
    private handed;
}
export {};
//# sourceMappingURL=authentication.d.ts.map