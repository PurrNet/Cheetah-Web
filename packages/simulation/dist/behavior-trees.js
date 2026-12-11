// Deterministic AI behavior trees for simulated TypeScript (packages/behaviortrees).
function simulatedOnly(what) {
    return new Error(`${what} runs inside the match (compiled by @purrnet/vite)`);
}
/** Result of a behavior tree leaf or tree tick. */
export const BehaviorStatus = {
    Running: 0,
    Success: 1,
    Failure: 2,
};
/** A deterministic behavior tree declared as a `static readonly` field on a `Simulated` class. */
export class BehaviorTree {
    static selector(..._children) { return new BehaviorTree(); }
    static sequence(..._children) { return new BehaviorTree(); }
    static inverter(_child) { return new BehaviorTree(); }
    static succeeder(_child) { return new BehaviorTree(); }
    static repeat(_times, _child) { return new BehaviorTree(); }
    static cooldown(_ticks, _child) { return new BehaviorTree(); }
    static wait(_ticks) { return new BehaviorTree(); }
    static leaf(_fn) { return new BehaviorTree(); }
    run(_agent) { throw simulatedOnly("BehaviorTree.run"); }
    reset(_agent) { throw simulatedOnly("BehaviorTree.reset"); }
}
//# sourceMappingURL=behavior-trees.js.map