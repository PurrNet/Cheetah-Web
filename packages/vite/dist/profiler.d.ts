/** The page of the dev server that shows it. */
export declare const PROFILER = "/@purrnet/vite/profiler";
/** ...where each system is now, as JSON: `null` while the game doesn't build. */
export declare const PROFILER_PLACES = "/@purrnet/vite/profiler/places";
/** The page's script, and the one the game's page has for it: each with Vite's connection. */
export declare const PROFILER_PAGE = "/@purrnet/vite/profiler-page.js";
export declare const PROFILED = "/@purrnet/vite/profiled.js";
/** The page, for a dev server that builds in `mode`: the other modes' programs measure nothing. */
export declare function profilerPage(mode: "debug" | "release" | "distribution"): string;
/** Where each system is by what `purr schedule --json` printed: by its name, what the editor opens and what's shown. */
export declare function profilerPlaces(json: string, root: string): string;
//# sourceMappingURL=profiler.d.ts.map