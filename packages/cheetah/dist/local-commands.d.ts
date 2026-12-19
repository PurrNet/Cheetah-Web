import type { Simulation } from "./simulation.js";
interface Argument {
    name: string;
    type: string;
    values?: Record<string, number | string>;
}
export declare function bindLocal(owner: Function, key: string, args: Argument[], isStatic: boolean, page: boolean): void;
export declare function trackLocal(receiver: object, key: string): void;
type Run = (line: string, mode: number) => string;
export declare function localConsole(sim: Simulation, run: Run): Run;
export {};
//# sourceMappingURL=local-commands.d.ts.map