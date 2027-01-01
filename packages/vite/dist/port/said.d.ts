import type { Port } from "./index.js";
/** 0 nothing to do, 3 all of it ported, 4 something left. */
export declare function codeOf(port: Port): number;
/** What `purr port` prints. */
export declare function say(port: Port): string;
/** The same as data. `more`: what the command adds to it. */
export declare function json(port: Port, more: Readonly<Record<string, unknown>>): string;
/** A unified diff of two texts by their lines, three around each change. */
export declare function diff(before: string, after: string, path: string): string[];
//# sourceMappingURL=said.d.ts.map