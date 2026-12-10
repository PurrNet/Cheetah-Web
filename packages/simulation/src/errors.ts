// What the packages refuse, each with a code a page can test (`error.code`) and a message that says what to do: a
// person or an agent reading it fixes the page with it, without reading these sources.

export type PurrErrorCode =
    | "PWB0001" // Not in a browser
    | "PWB0002" // A second simulation on the page
    | "PWB0003" // Simulation.load given something other than a game module's `game`
    | "PWB0004" // purr.js, the program or its pack couldn't be downloaded
    | "PWB0005" // The program stopped (it failed, or ended)
    | "PWB0006" // A component or singleton the running program doesn't have
    | "PWB0007" // The module and the program are of two builds
    | "PWB0008" // A component of another game's module
    | "PWB0009" // The simulation was closed
    | "PWB0010" // Options that can't go together, or of the wrong kind
    | "PWB0011" // A binding's model or its options are wrong
    | "PWB0012" // Something that isn't one of this simulation's entities, where one was asked for
    | "PWB0013" // A command's values or its target are wrong
    | "PWB0014" // The program refused a command (not in a match, or its values too big)
    | "PWB0015" // The page did what simulated code does (made, changed or destroyed one of the match's entities)
    | "PWB0016"; // A simulated class the build bound no game to

/** A place in the game's source, as the build's line table names it: the file's path on the machine that built it. */
export interface SourceAt {
    readonly file: string;
    readonly line: number;
    /** 0 where the table says no column. */
    readonly column: number;
}

/** What PWB0005 knows of why the program stopped, besides its message. */
export interface PurrFailure {
    /** The game's line it failed at; absent where the build has no line table (--distribution) or the failure wasn't in the game's code. */
    readonly at?: SourceAt;
    /** The game's calls it failed in, innermost first (`at` is the first): a function, and what called it. */
    readonly trace?: readonly SourceAt[];
    /** What stopped it, as the runtime said it ("assertion failed at ...") or the browser did ("memory access out of bounds"). */
    readonly reason?: string;
    /** The last lines the program printed before it failed, oldest first. */
    readonly output?: readonly string[];
}

export class PurrError extends Error implements PurrFailure {
    /** Which refusal this is: notes/three/README.md lists them. */
    readonly code: PurrErrorCode;
    readonly at?: SourceAt;
    readonly trace?: readonly SourceAt[];
    readonly reason?: string;
    readonly output?: readonly string[];

    constructor(code: PurrErrorCode, message: string, options?: { cause?: unknown } & PurrFailure) {
        super(`${code}: ${message}`, options?.cause === undefined ? undefined : { cause: options.cause });
        this.name = "PurrError";
        this.code = code;
        if (options?.at) this.at = options.at;
        if (options?.trace) this.trace = options.trace;
        if (options?.reason !== undefined) this.reason = options.reason;
        if (options?.output) this.output = options.output;
    }
}

/** A value as a message names it: its kind and, for a short one, itself. */
export function described(value: unknown): string {
    if (value === null) return "null";
    if (value === undefined) return "undefined";
    if (typeof value === "string") return value.length > 40 ? "a string" : JSON.stringify(value);
    if (typeof value === "function") return `a function${value.name ? ` (${value.name})` : ""}`;
    if (typeof value === "object") {
        const name = (value as { constructor?: { name?: string } }).constructor?.name;
        return name && name !== "Object" ? `a ${name}` : "an object";
    }
    return String(value);
}
