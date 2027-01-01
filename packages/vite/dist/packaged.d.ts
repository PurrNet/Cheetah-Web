import MagicString from "magic-string";
/** The code of a file with its packets bound, or null for one with none. */
export declare function boundPackage(code: string, id: string, root: string): {
    code: string;
    map: ReturnType<MagicString["generateMap"]>;
} | null;
/** Vite's options for the packages its dev server bundles ahead: with Rolldown from Vite 8 on, with esbuild before it. */
export declare function packagesAhead(root: string, rolldown: boolean): object;
//# sourceMappingURL=packaged.d.ts.map