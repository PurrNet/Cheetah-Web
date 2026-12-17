// Direct state hiding (`Visibility`, `Audience`, `VisibilityGroup`) in simulated TypeScript.
// Lowers directly to Purr's built-in Visibility / Audience / VisibilityGroup types.
function simulatedOnly(what) {
    return new Error(`${what} only works in simulated code`);
}
/** A set of players who receive something. */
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
/** A group of players that entities can share, made with `Visibility.createGroup`. */
export class VisibilityGroup {
    /** No group. Use it as a field's starting value. */
    static none = new VisibilityGroup();
    constructor() { }
}
/** Controls which players receive entities and components. The server never sends hidden state. */
export var Visibility;
(function (Visibility) {
    /** Makes a group with these players. */
    function createGroup(_audience) {
        throw simulatedOnly("Visibility.createGroup");
    }
    Visibility.createGroup = createGroup;
    /** Changes who is in a group, for everything that uses it. */
    function set(_group, _audience) {
        throw simulatedOnly("Visibility.set");
    }
    Visibility.set = set;
    /** Destroys a group. Anything still using it stays hidden. */
    function destroyGroup(_group) {
        throw simulatedOnly("Visibility.destroyGroup");
    }
    Visibility.destroyGroup = destroyGroup;
    /** Sets an entity's group. Only its players receive the entity. */
    function setGroup(_target, _group) {
        throw simulatedOnly("Visibility.setGroup");
    }
    Visibility.setGroup = setGroup;
    /** Sends one component of `target` only to these players. */
    function setComponent(_target, _component, _audienceOrGroup) {
        throw simulatedOnly("Visibility.setComponent");
    }
    Visibility.setComponent = setComponent;
    /** Removes a component's own setting, so it follows the entity again. */
    function resetComponent(_target, _component) {
        throw simulatedOnly("Visibility.resetComponent");
    }
    Visibility.resetComponent = resetComponent;
})(Visibility || (Visibility = {}));
//# sourceMappingURL=visibility.js.map