import ts from "@typescript/typescript6";
import type { Calls } from "./calls.js";
/** What a game's own yes or no is called where `Simulated` has the name. */
export declare const RENAMES: Readonly<Record<string, string>>;
export interface Renamed {
    readonly from: string;
    readonly to: string;
    /** Each place, and what is written there. */
    readonly places: readonly {
        readonly at: ts.Identifier;
        readonly by: string;
    }[];
}
/** The members of `classes` that have to have another name, and every place that means each. One that isn't certain at every place is left out. */
export declare function renamed(program: ts.Program, checker: ts.TypeChecker, sources: readonly ts.SourceFile[], calls: Calls, classes: readonly ts.ClassDeclaration[]): Renamed[];
//# sourceMappingURL=rename.d.ts.map