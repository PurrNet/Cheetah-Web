import ts from "@typescript/typescript6";
import { type PType } from "./lower/model.js";
interface Slot {
    name: string;
    type: string;
    mut?: boolean;
    default?: boolean;
    line?: number;
    column?: number;
}
interface Declaration {
    kind: string;
    name: string;
    file: string;
    line: number;
    column: number;
    fields?: Slot[];
    members?: string[];
    params?: Slot[];
    result?: string;
    async?: boolean;
    fails?: boolean;
    generic?: boolean;
    methods?: string[];
    values?: number[];
}
interface Helper {
    name: string;
    result: PType;
    params: PType[];
    required: number;
}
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
    constructor(file?: string, declarations?: Declaration[], key?: string, packageArgs?: string[]);
    conflict(program: ts.Program): (Declaration & {
        message: string;
    }) | undefined;
    name(checker: ts.TypeChecker, symbol: ts.Symbol | undefined): string;
}
export declare const sharedFile: (root: string) => string;
export declare function editorShared(root: string): Shared;
export declare function projectPaths(text: string, root: string, generated: string): string;
export declare function prepareShared(root: string, generated: string, out: string, command?: string, previous?: Shared, watch?: (dirs: string[]) => void): Promise<Shared>;
export {};
//# sourceMappingURL=shared.d.ts.map