import type { Game } from "./types.js";
interface Entry {
    method: string;
    name: string;
    args: string[];
    result: string;
}
/** Installed once per class before any page code calls it. See purr/native.h for the shared layout. */
export declare function bindNative(target: Function, game: Game, entries: Entry[]): Promise<void>;
export {};
//# sourceMappingURL=native.d.ts.map