import { type SimulatedHost } from "./authoring.js";
import { Vec3 } from "./math.js";
import { PurrNavMeshLink, type OffMeshLinkData } from "./nav-link.js";
export declare const LINK = "Navigation.Link";
export interface Crossing {
    readonly any: boolean;
    readonly link: object | null;
    readonly index: number;
    readonly back: boolean;
    readonly along: number;
    readonly from: Vec3;
}
/** An entity's PurrNavMeshLink, the same object for as long as it's there; undefined where it has none. */
export declare function linkView(host: SimulatedHost, entity: object): PurrNavMeshLink | undefined;
/** A link that an agent has, from where on the ground it goes over it to where, as link.purr's Told and LinkOpen have it. */
export declare function linkData(host: SimulatedHost, by: Crossing | undefined, from: Vec3, to: Vec3): OffMeshLinkData;
//# sourceMappingURL=page-link.d.ts.map