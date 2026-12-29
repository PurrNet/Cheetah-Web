import type { SimulatedHost } from "./authoring.js";
import { PurrNavMeshAgent } from "./nav-agent.js";
export declare const AGENT = "Navigation.Agent";
/** An entity's PurrNavMeshAgent, the same object for as long as it's there; undefined where it has none. */
export declare function agentView(host: SimulatedHost, entity: object): PurrNavMeshAgent | undefined;
//# sourceMappingURL=page-agent.d.ts.map