import ts from "@typescript/typescript6";
import { Shared } from "../shared.js";
import { type Problem } from "./model.js";
import { type Load } from "./loads.js";
import { type Lock } from "./locks.js";
import { type Origin } from "./out.js";
import { type Unset } from "./unset.js";
import { type PacketBinding } from "./packets.js";
export { originAt, type Origin } from "./out.js";
export type { Problem } from "./model.js";
export { holdsSimulated, mayHoldSimulated } from "./classes.js";
export { bindPacket, holdsPacket, packagedPackets, PACKET_TEXT, type PacketBinding, type PacketShape } from "./packets.js";
/** The game's settings (Purr's `settings`): the title always, the rest where the project says them. */
export interface Settings {
    readonly title: string;
    /** The match counts in the page's pixels, y down (in meters, y up, when left out). */
    readonly pixels?: boolean;
    /** Ticks a second (60 when left out). */
    readonly tickRate?: number;
    /** Players a match takes (16 when left out). */
    readonly maxPlayers?: number;
    /** Seconds a silent player stays in the match (5 when left out). */
    readonly timeout?: number;
    /** How players join a Consensus match under way ("checked" when left out). */
    readonly lateJoiners?: "checked" | "always-checked" | "never-checked";
    /** With "checked", the seconds that may take (20 when left out). */
    readonly lateJoinLimit?: number;
    /** Lag-compensation collider history window in seconds (`0` disables history). */
    readonly maxRewind?: number;
    /** How clients keep up ("rollback" when left out). */
    readonly prediction?: "rollback" | "delay" | "owned";
    /** How far from their player's entities clients predict, in world units (everything when left out). */
    readonly predictionRange?: number;
    /** Whether players hear each other's inputs before their ticks (true when left out). */
    readonly earlyInputs?: boolean;
    /** Hand the match over to another peer when the host leaves. */
    readonly hostMigration?: boolean;
    /** Whether an entity's owner is given to its children too (true when left out). */
    readonly propagateOwnership?: boolean;
}
/** A component a method of the page's asks for: its name, or for a collider that is a part of the entity the one that keeps it too. */
export type Asked = string | {
    readonly part: string;
    readonly of: string;
};
/** What the page's bundle keeps of a simulated class or defined entity, and what it's bound to in the game's module. */
export interface Binding {
    readonly name: string;
    /** `plain`: a class of the page's too, whose objects the match keeps (Machine): what the page reads of one has its methods. `packet`: one the page sends others' pages. `constant`: one of the page's that the match reads. */
    readonly kind: "simulated" | "input" | "event" | "entity" | "console" | "plain" | "packet" | "constant";
    readonly locals?: {
        start: number;
        end: number;
        body: number;
        name: string;
        isStatic: boolean;
        args: {
            name: string;
            type: string;
            values?: Record<string, number | string>;
        }[];
    }[];
    /** Where the class or entity declaration ends in its file: the binding's call goes after the file. */
    readonly end: number;
    /** The parts of the file the bundle leaves out (the match's fields, simulated methods, the marks), as spaces. */
    readonly blank: readonly {
        readonly start: number;
        readonly end: number;
    }[];
    /** Its `#` names, and what the page has them by (accessors.ts): what the match keeps, it keeps by a name. */
    readonly renamed?: readonly {
        readonly start: number;
        readonly end: number;
        readonly text: string;
    }[];
    /** Its getters and setters that the page hasn't, as they do what only the match can. */
    readonly hidden?: readonly {
        readonly name: string;
        readonly isStatic: boolean;
        readonly get: boolean;
        readonly set: boolean;
    }[];
    /** Each field of the match's, TypeScript's name to Purr's (a Purr keyword gets a _), and so on below. */
    readonly fields: Readonly<Record<string, string>>;
    readonly staticFields: Readonly<Record<string, string>>;
    readonly commands: readonly {
        readonly dev?: boolean;
        readonly name: string;
        readonly purr: string;
        readonly values: Readonly<Record<string, string>>;
    }[];
    readonly views: readonly string[];
    /** `waits`: an `async` one, not called again for an entity while its last call there waits. */
    readonly staticViews: readonly {
        readonly method: string;
        readonly components: readonly Asked[];
        readonly waits?: true;
    }[];
    /** Its own `@view async` methods: each isn't called again for an object while its last call there waits. */
    readonly waits: readonly string[];
    /** Synchronous entry points. A plain class keeps all of its other members on the page. */
    readonly natives?: readonly {
        method: string;
        name: string;
        args: string[];
        result: string;
    }[];
    readonly nativeOnly?: boolean;
    /**
     * Its `@worker`s: the static method, the worker's name in the game, its values, TypeScript's name to Purr's, in
     * order, those a call may leave out (`loose`), and the priority `@worker({ priority })` gives its calls where that isn't normal.
     */
    readonly workers: readonly {
        readonly method: string;
        readonly worker: string;
        readonly values: Readonly<Record<string, string>>;
        readonly loose?: readonly string[];
        readonly priority?: "urgent" | "background";
    }[];
    /** Its `@on(...) @local` / `@onChanged(...) @local` methods: the event's name in Purr, the method's, whether it's static, and @verified. */
    readonly heard: readonly {
        readonly event: string;
        readonly method: string;
        readonly isStatic: boolean;
        readonly components?: readonly Asked[];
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
    /** Its `@viewCall` methods: each one's event, its name, and how many values a call hands it. */
    readonly called: readonly {
        readonly event: string;
        readonly method: string;
        readonly isStatic: boolean;
        readonly verified: boolean;
        readonly args: number;
    }[];
    /** For `kind === "entity"` (`defineEntity`): its named slots and component views. */
    readonly slots?: readonly {
        readonly key: string;
        readonly kind: "simulated" | "component";
        readonly simulated?: string;
        readonly componentName?: string;
        /** For a collider that is an entity of its own (a wheel, a second one of a kind): the component that keeps it, null where none does. */
        readonly part?: string | null;
    }[];
    readonly entityViews?: readonly {
        readonly simulated: string;
        readonly names: readonly string[];
    }[];
    /** The files of the plain classes with methods that the page may read objects of here: loaded with it, as nothing else on the page may name them. */
    readonly plain?: readonly string[];
    /** For `kind === "plain"`, a class of a family: the struct the match keeps one as. */
    readonly family?: string;
    /** For `kind === "packet"`: its name to other machines and its fields. None for one that others extend. */
    readonly packet?: PacketBinding;
    /** For `kind === "constant"`: what of it no line may change. */
    readonly lock?: Lock;
}
export interface Lowered {
    /** The game, as Purr. */
    readonly purr: string;
    /** Binary asset files to write beside `game.purr` (e.g. `clips/*.clip` sampled from GLB/glTF). */
    readonly assets: ReadonlyMap<string, Uint8Array>;
    readonly assetSources: readonly string[];
    /** Its `game.purr.map`: which TypeScript each of its lines came from. */
    readonly map: string;
    readonly problems: readonly Problem[];
    /** Each file's simulated classes and defined entities, by the file's path as TypeScript has it. */
    readonly files: ReadonlyMap<string, readonly Binding[]>;
    /** The text of each file of `files`, as it was lowered: positions in `files` are of it. */
    readonly texts: ReadonlyMap<string, string>;
    /** The families of plain classes by their structs' names: the field that says which class one is of, and each class, from 1, with the fields it has. */
    readonly families: Readonly<Record<string, {
        readonly tag: string;
        readonly kinds: readonly (readonly [name: string, fields: readonly string[]])[];
    }>>;
    /** The fields the page reads as undefined where they have no value (unset.ts). */
    readonly unset: Unset;
    /** The program had no simulated class or defined entity. */
    readonly empty: boolean;
    /** The page's `Simulation.load` calls. */
    readonly loads: readonly Load[];
    /** The page's code opens or joins rooms. */
    readonly opensRooms: boolean;
}
/** Lowers a project's simulated TypeScript, again and again as it changes: TypeScript keeps what didn't change. */
export declare class Frontend {
    private program;
    private readonly root;
    /** The files of the last program as TypeScript parsed them, with `parsedAs`, the compiler options it did it by. */
    private parsed;
    private parsedAs;
    /** What the imports of the last program are. */
    private finds;
    private readonly errors;
    /** The files that were last read as others, as TypeScript parsed what they're read as. */
    private readonly others;
    /** Files read as these texts and not as they are on the disk, by their paths as TypeScript has them: what `purr port` would write. */
    readonly instead: Map<string, string>;
    /** `root`: the project's folder, where its tsconfig.json is. */
    constructor(root: string);
    /** tsconfig.json's root files, with the shared library's declarations: what a new lowering would start from. */
    rootNames(shared: Shared): string[];
    /**
     * The project as TypeScript reads it now. A file that didn't change since the last program isn't read or parsed
     * again: a save changes one, and the rest are mostly declarations (the DOM's, Three.js's). What an import means is
     * asked again each time, as a file or a package may have come since.
     */
    private programOf;
    /** `program` with the files of `written` as they're read there. Nothing else in it is read or parsed again, and an import is what it was. */
    private programWith;
    /** Each file the last lowering read: its program's, tsconfig.json, and the assets it sampled. */
    inputs(lowered: Lowered): string[];
    /** The project's program, as TypeScript reads it now, or why it can't be read. */
    read(shared?: Shared): {
        readonly program: ts.Program;
        readonly options: ts.CompilerOptions;
    } | Problem;
    lower(settings: Settings, shared?: Shared): Lowered;
}
/**
 * The game's Purr, and its map, by which purr speaks of the TypeScript: each left alone where
 * it's as it was. `setting` finds the config's own line of one of the simulation's settings, which no simulated class wrote.
 */
export declare function writePurr(folder: string, lowered: Lowered, setting: (key: string) => Origin | null): void;
/**
 * Writes what the lowered program has beside its game.purr, for the page and the native server alike, and removes what an
 * earlier one had there. Whether the game is another for it: where its messages are (a .map) is not.
 */
export declare function writeAssets(folder: string, lowered: Lowered): boolean;
//# sourceMappingURL=index.d.ts.map