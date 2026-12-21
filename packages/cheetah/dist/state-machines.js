// State machines for simulated TypeScript (packages/statemachines, notes/state-machines.md).
function simulatedOnly(what) {
    return new Error(`${what} only works in simulated code`);
}
/**
 * A state machine over an enum field of a `Simulated` class, declared as a `static readonly` field:
 *
 *     static readonly machine = StateMachine.of<Guard, Mode>(g => g.mode)
 *         .state(Mode.Patrol, { simulate: g => g.patrol() })
 *         .state(Mode.Chase, { enter: g => g.shout(), simulate: g => g.chase(), exit: g => g.calm() });
 *
 * Set the field to change state: the change is entered at the next `run` (the old state's exit, the new one's enter,
 * then its simulate).
 */
export class StateMachine {
    constructor() { }
    static of(_state) { return new StateMachine(); }
    state(_value, _methods = {}) { return this; }
    run(_agent) { throw simulatedOnly("StateMachine.run"); }
    restart(_agent) { throw simulatedOnly("StateMachine.restart"); }
    ticksIn(_agent) { throw simulatedOnly("StateMachine.ticksIn"); }
}
//# sourceMappingURL=state-machines.js.map