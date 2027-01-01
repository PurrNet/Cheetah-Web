import ts from "@typescript/typescript6";
import { type Read } from "./output.js";
import { type PType } from "./lower/model.js";
/**
 * `as`: its type in TypeScript, of what TypeScript is told of. `text`: a text's default. `start`: what a struct's field
 * starts as where its type starts as another, null for one that only the match works out.
 */
interface Slot {
    name: string;
    type: string;
    as?: string;
    default?: boolean;
    local?: boolean;
    text?: string;
    start?: Start | null;
}
type Start = number | boolean | string | number[];
/**
 * One of `purr schedule --bindings-typescript`. `called`: its name in TypeScript, of what TypeScript is told of. `members`:
 * a component's commands by their names there, or an enum's, whose numbers `values` has. `perEntity`: a command for one.
 */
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
    members?: Record<string, string> | string[];
    values?: number[];
    perEntity?: boolean;
}
/** What TypeScript can't have of them: `name`, as it would write it (Combat.hurt), why, and what to do. */
interface Without {
    name: string;
    says: string;
    fix: string;
    file: string;
    line: number;
    column: number;
}
interface Outline {
    declarations: Declaration[];
    without?: Without[];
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
    /** The structs, enums and components, by their whole names. */
    readonly types: Map<string, PType>;
    readonly fields: Map<string, PType>;
    /** The functions, by their names in TypeScript (Combat.calculateDamage). */
    readonly helpers: Map<string, Helper>;
    /** The commands for no entity, by theirs (Duel.restart). */
    readonly commands: Map<string, Helper>;
    /** The events, by their whole names, each with its fields. */
    readonly events: Map<string, readonly (readonly [name: string, type: PType])[]>;
    readonly enums: Set<string>;
    private readonly declarations;
    /** The components among `types`: the match's own, which a worker can't take. */
    readonly components: Set<string>;
    /** What TypeScript can't have of the files, by its name there (Combat.hurt): why, and what to do. */
    readonly without: Map<string, string>;
    readonly text: string;
    constructor(file?: string, outline?: Outline, key?: string, packageArgs?: string[]);
    /** Whether a file of the page's may name one of the namespaces. */
    named(text: string): boolean;
    private names;
    /**
     * The JavaScript that gives the page each of them (bindShared in @purrnet/cheetah), for the end of game.js, whose `game`
     * it's of. "" for none.
     */
    page(): string;
    /** Which of a struct's fields starts as only the match works out, or in which of its structs one does; "" for none. */
    private unsaid;
    /** A struct's fields as they start, those TypeScript can't have among them: the match takes a struct whole. */
    private made;
    private started;
    /** What to say of each name in a file that the .purr files have and TypeScript can't: TypeScript finds nothing by it. */
    refusals(checker: ts.TypeChecker, file: ts.SourceFile): {
        node: ts.Node;
        message: string;
    }[];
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