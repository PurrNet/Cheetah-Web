import { type SimulatedHost } from "./authoring.js";
/** The components the page's view of `componentName` is read of. */
export declare function componentsRead(componentName: string): string[];
/** An entity's physics component as the page reads it, frozen: the match's of the last frame. */
export declare function componentView(host: SimulatedHost, entity: object, componentName: string): object | undefined;
/**
 * A collider that is an entity of its own, which `car` keeps in `kept` (a wheel, a second collider of a kind), as the
 * page reads it: a wheel the same object for as long as it's there, another a frozen view as componentView's.
 */
export declare function partView(host: SimulatedHost, car: object, kept: string, componentName: string): object | undefined;
//# sourceMappingURL=components.d.ts.map