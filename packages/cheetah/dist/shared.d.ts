import type { Game } from "./types.js";
/** @internal A command: its name in the game, its values in the order they're passed, and the texts of those that may be left out. */
export interface SharedCommand {
    readonly name: string;
    readonly values: readonly string[];
    readonly texts?: Readonly<Record<string, string>>;
}
/** @internal What the page has of the .purr files, each by its whole name (Duel.Player). */
export interface SharedInfo {
    /** The fields the page reads of each, and its commands by their names there. */
    readonly components: Readonly<Record<string, {
        readonly fields: readonly string[];
        readonly commands: Readonly<Record<string, SharedCommand>>;
    }>>;
    /** Their fields. */
    readonly events: Readonly<Record<string, readonly string[]>>;
    readonly enums: Readonly<Record<string, Readonly<Record<string, number>>>>;
    /** Makes a struct's fields as they start, or says which only the match works out. */
    readonly structs: Readonly<Record<string, (() => object) | string>>;
    /** Those for no entity. */
    readonly commands: Readonly<Record<string, SharedCommand>>;
    /** What only simulated code calls. */
    readonly functions: readonly string[];
}
/** @internal What @purrnet/vite's build ends game.js with, where the project has .purr files. */
export declare function bindShared(built: Game, info: SharedInfo): void;
//# sourceMappingURL=shared.d.ts.map