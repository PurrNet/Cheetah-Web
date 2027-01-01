/** How well a `PurrNavMeshAgent` goes around the others and what's in the way, by the names of Unity's. */
export var ObstacleAvoidanceType;
(function (ObstacleAvoidanceType) {
    /** It goes around nobody, and is only kept from standing in the others. */
    ObstacleAvoidanceType[ObstacleAvoidanceType["NoObstacleAvoidance"] = 0] = "NoObstacleAvoidance";
    /** It goes around few of those near it. */
    ObstacleAvoidanceType[ObstacleAvoidanceType["LowQualityObstacleAvoidance"] = 1] = "LowQualityObstacleAvoidance";
    /** It goes around more of those near it. */
    ObstacleAvoidanceType[ObstacleAvoidanceType["MedQualityObstacleAvoidance"] = 2] = "MedQualityObstacleAvoidance";
    /** It goes around most of those near it. */
    ObstacleAvoidanceType[ObstacleAvoidanceType["GoodQualityObstacleAvoidance"] = 3] = "GoodQualityObstacleAvoidance";
    /** It goes around the most of those near it. */
    ObstacleAvoidanceType[ObstacleAvoidanceType["HighQualityObstacleAvoidance"] = 4] = "HighQualityObstacleAvoidance";
})(ObstacleAvoidanceType || (ObstacleAvoidanceType = {}));
//# sourceMappingURL=avoidance.js.map