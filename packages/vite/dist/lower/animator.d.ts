import ts from "@typescript/typescript6";
import { type Problem, type SimClass, type SimEntity } from "./model.js";
/** A part of a controller as purr reads it: its fields are named as packages/animator's, and one left out is its default. */
type Row = Record<string, unknown>;
/** A clip's row, and its samples where the controller has a rig. */
interface BakedClip {
    readonly row: Row & {
        readonly name: string;
    };
    readonly bytes: Uint8Array | null;
}
export interface SimAnimatorController {
    readonly name: string;
    readonly purrName: string;
    readonly node: ts.VariableDeclaration;
    readonly sources: readonly string[];
    readonly row: Row;
    readonly clips: readonly BakedClip[];
    /** The game's events its clips name. */
    readonly events: readonly SimClass[];
}
/** A name the game's code uses of an animator, which purr checks against the controllers its class plays. */
export interface AnimatorUse {
    /** The class whose method uses its own entity's animator, "" for an animator only the running game knows. */
    readonly class: string;
    readonly kind: "parameter" | "state" | "layer";
    readonly name: string;
    readonly type: "" | "Float" | "Int" | "Bool" | "Trigger";
    readonly layer: number;
    readonly node: ts.Node;
}
export declare function sanitizeIdent(raw: string): string;
export declare function parseAnimatorController(file: ts.SourceFile, decl: ts.VariableDeclaration, name: string, id: string, call: ts.CallExpression, resolveEventClass: (expr: ts.Expression) => SimClass | undefined, problems: Problem[], 
/** Whether a PurrAnimator that plays it applies its root motion: its clips' first bone moves the object. */
moves: boolean): SimAnimatorController | null;
/** Its simulated classes, and those above them: an entity's animator is all of theirs. */
export declare function animatedClasses(ent: SimEntity): string[];
/**
 * The files purr bakes a game's animators from, by their paths beside its game.purr: animators.purrbake, where each
 * thing it names is (its map) and the clips' samples. None for a game with no controller.
 */
export declare function animatorAssets(controllers: readonly SimAnimatorController[], players: ReadonlyMap<string, ReadonlySet<string>>, uses: readonly AnimatorUse[]): Map<string, Uint8Array>;
export {};
//# sourceMappingURL=animator.d.ts.map