import type { SimulatedHost } from "./authoring.js";
import { PurrNavMeshObstacle } from "./nav-obstacle.js";
export declare const OBSTACLE = "Navigation.Obstacle";
/** An entity's PurrNavMeshObstacle, the same object for as long as it's there; undefined where it has none. */
export declare function obstacleView(host: SimulatedHost, entity: object): PurrNavMeshObstacle | undefined;
//# sourceMappingURL=page-obstacle.d.ts.map