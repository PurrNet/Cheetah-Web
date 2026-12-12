// Direct state hiding (`Visibility`, `Audience`, `VisibilityGroup`) in simulated TypeScript.
// Lowers directly to Purr's built-in Visibility / Audience / VisibilityGroup types.

import type { EntityTarget, PlayerID, SimulatedClass } from "./authoring.js";

function simulatedOnly(what: string): Error {
    return new Error(`${what} runs inside the match (compiled by @purrnet/vite)`);
}

/** A set of players permitted to receive simulated state. */
export class Audience {
    /** Every player in the match. */
    static readonly all: Audience = new Audience();
    /** No players. */
    static readonly none: Audience = new Audience();

    /** An audience containing only `player`. */
    static only(_player: PlayerID): Audience {
        throw simulatedOnly("Audience.only");
    }

    /** An audience containing every player in `players`. */
    static from(_players: readonly PlayerID[]): Audience {
        throw simulatedOnly("Audience.from");
    }

    /** Adds `player` to this writable audience. */
    add(_player: PlayerID): void {
        throw simulatedOnly("Audience.add");
    }

    /** Removes `player` from this writable audience. */
    remove(_player: PlayerID): void {
        throw simulatedOnly("Audience.remove");
    }

    /** Whether this audience includes `player`. */
    contains(_player: PlayerID): boolean {
        throw simulatedOnly("Audience.contains");
    }
}

/** A shared visibility audience handle created by `Visibility.createGroup`. */
export class VisibilityGroup {
    /** An empty/unassigned visibility group handle (suitable for field initializers). */
    static readonly none: VisibilityGroup = new VisibilityGroup();
    private constructor() {}
}

/** Controls which players receive simulated entities and components (server-enforced state hiding). */
export namespace Visibility {
    /** Creates a match-owned shared visibility group with the given initial audience. */
    export function createGroup(_audience: Audience): VisibilityGroup {
        throw simulatedOnly("Visibility.createGroup");
    }

    /** Updates a shared visibility group's live audience for every entity and component using it. */
    export function set(_group: VisibilityGroup, _audience: Audience): void {
        throw simulatedOnly("Visibility.set");
    }

    /** Destroys a shared visibility group. Stale handles remain restricted rather than becoming public. */
    export function destroyGroup(_group: VisibilityGroup): void {
        throw simulatedOnly("Visibility.destroyGroup");
    }

    /** Sets an entity's entity-level visibility group. Only players in the group receive the entity. */
    export function setGroup(_target: EntityTarget, _group: VisibilityGroup): void {
        throw simulatedOnly("Visibility.setGroup");
    }

    /** Restricts a specific simulated class/component on `target` to an `Audience` or `VisibilityGroup`. */
    export function setComponent(_target: EntityTarget, _component: SimulatedClass, _audienceOrGroup: Audience | VisibilityGroup): void {
        throw simulatedOnly("Visibility.setComponent");
    }

    /** Removes a per-component visibility override so it follows the entity's audience again. */
    export function resetComponent(_target: EntityTarget, _component: SimulatedClass): void {
        throw simulatedOnly("Visibility.resetComponent");
    }
}
