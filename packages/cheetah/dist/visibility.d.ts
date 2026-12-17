import type { EntityTarget, PlayerID, SimulatedClass } from "./authoring.js";
/** A set of players who receive something. */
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
/** A group of players that entities can share, made with `Visibility.createGroup`. */
export declare class VisibilityGroup {
    /** No group. Use it as a field's starting value. */
    static readonly none: VisibilityGroup;
    private constructor();
}
/** Controls which players receive entities and components. The server never sends hidden state. */
export declare namespace Visibility {
    /** Makes a group with these players. */
    function createGroup(_audience: Audience): VisibilityGroup;
    /** Changes who is in a group, for everything that uses it. */
    function set(_group: VisibilityGroup, _audience: Audience): void;
    /** Destroys a group. Anything still using it stays hidden. */
    function destroyGroup(_group: VisibilityGroup): void;
    /** Sets an entity's group. Only its players receive the entity. */
    function setGroup(_target: EntityTarget, _group: VisibilityGroup): void;
    /** Sends one component of `target` only to these players. */
    function setComponent(_target: EntityTarget, _component: SimulatedClass, _audienceOrGroup: Audience | VisibilityGroup): void;
    /** Removes a component's own setting, so it follows the entity again. */
    function resetComponent(_target: EntityTarget, _component: SimulatedClass): void;
}
//# sourceMappingURL=visibility.d.ts.map