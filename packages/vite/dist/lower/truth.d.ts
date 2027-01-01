import type { PType } from "./model.js";
/** Whether JavaScript may take a `type` for false though it is there: a number, a text, a boolean, an enum's value. */
export declare function isAsked(type: PType): boolean;
/** Whether a change of a `type` reaches it by any name it has: a list, a Map, an object. The match has one at each place. */
export declare function isKept(type: PType): boolean;
/** What is given on where JavaScript takes it for true (`purrSome`), and where it takes it for false (`purrNo`). */
export declare const TRUTH_SUPPORT: Readonly<Record<string, readonly string[]>>;
//# sourceMappingURL=truth.d.ts.map