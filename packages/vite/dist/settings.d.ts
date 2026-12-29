import type { PurrOptions } from "./index.js";
import { type Origin } from "./lower/out.js";
import type { Settings } from "./lower/index.js";
/** Read the plugin as vite build would, including nested lists and promises of plugins. */
export declare function configuredOptions(root: string): Promise<{
    options: PurrOptions;
    file?: string;
}>;
/** The config's own line of each of the simulation's settings. A computed setup can have no unique source. */
export declare function settingOrigins(file: string | false | undefined, overrides?: Partial<Settings>): (key: string) => Origin | null;
/** What `prediction` takes, Purr's Prediction. */
export declare const PREDICTIONS: readonly unknown[];
/** What `lateJoiners` takes, Purr's LateJoiners. */
export declare const LATE_JOINERS: readonly unknown[];
/** Whether `predictionRange` can be this: a number Purr reads as one, which it holds in 32 bits. */
export declare function isRange(value: unknown): boolean;
/** Only settings shared by the browser and server belong in the simulation. */
export declare function simulationSettings(root: string, options: Partial<Settings>, defaults?: Partial<Settings>): Settings;
//# sourceMappingURL=settings.d.ts.map