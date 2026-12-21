import type { PurrOptions } from "./index.js";
import { type Origin } from "./lower/out.js";
import type { Settings } from "./lower/index.js";
/** Read the plugin as vite build would, including nested lists and promises of plugins. */
export declare function configuredOptions(root: string): Promise<{
    options: PurrOptions;
    file?: string;
}>;
/** Only inspect the config on a compiler diagnostic. A computed setup can have no unique source. */
export declare function settingOrigin(file: string | false | undefined, purr: string, line: number, overrides?: Partial<Settings>): Origin | undefined;
/** Only settings shared by the browser and server belong in the simulation. */
export declare function simulationSettings(root: string, options: Partial<Settings>, defaults?: Partial<Settings>): Settings;
//# sourceMappingURL=settings.d.ts.map