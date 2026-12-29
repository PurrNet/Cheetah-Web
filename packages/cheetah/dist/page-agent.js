// The match's agent as the page has it (`dog.agent`, a @view's parameter): a PurrNavMeshAgent whose members are the last
// frame's. How far it has to go and where its path's corners are is worked out as the package's functions do
// (packages/navigation/agent.purr: Remaining, StatusOf, CornersOf, Destination). What changes it is the match's
// (nav-agent.ts).
import { PurrError } from "./errors.js";
import { Quat, Vec3 } from "./math.js";
import { PurrNavMeshAgent } from "./nav-agent.js";
import { PathStatus } from "./navigation.js";
export const AGENT = "Navigation.Agent";
const OF = Symbol("purr.agent");
/** The largest f32: how far it is to where no way leads. */
const ENDLESS = Math.fround(3.4028235e38);
const NO_CORNERS = Object.freeze([]);
function rowOf(agent) {
    const { host, entity } = agent[OF];
    return host.valuesByName(entity, AGENT);
}
/** A point of its ground's space in the world. */
const outOf = (way, p) => way.groundRotation.rotate(p).add(way.groundPosition);
/** Its path, where it has one with a corner to walk to. */
const pathOf = ({ route }) => route.any && route.next >= 0 && route.next < route.corners.length ? route : undefined;
/** Where its entity is. */
const entityAt = (agent) => agent[OF].host.positionOf(agent[OF].entity) ?? Vec3.zero;
/** How far above the ground its entity's own place is. */
function lift(agent, row) {
    if (row.baseOffset === 0)
        return Vec3.zero;
    const { host, entity } = agent[OF];
    let scale = 1;
    for (let at = entity; at; at = host.parentOf(at))
        scale *= host.localScaleOf(at)?.y ?? 1;
    return new Vec3(0, row.baseOffset * scale, 0);
}
/** Where it stands on the ground: its entity's feet, before it stands on any. */
const stands = (agent, row) => row.way.placed ? row.way.position : entityAt(agent).sub(lift(agent, row));
/** The end of its path, or where it stands. */
function pathEnd(agent, row) {
    const path = pathOf(row.way);
    return path ? outOf(row.way, path.corners[path.corners.length - 1]) : stands(agent, row);
}
function remaining({ way }) {
    const path = pathOf(way);
    if (!path)
        return way.placed && !way.wants ? 0 : ENDLESS;
    let left = path.corners[path.next].sub(way.at).length();
    for (let i = path.next + 1; i < path.corners.length; i++)
        left += path.corners[i].sub(path.corners[i - 1]).length();
    return left;
}
/** Each member as it's read of the row, and what it is where the match has none of its entity any more. */
const READS = {
    speed: [row => row.speed, 3.5],
    angularSpeed: [row => row.angularSpeed, 120],
    acceleration: [row => row.acceleration, 8],
    stoppingDistance: [row => row.stoppingDistance, 0],
    autoBraking: [row => row.autoBraking, true],
    baseOffset: [row => row.baseOffset, 0],
    radius: [row => row.radius, 0.5],
    height: [row => row.height, 2],
    areaMask: [row => row.way.mask, -1],
    updatePosition: [row => row.updatePosition, true],
    updateRotation: [row => row.updateRotation, true],
    enabled: [row => row.enabled, false],
    isStopped: [row => row.stopped, false],
    velocity: [row => row.velocity, Vec3.zero],
    destination: [(row, agent) => {
            const path = pathOf(row.way);
            if (!path)
                return row.way.wants ? row.way.destination : stands(agent, row);
            return path.status === PathStatus.Complete ? outOf(row.way, path.goal) : pathEnd(agent, row);
        }, Vec3.zero],
    nextPosition: [(row, agent) => row.way.placed ? row.way.position.add(lift(agent, row)) : entityAt(agent), Vec3.zero],
    desiredVelocity: [row => row.desired, Vec3.zero],
    hasPath: [row => row.way.route.any, false],
    pathPending: [() => false, false],
    pathStatus: [row => row.way.route.any && row.way.placed ? row.way.route.status
            : row.way.placed && !row.way.wants ? PathStatus.Complete : PathStatus.Invalid, PathStatus.Invalid],
    remainingDistance: [remaining, 0],
    corners: [({ way }) => {
            const path = pathOf(way);
            if (!path)
                return way.placed ? Object.freeze([way.position]) : NO_CORNERS;
            return Object.freeze([way.position, ...path.corners.slice(path.next).map(p => outOf(way, p))]);
        }, NO_CORNERS],
    isOnNavMesh: [row => row.way.placed, false],
    steeringTarget: [(row, agent) => {
            const path = pathOf(row.way);
            return path ? outOf(row.way, path.corners[path.next]) : stands(agent, row);
        }, Vec3.zero],
    pathEndPosition: [(row, agent) => pathEnd(agent, row), Vec3.zero],
};
/** Said where the page changes one: the match's code alone does. */
const matchs = (what) => new PurrError("PWB0015", `The page can't ${what}: the agent is the match's. ` +
    "Change it in a @simulate or @command method that asks for the PurrNavMeshAgent, and call that command from here.");
const PAGE_AGENT = Object.create(PurrNavMeshAgent.prototype, {
    ...Object.fromEntries(Object.entries(READS).map(([name, [read, without]]) => [name, {
            enumerable: true,
            get() {
                const row = rowOf(this);
                return row ? read(row, this) : without;
            },
            set() { throw matchs(`set agent.${name}`); },
        }])),
    ...Object.fromEntries(["setDestination", "resetPath", "warp", "move"].map(name => [name, {
            value() { throw matchs(`call agent.${name}(...)`); },
        }])),
});
const agents = new WeakMap();
/** An entity's PurrNavMeshAgent, the same object for as long as it's there; undefined where it has none. */
export function agentView(host, entity) {
    if (host.componentField(entity, AGENT, "speed") === undefined)
        return undefined;
    let agent = agents.get(entity);
    if (!agent || agent[OF].host !== host) {
        agents.set(entity, agent = Object.create(PAGE_AGENT, { [OF]: { value: { host, entity } } }));
    }
    return agent;
}
//# sourceMappingURL=page-agent.js.map