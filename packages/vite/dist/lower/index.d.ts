import { Shared } from "../shared.js";
import { type Problem } from "./model.js";
import { type Origin } from "./out.js";
export type { Origin } from "./out.js";
export type { Problem } from "./model.js";
/** The game's settings (Purr's `settings`): the title always, the rest where the project says them. */
export interface Settings {
    readonly title: string;
    /** Ticks a second (60 when left out). */
    readonly tickRate?: number;
    /** Players a match takes (16 when left out). */
    readonly maxPlayers?: number;
    /** Lag-compensation collider history window in seconds (`0` disables history). */
    readonly maxRewind?: number;
    /** Hand the match over to another peer when the host leaves. */
    readonly hostMigration?: boolean;
}
/** What the page's bundle keeps of a simulated class or defined entity, and what it's bound to in the game's module. */
export interface Binding {
    readonly name: string;
    readonly kind: "simulated" | "input" | "event" | "entity";
    /** Where the class or entity declaration ends in its file: the binding's call goes after the file. */
    readonly end: number;
    /** The parts of the file the bundle leaves out (the match's fields, simulated methods, the marks), as spaces. */
    readonly blank: readonly {
        readonly start: number;
        readonly end: number;
    }[];
    /** Each field of the match's, TypeScript's name to Purr's (a Purr keyword gets a _), and so on below. */
    readonly fields: Readonly<Record<string, string>>;
    readonly staticFields: Readonly<Record<string, string>>;
    readonly commands: readonly {
        readonly name: string;
        readonly purr: string;
        readonly values: Readonly<Record<string, string>>;
    }[];
    readonly views: readonly string[];
    readonly staticViews: readonly {
        readonly method: string;
        readonly components: readonly string[];
    }[];
    /** Its `@on(...) @local` / `@onChanged(...) @local` methods: the event's name in Purr, the method's, whether it's static, and @verified. */
    readonly heard: readonly {
        readonly event: string;
        readonly method: string;
        readonly isStatic: boolean;
        readonly components?: readonly string[];
        readonly eventParam?: boolean;
        readonly verified: boolean;
        readonly changedParams?: 0 | 1 | 2;
    }[];
    /** Its `View(() => ...)`s: each the simulated method it's written in, its lambda, and what the lambda reads. */
    readonly shown: readonly {
        readonly event: string;
        readonly method: string;
        readonly isStatic: boolean;
        readonly verified: boolean;
        /** The simulated method's place, and the lambda's in it. */
        readonly in: {
            readonly start: number;
            readonly end: number;
        };
        readonly arrow: {
            readonly start: number;
            readonly end: number;
        };
        readonly reads: readonly {
            readonly start: number;
            readonly end: number;
            readonly text: string;
        }[];
    }[];
    /** For `kind === "entity"` (`defineEntity`): its named slots and component views. */
    readonly slots?: readonly {
        readonly key: string;
        readonly kind: "simulated" | "component";
        readonly simulated?: string;
        readonly componentName?: string;
        readonly body?: "3d" | "2d";
    }[];
    readonly entityViews?: readonly {
        readonly simulated: string;
        readonly names: readonly string[];
    }[];
}
export interface Lowered {
    /** The game, as Purr. */
    readonly purr: string;
    /** Binary asset files to write beside `game.purr` (e.g. `clips/*.clip` sampled from GLB/glTF). */
    readonly assets: ReadonlyMap<string, Uint8Array>;
    readonly assetSources: readonly string[];
    /** Built-in Purr packages needed by this game (e.g. `["box3d"]` or `["box2d"]`). */
    readonly packages: readonly string[];
    /** Where each of its lines came from: `origins[line - 1]`. */
    readonly origins: readonly (Origin | null)[];
    readonly problems: readonly Problem[];
    /** Each file's simulated classes and defined entities, by the file's path as TypeScript has it. */
    readonly files: ReadonlyMap<string, readonly Binding[]>;
    /** The text of each file of `files`, as it was lowered: positions in `files` are of it. */
    readonly texts: ReadonlyMap<string, string>;
    /** The program had no simulated class or defined entity. */
    readonly empty: boolean;
}
/** Lowers a project's simulated TypeScript, again and again as it changes: TypeScript keeps what didn't change. */
export declare class Frontend {
    private program;
    private readonly root;
    /** `root`: the project's folder, where its tsconfig.json is. */
    constructor(root: string);
    lower(settings: Settings, shared?: Shared): Lowered;
}
/** Both the page and the native server need every clip referenced by the lowered program. */
export declare function writeAssets(folder: string, lowered: Lowered): boolean;
//# sourceMappingURL=index.d.ts.map