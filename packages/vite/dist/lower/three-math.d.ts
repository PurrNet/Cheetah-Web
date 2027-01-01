/**
 * Three.js's MathUtils, as far as it only works a number out: `THREE.MathUtils.clamp(x, 0, 1)`, `MathUtils.lerp(a, b, t)` and
 * `clamp(x, 0, 1)` of three/src/math/MathUtils.js. The match has each by three's own formula, in 32 bits as all its numbers.
 */
import ts from "@typescript/typescript6";
/** One of them: what it takes (`least` of them at the least), what it gives in the page, and its body in Purr. */
export interface ThreeMath {
    readonly name: string;
    readonly takes: readonly string[];
    readonly least?: number;
    readonly gives: (...of: number[]) => number;
    readonly purr: readonly string[];
    /** Whole numbers give a whole one. */
    readonly keeps?: true;
}
export declare const THREE_MATHS: ReadonlyMap<string, ThreeMath>;
/** Its two numbers: `THREE.MathUtils.DEG2RAD`. */
export declare const THREE_NUMBERS: ReadonlyMap<string, number>;
/** What the match calls one, and that of whole numbers. */
export declare const threePurr: (name: string, whole: boolean) => string;
export declare const THREE_SUPPORT: Readonly<Record<string, readonly string[]>>;
/** The name MathUtils has for what `e` names, by whatever name it's called here: "clamp". Null for anything else, and for what the match can't have. */
export declare function threeMath(checker: ts.TypeChecker, e: ts.Expression): string | null;
/** Whether `n`, a name, is there for one of them alone: `THREE` of `THREE.MathUtils.clamp`. */
export declare function namesThreeMath(checker: ts.TypeChecker, n: ts.Identifier): boolean;
/** Whether `e` calls one of them: it gives the same for the same each time, and does nothing else. */
export declare function callsThreeMath(checker: ts.TypeChecker, e: ts.CallExpression): boolean;
//# sourceMappingURL=three-math.d.ts.map