import type { EntityTarget, PlayerID, SimulatedClass } from "./authoring.js";
/** A set of players permitted to receive simulated state. */
export declare class Audience {
    /** Every player in the match. */
    static readonly all: Audience;
    /** No players. */
    static readonly none: Audience;
    /** An audience containing only `player`. */
    static only(_player: PlayerID): Audience;
    /** An audience containing every player in `players`. */
    static from(_players: readonly PlayerID[]): Audience;
    /** Adds `player` to this writable audience. */
    add(_player: PlayerID): void;
    /** Removes `player` from this writable audience. */
    remove(_player: PlayerID): void;
    /** Whether this audience includes `player`. */
    contains(_player: PlayerID): boolean;
}
/** A shared visibility audience handle created by `Visibility.createGroup`. */
export declare class VisibilityGroup {
    /** An empty/unassigned visibility group handle (suitable for field initializers). */
    static readonly none: VisibilityGroup;
    private constructor();
}
/** Controls which players receive simulated entities and components (server-enforced state hiding). */
export declare namespace Visibility {
    /** Creates a match-owned shared visibility group with the given initial audience. */
    function createGroup(_audience: Audience): VisibilityGroup;
    /** Updates a shared visibility group's live audience for every entity and component using it. */
    function set(_group: VisibilityGroup, _audience: Audience): void;
    /** Destroys a shared visibility group. Stale handles remain restricted rather than becoming public. */
    function destroyGroup(_group: VisibilityGroup): void;
    /** Sets an entity's entity-level visibility group. Only players in the group receive the entity. */
    function setGroup(_target: EntityTarget, _group: VisibilityGroup): void;
    /** Restricts a specific simulated class/component on `target` to an `Audience` or `VisibilityGroup`. */
    function setComponent(_target: EntityTarget, _component: SimulatedClass, _audienceOrGroup: Audience | VisibilityGroup): void;
    /** Removes a per-component visibility override so it follows the entity's audience again. */
    function resetComponent(_target: EntityTarget, _component: SimulatedClass): void;
}
//# sourceMappingURL=visibility.d.ts.map