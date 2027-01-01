// Deterministic AI behavior trees for simulated TypeScript (packages/behaviortrees).
import { simulatedOnly } from "./simulated-only.js";
/** Result of a behavior tree leaf or tree tick. */
export const BehaviorStatus = {
    Running: 0,
    Success: 1,
    Failure: 2,
};
/** A deterministic behavior tree declared as a `static readonly` field on a `Simulated` class. */
export class BehaviorTree {
    /** Tries the children in order until one succeeds or is running. Fails if they all do. */
    static selector(..._children) { return new BehaviorTree(); }
    /** Runs the children in order until one fails or is running. Succeeds if they all do. */
    static sequence(..._children) { return new BehaviorTree(); }
    /** Turns the child's success into failure, and its failure into success. */
    static inverter(_child) { return new BehaviorTree(); }
    /** Succeeds whether the child succeeds or fails. */
    static succeeder(_child) { return new BehaviorTree(); }
    /**
     * Runs the child this many times, at most once a tick, and fails the first time the child does. 0 repeats forever.
     */
    static repeat(_times, _child) { return new BehaviorTree(); }
    /** Runs the child. Once it finishes, fails without running it again for this many ticks. */
    static cooldown(_ticks, _child) { return new BehaviorTree(); }
    /** Is running for this many ticks, then succeeds. */
    static wait(_ticks) { return new BehaviorTree(); }
    /** A step of the tree, like `g => g.patrol()`. */
    static leaf(_fn) { return new BehaviorTree(); }
    /** Runs the tree for this tick, from where the entity is in it. Only in simulated code. */
    run(_agent) { throw simulatedOnly("BehaviorTree.run"); }
    /**
     * Starts the tree from the top for this entity, for example to interrupt a running step. Only in simulated code.
     */
    reset(_agent) { throw simulatedOnly("BehaviorTree.reset"); }
}
//# sourceMappingURL=behavior-trees.js.map