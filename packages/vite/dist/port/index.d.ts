export interface PortChange {
    /** In the script as it would be. */
    readonly line: number;
    readonly step: "split" | "simulated" | "tick" | "view" | "fix";
    readonly what: string;
    readonly why: string;
}
export interface PortFile {
    /** From the project's folder on. */
    readonly path: string;
    readonly before: string;
    readonly after: string;
    /** It wasn't chosen, and this is why it's here. */
    readonly broughtIn?: string;
    readonly changes: readonly PortChange[];
}
export interface PortLeft {
    readonly path: string;
    /** In the script as it would be. */
    readonly lines: readonly number[];
    /** The front end's, or "" for what the porter says itself. */
    readonly code: string;
    readonly message: string;
}
export interface Port {
    readonly root: string;
    readonly files: readonly PortFile[];
    /** The classes that stay as they are. */
    readonly stays: readonly {
        readonly path: string;
        readonly line: number;
        readonly name: string;
        readonly why: string;
    }[];
    /** What does as it's told and is worth a look. */
    readonly check: readonly PortLeft[];
    readonly left: readonly PortLeft[];
    /** TypeScript's own errors of before the port. */
    readonly typescript: readonly PortLeft[];
}
/** What the port can't do at all. */
export declare class PortError extends Error {
}
/** A port of the scripts of the project in `root`. `chosen`: each by its whole path, and whether it was named or found in a folder. */
export declare function port(root: string, chosen: ReadonlyMap<string, "named" | "found">): Port;
//# sourceMappingURL=index.d.ts.map