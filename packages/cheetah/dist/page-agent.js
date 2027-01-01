// The match's agent as the page has it (`dog.agent`, a @view's parameter): a PurrNavMeshAgent whose members are the last
// frame's. How far it has to go and where its path's corners are is worked out as the package's functions do
// (packages/navigation/agent.purr and link.purr: Remaining, StatusOf, CornersOf, SteeringTarget, Destination, LinkOf, NextLink). What
// changes it is the match's (nav-agent.ts).
import { ObstacleAvoidanceType } from "./avoidance.js";
import { PurrError } from "./errors.js";
import { Quat, Vec3 } from "./math.js";
import { PurrNavMeshAgent } from "./nav-agent.js";
import { NO_LINK } from "./nav-link.js";
import { PathStatus } from "./navigation.js";
import { linkData } from "./page-link.js";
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
/** ...and of another ground's. */
const outOfSpace = ({ position, rotation }, p) => rotation.rotate(p).add(position);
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
/** The link it's on. One that doesn't cross by itself isn't until it stands where that begins. */
const overOf = ({ way, crossesLinks }) => way.over?.any && (crossesLinks !== false || way.over.begun) ? way.over : undefined;
/** The end of its path, or where it stands. */
function pathEnd(agent, row) {
    const path = pathOf(row.way), last = path?.ahead?.at(-1);
    if (last)
        return outOfSpace(last, last.corners.at(-1));
    return path ? outOf(row.way, path.corners.at(-1)) : stands(agent, row);
}
function remaining({ way }) {
    const path = pathOf(way);
    if (!path)
        return way.placed && !way.wants ? 0 : ENDLESS;
    const from = way.out ? way.exit : way.at; // (Out of the hole that was cut around it first)
    let left = way.at.distance(from) + path.corners[path.next].distance(from) + (path.beyond ?? 0) + (path.after ?? 0);
    for (let i = path.next + 1; i < path.corners.length; i++)
        left += path.corners[i].sub(path.corners[i - 1]).length();
    if (way.over?.any) { // Over its link first, which it may still have to come to the end of
        const mouth = way.over.begun ? way.position : outOfSpace(way.over, way.over.by.from);
        left += way.position.distance(mouth) + mouth.distance(outOf(way, way.at));
    }
    return left;
}
/** Each member as it's read of the row, and what it is where the match has none of its entity any more. */
const READS = {
    speed: [row => row.speed, 3.5],
    angularSpeed: [row => row.angularSpeed, 120],
    acceleration: [row => row.acceleration, 8],
    stoppingDistance: [row => row.stoppingDistance, 0],
    autoBraking: [row => row.autoBraking, true],
    autoRepath: [row => row.way.repaths, true],
    autoTraverseOffMeshLink: [row => row.crossesLinks ?? true, true],
    baseOffset: [row => row.baseOffset, 0],
    radius: [row => row.radius, 0.5],
    height: [row => row.height, 2],
    areaMask: [row => row.way.mask, -1],
    obstacleAvoidanceType: [row => row.avoidance, ObstacleAvoidanceType.HighQualityObstacleAvoidance],
    avoidancePriority: [row => row.priority, 50],
    updatePosition: [row => row.updatePosition, true],
    updateRotation: [row => row.updateRotation, true],
    enabled: [row => row.enabled, false],
    isStopped: [row => row.stopped, false],
    velocity: [row => row.velocity, Vec3.zero],
    destination: [(row, agent) => {
            const path = pathOf(row.way);
            if (!path)
                return row.way.wants ? row.way.destination : stands(agent, row);
            const last = path.ahead?.at(-1);
            return path.status !== PathStatus.Complete ? pathEnd(agent, row) : last ? outOfSpace(last, path.goal) : outOf(row.way, path.goal);
        }, Vec3.zero],
    nextPosition: [(row, agent) => row.way.placed ? row.way.position.add(lift(agent, row)) : entityAt(agent), Vec3.zero],
    desiredVelocity: [row => row.desired, Vec3.zero],
    hasPath: [row => row.way.route.any, false],
    pathPending: [({ way }) => way.route.stale && way.repaths, false],
    isPathStale: [row => row.way.route.stale, false],
    pathStatus: [row => row.way.route.any && row.way.placed ? row.way.route.status
            : row.way.placed && !row.way.wants ? PathStatus.Complete : PathStatus.Invalid, PathStatus.Invalid],
    remainingDistance: [remaining, 0],
    corners: [({ way }) => {
            const path = pathOf(way);
            if (!path)
                return way.placed ? Object.freeze([way.position]) : NO_CORNERS;
            const corners = [way.position];
            const add = (p) => { if (corners[corners.length - 1].sub(p).lengthSq() >= 1e-12)
                corners.push(p); }; // (Not the one it stands on)
            if (way.over?.any)
                add(outOf(way, way.at));
            for (const corner of path.corners.slice(path.next))
                add(outOf(way, corner));
            for (const leg of path.ahead ?? [])
                for (const corner of leg.corners)
                    add(outOfSpace(leg, corner));
            return Object.freeze(corners);
        }, NO_CORNERS],
    isOnNavMesh: [row => row.way.placed, false],
    steeringTarget: [(row, agent) => {
            if (row.way.over?.any)
                return outOf(row.way, row.way.at);
            if (row.way.out)
                return outOf(row.way, row.way.exit);
            const path = pathOf(row.way);
            return path ? outOf(row.way, path.corners[path.next]) : stands(agent, row);
        }, Vec3.zero],
    pathEndPosition: [(row, agent) => pathEnd(agent, row), Vec3.zero],
    isOnOffMeshLink: [row => !!overOf(row), false],
    currentOffMeshLinkData: [(row, agent) => {
            const over = overOf(row);
            return linkData(agent[OF].host, over?.by, over ? outOfSpace(over, over.by.from) : Vec3.zero, over ? outOf(row.way, row.way.at) : Vec3.zero);
        }, NO_LINK],
    nextOffMeshLinkData: [({ way }, agent) => {
            const next = way.route.any ? way.route.ahead?.[0] : undefined;
            return linkData(agent[OF].host, next?.by, next ? outOf(way, next.by.from) : Vec3.zero, next ? outOfSpace(next, next.corners[0]) : Vec3.zero);
        }, NO_LINK],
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
    ...Object.fromEntries(["setDestination", "resetPath", "warp", "move", "completeOffMeshLink", "activateCurrentOffMeshLink"].map(name => [name, {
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