import ts from "@typescript/typescript6";
/** What an option is: its text, a variable of Vite's env, or something only the running page knows. */
export type LoadOption = {
    readonly text: string;
} | {
    readonly env: string;
} | {
    readonly either: readonly LoadOption[];
} | null;
/** A `Simulation.load(game, { hosting: ... })` call, or React Three Fiber's `<Simulation game={game} hosting=...>`. With no `hosting` it is Consensus. */
export interface Load {
    readonly file: string;
    readonly line: number;
    readonly column: number;
    /** Undefined where the call has none. */
    readonly hosting?: LoadOption;
    /** Undefined where the call has none. */
    readonly projectKey?: LoadOption;
}
/** Whether the page's code opens or joins rooms: `Session.open()` or `Session.join(code)`, said anywhere in it. */
export declare function opensRooms(program: ts.Program): boolean;
export declare function loadsOf(program: ts.Program): Load[];
/** The text an option comes to with this env: null for one only the running page knows. */
export declare function optionText(value: LoadOption, env: Readonly<Record<string, unknown>>): string | null;
//# sourceMappingURL=loads.d.ts.map