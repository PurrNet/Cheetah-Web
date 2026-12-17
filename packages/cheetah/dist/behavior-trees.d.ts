import type { i32 } from "./math.js";
/** Result of a behavior tree leaf or tree tick. */
export declare const BehaviorStatus: {
    readonly Running: 0;
    readonly Success: 1;
    readonly Failure: 2;
};
export type BehaviorStatus = (typeof BehaviorStatus)[keyof typeof BehaviorStatus];
/** A compile-time behavior tree node: a composite/decorator or a leaf arrow (`g => g.attack()`). */
export type BehaviorNode<T> = BehaviorTree<T> | ((agent: T) => BehaviorStatus);
/** A deterministic behavior tree declared as a `static readonly` field on a `Simulated` class. */
export declare class BehaviorTree<T> {
    static selector<T>(..._children: readonly BehaviorNode<T>[]): BehaviorTree<T>;
    static sequence<T>(..._children: readonly BehaviorNode<T>[]): BehaviorTree<T>;
    static inverter<T>(_child: BehaviorNode<T>): BehaviorTree<T>;
    static succeeder<T>(_child: BehaviorNode<T>): BehaviorTree<T>;
    static repeat<T>(_times: i32, _child: BehaviorNode<T>): BehaviorTree<T>;
    static cooldown<T>(_ticks: i32, _child: BehaviorNode<T>): BehaviorTree<T>;
    static wait<T>(_ticks: i32): BehaviorTree<T>;
    static leaf<T>(_fn: (agent: T) => BehaviorStatus): BehaviorTree<T>;
    run(_agent: T): BehaviorStatus;
    reset(_agent: T): void;
}
//# sourceMappingURL=behavior-trees.d.ts.map