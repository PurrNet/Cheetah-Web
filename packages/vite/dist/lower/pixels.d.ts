import type { Classes } from "./classes.js";
import { type Problem } from "./model.js";
/** The match's settings of it. Its y goes down, so it isn't right-handed as a page's other matches are. */
export declare const PIXELS_SETTINGS: readonly string[];
/** Adds to `fields`, each `name = value`, what `component` has of its own in a match that counts in pixels. */
export declare function pixelsDefaults(component: string, fields: string[]): void;
/** What the 2D physics is told, before anything of the game's own: a game's `Physics2D.gravity = ...` comes after it. */
export declare const PIXELS_PHYSICS: readonly string[];
/** Why a game can't count in pixels: what it uses is 3D's. */
export declare function pixelsRefused(classes: Classes): Problem | null;
//# sourceMappingURL=pixels.d.ts.map