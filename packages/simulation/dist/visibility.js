// Direct state hiding (`Visibility`, `Audience`, `VisibilityGroup`) in simulated TypeScript.
// Lowers directly to Purr's built-in Visibility / Audience / VisibilityGroup types.
function simulatedOnly(what) {
    return new Error(`${what} runs inside the match (compiled by @purrnet/vite)`);
}
/** A set of players permitted to receive simulated state. */
export class Audience {
    /** Every player in the match. */
    static all = new Audience();
    /** No players. */
    static none = new Audience();
    /** An audience containing only `player`. */
    static only(_player) {
        throw simulatedOnly("Audience.only");
    }
    /** An audience containing every player in `players`. */
    static from(_players) {
        throw simulatedOnly("Audience.from");
    }
    /** Adds `player` to this writable audience. */
    add(_player) {
        throw simulatedOnly("Audience.add");
    }
    /** Removes `player` from this writable audience. */
    remove(_player) {
        throw simulatedOnly("Audience.remove");
    }
    /** Whether this audience includes `player`. */
    contains(_player) {
        throw simulatedOnly("Audience.contains");
    }
}
/** A shared visibility audience handle created by `Visibility.createGroup`. */
export class VisibilityGroup {
    /** An empty/unassigned visibility group handle (suitable for field initializers). */
    static none = new VisibilityGroup();
    constructor() { }
}
/** Controls which players receive simulated entities and components (server-enforced state hiding). */
export var Visibility;
(function (Visibility) {
    /** Creates a match-owned shared visibility group with the given initial audience. */
    function createGroup(_audience) {
        throw simulatedOnly("Visibility.createGroup");
    }
    Visibility.createGroup = createGroup;
    /** Updates a shared visibility group's live audience for every entity and component using it. */
    function set(_group, _audience) {
        throw simulatedOnly("Visibility.set");
    }
    Visibility.set = set;
    /** Destroys a shared visibility group. Stale handles remain restricted rather than becoming public. */
    function destroyGroup(_group) {
        throw simulatedOnly("Visibility.destroyGroup");
    }
    Visibility.destroyGroup = destroyGroup;
    /** Sets an entity's entity-level visibility group. Only players in the group receive the entity. */
    function setGroup(_target, _group) {
        throw simulatedOnly("Visibility.setGroup");
    }
    Visibility.setGroup = setGroup;
    /** Restricts a specific simulated class/component on `target` to an `Audience` or `VisibilityGroup`. */
    function setComponent(_target, _component, _audienceOrGroup) {
        throw simulatedOnly("Visibility.setComponent");
    }
    Visibility.setComponent = setComponent;
    /** Removes a per-component visibility override so it follows the entity's audience again. */
    function resetComponent(_target, _component) {
        throw simulatedOnly("Visibility.resetComponent");
    }
    Visibility.resetComponent = resetComponent;
})(Visibility || (Visibility = {}));
//# sourceMappingURL=visibility.js.map