import ts from "@typescript/typescript6";
import { type GlbBone } from "./glb_anim.js";
import { type Problem, type SimClass } from "./model.js";
import type { Out } from "./out.js";
export interface BakedAnimParam {
    readonly name: string;
    readonly kind: "Float" | "Int" | "Bool" | "Trigger";
    readonly value: number;
    readonly hash: number;
}
export interface BakedAnimClipEvent {
    readonly time: number;
    readonly eventClass: SimClass;
    readonly kindHash: number;
    readonly floatParam: number;
    readonly intParam: number;
    readonly stringParam: string;
}
export interface BakedAnimClip {
    readonly purrName: string;
    readonly name: string;
    readonly length: number;
    readonly loop: boolean;
    readonly rate: number;
    readonly frames: number;
    readonly tracks: number;
    readonly trackOf: readonly number[];
    readonly sampleBytes: Uint8Array;
    readonly events: readonly BakedAnimClipEvent[];
}
export interface BakedAnimCondition {
    readonly mode: "If" | "IfNot" | "Greater" | "Less" | "Equals" | "NotEqual" | "GreaterOrEqual" | "LessOrEqual";
    readonly parameter: number;
    readonly threshold: number;
}
export interface BakedAnimTransition {
    readonly destination: number;
    readonly exit: boolean;
    readonly firstCondition: number;
    readonly conditions: number;
    readonly hasExitTime: boolean;
    readonly exitTime: number;
    readonly fixedDuration: boolean;
    readonly duration: number;
    readonly offset: number;
    readonly canTransitionToSelf: boolean;
    readonly hash: number;
}
export interface BakedAnimState {
    readonly name: string;
    readonly path: string;
    readonly tag: string;
    readonly machine: number;
    readonly motion: number;
    readonly speed: number;
    readonly firstTransition: number;
    readonly transitions: number;
}
export interface BakedAnimLayer {
    readonly name: string;
    readonly weight: number;
    readonly blending: "Override" | "Additive";
    readonly machine: number;
    readonly firstAny: number;
    readonly anys: number;
}
export interface BakedAnimMachine {
    readonly defaultState: number;
}
export interface BakedAnimMotion {
    readonly kind: "Clip" | "Blend1D";
    readonly clipPurrName: string | null;
    readonly parameterX: number;
    readonly firstChild: number;
    readonly children: number;
}
export interface BakedAnimChild {
    readonly motion: number;
    readonly positionX: number;
    readonly timeScale: number;
}
export interface SimAnimatorController {
    readonly name: string;
    readonly purrName: string;
    readonly file: ts.SourceFile;
    readonly node: ts.VariableDeclaration;
    readonly bones: readonly GlbBone[];
    readonly sources: readonly string[];
    readonly parameters: readonly BakedAnimParam[];
    readonly clips: readonly BakedAnimClip[];
    readonly motions: readonly BakedAnimMotion[];
    readonly children: readonly BakedAnimChild[];
    readonly layers: readonly BakedAnimLayer[];
    readonly machines: readonly BakedAnimMachine[];
    readonly states: readonly BakedAnimState[];
    readonly transitions: readonly BakedAnimTransition[];
    readonly conditions: readonly BakedAnimCondition[];
}
export declare function animatorCrc32(name: string): number;
export declare function parseAnimatorController(file: ts.SourceFile, decl: ts.VariableDeclaration, name: string, call: ts.CallExpression, resolveEventClass: (expr: ts.Expression) => SimClass | undefined, problems: Problem[]): SimAnimatorController | null;
export declare function collectAnimatorAssets(controllers: readonly SimAnimatorController[]): Map<string, Uint8Array>;
export declare function emitAnimatorControllers(out: Out, controllers: readonly SimAnimatorController[]): void;
//# sourceMappingURL=animator.d.ts.map