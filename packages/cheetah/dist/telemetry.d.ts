/** @internal What the page may send, and where: @purrnet/vite's `__PURR_TELEMETRY__`. */
export interface Counts {
    /** Cheetah's version. */
    readonly version: string;
    readonly to: string;
    /** The dev server's ID, whose page this is. "" for a built page, which has one of its own. */
    readonly installation: string;
}
/** @internal Whether a browser may send at all, whatever the project says: one with no window or run by a program doesn't. */
export declare function mayCount(browser: {
    readonly userAgent: string;
    readonly webdriver?: boolean;
}): boolean;
/** @internal What carries a match, or "" for one with no room and nobody else in it, which isn't counted. */
export declare function transportOf(consensus: number, server: boolean, players: number, room: string): string;
/** @internal Tells of a match. `counts` is null where it's turned off. The game never hears of it failing. */
export declare function countMatch(counts: Counts | null, transport: string, players: number, browser?: Parameters<typeof mayCount>[0]): Promise<void>;
//# sourceMappingURL=telemetry.d.ts.map