/** Whether a dev server may send at all, whatever the project says: one of a test, or on CI, doesn't. */
export declare function mayStart(env: NodeJS.ProcessEnv): boolean;
export declare class Telemetry {
    private readonly on;
    private readonly to;
    constructor(on: boolean);
    /** What the page has as `__PURR_TELEMETRY__`: null where it's off. A built page never has the developer's ID. */
    page(command: "build" | "serve"): {
        version: string;
        to: string;
        installation: string;
    } | null;
    /** Tells of the project's start. `say` hears what's sent, once on each machine. The server never hears of it failing. */
    started(say: (text: string) => void): Promise<void>;
}
//# sourceMappingURL=telemetry.d.ts.map