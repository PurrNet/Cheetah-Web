export interface Said {
    readonly kind: "error" | "warning";
    /** All of it: its first line, then the lines under it (the source, `= note:`). */
    readonly text: string;
    /** Where it is, when it names a place: an absolute path, and its line and column from 1. */
    readonly file?: string;
    readonly line?: number;
    readonly column?: number;
}
/** purr's output (both streams, in order) as its errors and warnings; paths it names relative to `cwd`. */
export declare function said(output: string, cwd: string): Said[];
//# sourceMappingURL=output.d.ts.map