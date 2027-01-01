import type { NavPart } from "./agents.js";
export declare const OBSTACLE_PART: NavPart;
/** The options that only one with a hole goes by. */
export declare const CARVING_OPTIONS: readonly string[];
/** The functions that make one of a size, as those of the package change one there is (code.ts: obstacleMade). */
export declare const OBSTACLE_SIZES: {
    readonly size: readonly ["purrObstacleOfSize", "float3", "SetObstacleSize"];
    readonly radius: readonly ["purrObstacleOfRadius", "float", "SetObstacleRadius"];
    readonly height: readonly ["purrObstacleOfHeight", "float", "SetObstacleHeight"];
};
export declare const OBSTACLE_SUPPORT: Readonly<Record<string, readonly string[]>>;
//# sourceMappingURL=obstacles.d.ts.map