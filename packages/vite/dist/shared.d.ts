import ts from "@typescript/typescript6";
import { type Read } from "./output.js";
import { type PType } from "./lower/model.js";
interface Slot {
    name: string;
    type: string;
    default?: boolean;
    local?: boolean;
}
/** One of `purr schedule --bindings-typescript`. `called`: its name in TypeScript, of what TypeScript is told of. */
interface Declaration {
    kind: string;
    name: string;
    called?: string;
    file: string;
    line: number;
    column: number;
    fields?: Slot[];
    params?: Slot[];
    result?: string;
}
interface Outline {
    declarations: Declaration[];
    files: {
        path: string;
        text: string;
    }[];
}
interface Helper {
    name: string;
    result: PType;
    params: PType[];
    required: number;
}
/** Purr's values that a page has no class for: plain objects there, of these fields, in the order Purr makes one of them. */
export declare const objects: Readonly<Record<string, readonly [fields: string, of: PType]>>;
export declare class Shared {
    readonly file: string;
    readonly key: string;
    readonly packageArgs: string[];
    readonly namespaces: Map<string, Declaration>;
    readonly types: Map<string, PType>;
    readonly fields: Map<string, PType>;
    readonly helpers: Map<string, Helper>;
    readonly enums: Set<string>;
    /** The components among `types`: the match's own, which a worker can't take. */
    readonly components: Set<string>;
    readonly text: string;
    constructor(file?: string, outline?: Outline, key?: string, packageArgs?: string[]);
    /** The library's type that one of the page's is, by its name, or by its fields where the page has a plain object. */
    typeOf(checker: ts.TypeChecker, type: ts.Type | undefined): PType | undefined;
    conflict(program: ts.Program): (Declaration & {
        message: string;
    }) | undefined;
    name(checker: ts.TypeChecker, symbol: ts.Symbol | undefined): string;
}
export declare const sharedFile: (root: string) => string;
export declare function editorShared(root: string): Shared;
/** `watch` is told of what purr read of the project's packages, wherever they are. */
export declare function prepareShared(root: string, generated: string, out: string, find: () => Promise<string>, previous?: Shared, watch?: (packages: readonly Read[]) => void): Promise<Shared>;
export {};
//# sourceMappingURL=shared.d.ts.map