// A way on the match's ground that one doesn't walk (`packages/navigation`, `Navigation.Link`): a jump, a ladder, a drop, a dock to a
// ferry, by the names and with the defaults of Unity's NavMeshLink. Attach one to an entity with
// `defineEntity({ link: new PurrNavMeshLink({ ... }), ... })` and ask for it in a simulated method
// (`@simulate check(link: PurrNavMeshLink)`), or give any entity any number of them with `Navigation.setLinks`.
import { PHYSICS_COMPONENT } from "./authoring.js";
import { Vec3 } from "./math.js";
/** A way from one place on the match's ground to another: paths lead over it, and agents cross it by themselves. */
export class PurrNavMeshLink {
    [PHYSICS_COMPONENT] = "Navigation.Link";
    /** Where it begins, in the entity's own space: it moves and turns with that, and isn't sized with it. */
    startPoint;
    /** Where it leads, in the entity's own space. */
    endPoint;
    /** Another entity whose place is where it begins, instead of `startPoint`. */
    startTransform;
    /** Another entity whose place is where it leads, instead of `endPoint`. */
    endTransform;
    /** How wide it is, in meters, across the way it goes. */
    width;
    /** Whether it leads back too. */
    bidirectional;
    /** Whether anyone may go into it. Who's on it goes on. */
    activated;
    /** What a meter of it costs. Below 0, what one of its `area` does. */
    costModifier;
    /** Its area, 0 to 31: those whose `areaMask` has it may take it. */
    area;
    /** Whether it's there. Who's on it goes on. */
    enabled;
    /** Whether an agent is on it now. */
    occupied = false;
    constructor(options = {}) {
        this.startPoint = options.startPoint ?? Vec3.zero;
        this.endPoint = options.endPoint ?? Vec3.zero;
        this.startTransform = options.startTransform ?? null;
        this.endTransform = options.endTransform ?? null;
        this.width = options.width ?? 0;
        this.bidirectional = options.bidirectional ?? true;
        this.activated = options.activated ?? true;
        this.costModifier = options.costModifier ?? -1;
        this.area = options.area ?? 0;
        this.enabled = options.enabled ?? true;
    }
}
/** @internal What an agent has where there's no link. */
export const NO_LINK = Object.freeze({ valid: false, activated: false, startPos: Vec3.zero, endPos: Vec3.zero, owner: null });
//# sourceMappingURL=nav-link.js.map