import { PHYSICS_COMPONENT, type PhysicsComponent } from "./authoring.js";
import type { f32, i32 } from "./math.js";
/** Snapshot of a layer's current or next state on a `PurrAnimator` (`Animator.StateInfo`). */
export interface AnimatorStateInfo {
    readonly fullPathHash: i32;
    readonly shortNameHash: i32;
    readonly normalizedTime: f32;
    readonly length: f32;
    readonly speed: f32;
    readonly speedMultiplier: f32;
    readonly tagHash: i32;
    readonly loop: boolean;
    isName(name: string): boolean;
    isTag(tag: string): boolean;
}
/** Snapshot of an active transition on a `PurrAnimator` (`Animator.TransitionInfo`). */
export interface AnimatorTransitionInfo {
    readonly userNameHash: i32;
    readonly normalizedTime: f32;
    readonly anyState: boolean;
    isUserName(name: string): boolean;
}
export interface PurrAnimatorOptions {
    /** Whether root motion is applied (default `false`). */
    readonly applyRootMotion?: boolean;
    /** Playback speed multiplier (default `1`). */
    readonly speed?: f32;
}
/** Deterministic match animator (`Animator.Animated`). */
export declare class PurrAnimator implements PhysicsComponent<PurrAnimatorOptions> {
    readonly [PHYSICS_COMPONENT] = "Animator.Animated";
    readonly __override?: PurrAnimatorOptions;
    applyRootMotion: boolean;
    speed: f32;
    readonly layerCount: i32;
    readonly parameterCount: i32;
    readonly isInitialized: boolean;
    constructor(options?: PurrAnimatorOptions);
    /** CRC-32 hash matching Unity's `Animator.StringToHash` and `packages/animator`. */
    static stringToHash(name: string): i32;
    getFloat(_param: string | i32): f32;
    getBool(_param: string | i32): boolean;
    getInteger(_param: string | i32): i32;
    setFloat(_param: string | i32, _value: f32, _dampTime?: f32, _deltaTime?: f32): void;
    setBool(_param: string | i32, _value: boolean): void;
    setInteger(_param: string | i32, _value: i32): void;
    setTrigger(_param: string | i32): void;
    resetTrigger(_param: string | i32): void;
    getLayerWeight(_layer: i32): f32;
    setLayerWeight(_layer: i32, _weight: f32): void;
    getLayerIndex(_name: string): i32;
    getCurrentStateInfo(_layer?: i32): AnimatorStateInfo;
    getNextStateInfo(_layer?: i32): AnimatorStateInfo;
    getTransitionInfo(_layer?: i32): AnimatorTransitionInfo;
    isInTransition(_layer?: i32): boolean;
    hasState(_layer: i32, _state: string | i32): boolean;
    play(_state: string | i32, _layer?: i32, _normalizedTime?: f32): void;
    crossFade(_state: string | i32, _duration: f32, _layer?: i32, _normalizedOffset?: f32): void;
    crossFadeInFixedTime(_state: string | i32, _duration: f32, _layer?: i32, _normalizedOffset?: f32): void;
    rebind(): void;
}
//# sourceMappingURL=animator.d.ts.map