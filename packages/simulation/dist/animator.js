// Deterministic match animator surface (`packages/animator`, `Animator.Animated`).
// Attach to an entity with `defineEntity({ anim: new PurrAnimator(), ... })` and access in simulated methods
// as a sibling parameter (`@simulate drive(anim: PurrAnimator)`).
import { PHYSICS_COMPONENT } from "./authoring.js";
import { PurrError } from "./errors.js";
function simulatedOnly(what) {
    return new PurrError("PWB0015", `${what} is simulated code's, and the page called it: drive PurrAnimator inside @simulate, @on or @command methods`);
}
/** Deterministic animator controller baked at build time by `@purrnet/vite` into `Animator.Controller`. */
export class AnimatorController {
    definition;
    constructor(definition) {
        this.definition = definition;
    }
    /** Declares a deterministic state machine controller to pass into `new PurrAnimator({ controller })`. */
    static define(definition) {
        return new AnimatorController(definition);
    }
}
/** Deterministic match animator (`Animator.Animated`). */
export class PurrAnimator {
    [PHYSICS_COMPONENT] = "Animator.Animated";
    controller;
    applyRootMotion;
    speed;
    layerCount = 0;
    parameterCount = 0;
    isInitialized = true;
    constructor(options = {}) {
        this.controller = options.controller;
        this.applyRootMotion = options.applyRootMotion ?? false;
        this.speed = options.speed ?? 1;
    }
    /** CRC-32 hash matching Unity's `Animator.StringToHash` and `packages/animator`. */
    static stringToHash(name) {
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
    getFloat(_param) { throw simulatedOnly("PurrAnimator.getFloat(...)"); }
    getBool(_param) { throw simulatedOnly("PurrAnimator.getBool(...)"); }
    getInteger(_param) { throw simulatedOnly("PurrAnimator.getInteger(...)"); }
    setFloat(_param, _value, _dampTime, _deltaTime) { throw simulatedOnly("PurrAnimator.setFloat(...)"); }
    setBool(_param, _value) { throw simulatedOnly("PurrAnimator.setBool(...)"); }
    setInteger(_param, _value) { throw simulatedOnly("PurrAnimator.setInteger(...)"); }
    setTrigger(_param) { throw simulatedOnly("PurrAnimator.setTrigger(...)"); }
    resetTrigger(_param) { throw simulatedOnly("PurrAnimator.resetTrigger(...)"); }
    getLayerWeight(_layer) { throw simulatedOnly("PurrAnimator.getLayerWeight(...)"); }
    setLayerWeight(_layer, _weight) { throw simulatedOnly("PurrAnimator.setLayerWeight(...)"); }
    getLayerIndex(_name) { throw simulatedOnly("PurrAnimator.getLayerIndex(...)"); }
    getCurrentStateInfo(_layer) { throw simulatedOnly("PurrAnimator.getCurrentStateInfo(...)"); }
    getNextStateInfo(_layer) { throw simulatedOnly("PurrAnimator.getNextStateInfo(...)"); }
    getTransitionInfo(_layer) { throw simulatedOnly("PurrAnimator.getTransitionInfo(...)"); }
    isInTransition(_layer) { throw simulatedOnly("PurrAnimator.isInTransition(...)"); }
    hasState(_layer, _state) { throw simulatedOnly("PurrAnimator.hasState(...)"); }
    play(_state, _layer, _normalizedTime) { throw simulatedOnly("PurrAnimator.play(...)"); }
    crossFade(_state, _duration, _layer, _normalizedOffset) { throw simulatedOnly("PurrAnimator.crossFade(...)"); }
    crossFadeInFixedTime(_state, _duration, _layer, _normalizedOffset) { throw simulatedOnly("PurrAnimator.crossFadeInFixedTime(...)"); }
    rebind() { throw simulatedOnly("PurrAnimator.rebind(...)"); }
}
//# sourceMappingURL=animator.js.map