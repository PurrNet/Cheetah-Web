// Deterministic match animator surface (`packages/animator`, `Animator.Animated`).
// Attach to an entity with `defineEntity({ anim: new PurrAnimator(), ... })` and access in simulated methods
// as a sibling parameter (`@simulate drive(anim: PurrAnimator)`).
import { PHYSICS_COMPONENT } from "./authoring.js";
import { simulatedOnly } from "./simulated-only.js";
/** Deterministic animator controller baked at build time by `@purrnet/vite` into `Animator.Controller`. */
export class AnimatorController {
    /** What it was defined with. */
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
    /** The controller it plays. */
    controller;
    /** Moves the entity by the animation's own movement. */
    applyRootMotion;
    /** How fast the animator plays. 1 is normal, 0 stops it. */
    speed;
    /** How many layers it has. */
    layerCount = 0;
    /** How many parameters it has. */
    parameterCount = 0;
    /** Whether it is ready to be used. */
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
    /** A float parameter's value. Only in simulated code. */
    getFloat(_param) { throw simulatedOnly("PurrAnimator.getFloat(...)"); }
    /** A bool parameter's value. Only in simulated code. */
    getBool(_param) { throw simulatedOnly("PurrAnimator.getBool(...)"); }
    /** An int parameter's value. Only in simulated code. */
    getInteger(_param) { throw simulatedOnly("PurrAnimator.getInteger(...)"); }
    /**
     * Sets a float parameter. With a damp time it moves there smoothly, in about that many seconds: call it every tick,
     * with `Match.deltaTime`. Only in simulated code.
     */
    setFloat(_param, _value, _dampTime, _deltaTime) { throw simulatedOnly("PurrAnimator.setFloat(...)"); }
    /** Sets a bool parameter. Only in simulated code. */
    setBool(_param, _value) { throw simulatedOnly("PurrAnimator.setBool(...)"); }
    /** Sets an int parameter. Only in simulated code. */
    setInteger(_param, _value) { throw simulatedOnly("PurrAnimator.setInteger(...)"); }
    /** Sets a trigger, which stays on until a transition uses it. Only in simulated code. */
    setTrigger(_param) { throw simulatedOnly("PurrAnimator.setTrigger(...)"); }
    /** Turns a trigger off before a transition uses it. Only in simulated code. */
    resetTrigger(_param) { throw simulatedOnly("PurrAnimator.resetTrigger(...)"); }
    /** How much a layer shows, from 0 to 1. Only in simulated code. */
    getLayerWeight(_layer) { throw simulatedOnly("PurrAnimator.getLayerWeight(...)"); }
    /** Sets how much a layer shows, from 0 to 1. Only in simulated code. */
    setLayerWeight(_layer, _weight) { throw simulatedOnly("PurrAnimator.setLayerWeight(...)"); }
    /** A layer's index, or -1 if there is none by that name. Only in simulated code. */
    getLayerIndex(_name) { throw simulatedOnly("PurrAnimator.getLayerIndex(...)"); }
    /** The state a layer is in. Only in simulated code. */
    getCurrentStateInfo(_layer) { throw simulatedOnly("PurrAnimator.getCurrentStateInfo(...)"); }
    /** The state a layer is changing to. Empty when it isn't changing. Only in simulated code. */
    getNextStateInfo(_layer) { throw simulatedOnly("PurrAnimator.getNextStateInfo(...)"); }
    /** The transition a layer is in. Empty when it isn't in one. Only in simulated code. */
    getTransitionInfo(_layer) { throw simulatedOnly("PurrAnimator.getTransitionInfo(...)"); }
    /** Whether a layer is changing from one state to another. Only in simulated code. */
    isInTransition(_layer) { throw simulatedOnly("PurrAnimator.isInTransition(...)"); }
    /** Whether a layer has a state by that name. Only in simulated code. */
    hasState(_layer, _state) { throw simulatedOnly("PurrAnimator.hasState(...)"); }
    /**
     * Goes to a state right away, with no blend. A normalized time of 0.5 starts it half way through. Only in simulated
     * code.
     */
    play(_state, _layer, _normalizedTime) { throw simulatedOnly("PurrAnimator.play(...)"); }
    /**
     * Blends to a state. The duration is a part of the current state's length: 0.25 is a quarter of it. Only in
     * simulated code.
     */
    crossFade(_state, _duration, _layer, _normalizedOffset) { throw simulatedOnly("PurrAnimator.crossFade(...)"); }
    /** Blends to a state over this many seconds. Only in simulated code. */
    crossFadeInFixedTime(_state, _duration, _layer, _normalizedOffset) { throw simulatedOnly("PurrAnimator.crossFadeInFixedTime(...)"); }
    /**
     * Starts the animator over: every layer in its first state, every parameter as it was defined. Only in simulated
     * code.
     */
    rebind() { throw simulatedOnly("PurrAnimator.rebind(...)"); }
}
//# sourceMappingURL=animator.js.map