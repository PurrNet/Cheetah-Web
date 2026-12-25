/** The page of the dev server that shows it. */
export declare const SCHEDULE = "/@purrnet/vite/schedule";
interface Place {
    readonly file?: string;
    readonly line?: number;
    readonly column?: number;
}
export interface Schedule {
    readonly lines: readonly {
        readonly spans: readonly (Place & {
            readonly text: string;
            readonly tip?: string;
        })[];
    }[];
    readonly systems: readonly (Place & {
        readonly name: string;
    })[];
    readonly hints: readonly (Place & {
        readonly id: string;
        readonly asked: boolean;
        readonly message: string;
    })[];
}
/** The start of a page of the dev server's own: this one, and the profiler's (profiler.ts). */
export declare const head: (title: string, style?: string) => string;
/** The page, of what `purr schedule --json` printed. */
export declare function schedulePage(json: string, root: string): string;
/** The page of a game that doesn't build: why, as the overlay has it. */
export declare function scheduleRefused(why: string): string;
/**
 * The hints of the build in `out`, each as a warning is said, by what it says without its line: one that only moved
 * was said already. None of a build that isn't the dev server's, which has no schedule beside it.
 */
export declare function threadHints(out: string, root: string): Map<string, string>;
export {};
//# sourceMappingURL=schedule.d.ts.map