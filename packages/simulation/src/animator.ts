// Deterministic match animator surface (`packages/animator`, `Animator.Animated`).
// Attach to an entity with `defineEntity({ anim: new PurrAnimator(), ... })` and access in simulated methods
// as a sibling parameter (`@simulate drive(anim: PurrAnimator)`).

import { PHYSICS_COMPONENT, type PhysicsComponent } from "./authoring.js";
import { PurrError } from "./errors.js";
import type { f32, i32 } from "./math.js";

function simulatedOnly(what: string): PurrError {
    return new PurrError("PWB0015", `${what} is simulated code's, and the page called it: drive PurrAnimator inside @simulate, @on or @command methods`);
}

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
export class PurrAnimator implements PhysicsComponent<PurrAnimatorOptions> {
    readonly [PHYSICS_COMPONENT] = "Animator.Animated";
    declare readonly __override?: PurrAnimatorOptions;
    applyRootMotion: boolean;
    speed: f32;
    readonly layerCount: i32 = 0;
    readonly parameterCount: i32 = 0;
    readonly isInitialized: boolean = true;

    constructor(options: PurrAnimatorOptions = {}) {
        this.applyRootMotion = options.applyRootMotion ?? false;
        this.speed = options.speed ?? 1;
    }

    /** CRC-32 hash matching Unity's `Animator.StringToHash` and `packages/animator`. */
    static stringToHash(name: string): i32 {
        const bytes = new TextEncoder().encode(name);
        let crc = 0xFFFFFFFF;
        for (const b of bytes) {
            crc ^= b;
            for (let k = 0; k < 8; k++) {
                crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1;
            }
        }
        return (~crc) | 0;
    }

    getFloat(_param: string | i32): f32 { throw simulatedOnly("PurrAnimator.getFloat(...)"); }
    getBool(_param: string | i32): boolean { throw simulatedOnly("PurrAnimator.getBool(...)"); }
    getInteger(_param: string | i32): i32 { throw simulatedOnly("PurrAnimator.getInteger(...)"); }

    setFloat(_param: string | i32, _value: f32, _dampTime?: f32, _deltaTime?: f32): void { throw simulatedOnly("PurrAnimator.setFloat(...)"); }
    setBool(_param: string | i32, _value: boolean): void { throw simulatedOnly("PurrAnimator.setBool(...)"); }
    setInteger(_param: string | i32, _value: i32): void { throw simulatedOnly("PurrAnimator.setInteger(...)"); }
    setTrigger(_param: string | i32): void { throw simulatedOnly("PurrAnimator.setTrigger(...)"); }
    resetTrigger(_param: string | i32): void { throw simulatedOnly("PurrAnimator.resetTrigger(...)"); }

    getLayerWeight(_layer: i32): f32 { throw simulatedOnly("PurrAnimator.getLayerWeight(...)"); }
    setLayerWeight(_layer: i32, _weight: f32): void { throw simulatedOnly("PurrAnimator.setLayerWeight(...)"); }
    getLayerIndex(_name: string): i32 { throw simulatedOnly("PurrAnimator.getLayerIndex(...)"); }

    getCurrentStateInfo(_layer?: i32): AnimatorStateInfo { throw simulatedOnly("PurrAnimator.getCurrentStateInfo(...)"); }
    getNextStateInfo(_layer?: i32): AnimatorStateInfo { throw simulatedOnly("PurrAnimator.getNextStateInfo(...)"); }
    getTransitionInfo(_layer?: i32): AnimatorTransitionInfo { throw simulatedOnly("PurrAnimator.getTransitionInfo(...)"); }
    isInTransition(_layer?: i32): boolean { throw simulatedOnly("PurrAnimator.isInTransition(...)"); }
    hasState(_layer: i32, _state: string | i32): boolean { throw simulatedOnly("PurrAnimator.hasState(...)"); }

    play(_state: string | i32, _layer?: i32, _normalizedTime?: f32): void { throw simulatedOnly("PurrAnimator.play(...)"); }
    crossFade(_state: string | i32, _duration: f32, _layer?: i32, _normalizedOffset?: f32): void { throw simulatedOnly("PurrAnimator.crossFade(...)"); }
    crossFadeInFixedTime(_state: string | i32, _duration: f32, _layer?: i32, _normalizedOffset?: f32): void { throw simulatedOnly("PurrAnimator.crossFadeInFixedTime(...)"); }
    rebind(): void { throw simulatedOnly("PurrAnimator.rebind(...)"); }
}
