import ts from "@typescript/typescript6";
import type { PType } from "./model.js";
/** The place that `n` itself writes: an assignment's, or that of a `++` or a `--`. */
export declare function writes(n: ts.Node): ts.Expression | null;
/** Whether a part of `node` writes a place, so that working it out twice isn't the same as once. */
export declare function writesIn(node: ts.Node): boolean;
/** The kinds of values an assignment in a line gives on: those that are copied whole wherever they go, in TypeScript as in the match. */
export declare const VALUES: ReadonlySet<PType["k"]>;
/** Functions of an assignment in a line, whose place Purr finds before it works out the value, as JavaScript does. */
export declare const WRITES_SUPPORT: Readonly<Record<string, readonly string[]>>;
/** The function that sets a field of another entity's component, and gives what it set. */
export declare function setsField(name: string, component: string, field: string, type: string): string[];
/** ...a field of this entity's own component, or of a plain class's object in one of its methods. */
export declare function setsOwnField(name: string, of: string, field: string, type: string): string[];
//# sourceMappingURL=effects.d.ts.map