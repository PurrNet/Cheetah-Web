/** The module's path, checked: what a game that names one has to be able to load, or it would let anyone in. */
export declare function authenticatorFile(named: unknown, root: string, where: string): string;
/** What the page's copy of the game's module (game.js) ends with, so the game it exports has the authenticator. */
export declare function namedInPage(file: string, root: string): string;
/** Whether a built server has a check of who joins beside it. */
export declare function hasAuthenticator(executable: string): boolean;
/**
 * Puts the module's check beside the built server: `<server>.auth/` (Node, and the module with what it imports as one
 * file) and `<server>.authenticator`, which the server starts it by. `purr`, which built the server, took an older
 * build's away, and tries this one. For a `linux` server built elsewhere it has Linux' own Node of this one's version.
 */
export declare function publishAuthenticator(executable: string, file: string, root: string, purr: string, linux: boolean): Promise<void>;
//# sourceMappingURL=authenticator.d.ts.map