import type { NavMember, NavPart } from "./agents.js";
import { type PType } from "./model.js";
export declare const LINK_PART: NavPart;
/** Those that say where its ends are: the point, and the entity whose place goes before it. */
export declare const LINK_ENDS: readonly [readonly ["startPoint", "startTransform", "begins"], readonly ["endPoint", "endTransform", "leads"]];
/**
 * A `Navigation.LinkInfo` with these of its fields said, and the rest as Unity's defaults and rules have it: it's joined to ground no
 * further off than those who walk there are wide and step up, and its entity's scale is nothing to it. `cost`: a meter's, where that
 * isn't its area's.
 */
export declare function linkInfo(fields: readonly string[], area?: number, cost?: string): string;
/** What makes a link of another with `changes` over it (`{ ...this.jump, width: 2 }`): a function's name, and its lines. */
export declare function linkFrom(changes: readonly {
    readonly name: string;
    readonly member: NavMember;
}[]): readonly [string, readonly string[]];
export declare const LINK_SUPPORT: Readonly<Record<string, readonly string[]>>;
/** What an OffMeshLinkData has, and why what Unity's has besides is refused. */
export declare const LINK_DATA_FIELDS: Readonly<Record<string, PType>>;
export declare const LINK_DATA_REFUSED: Readonly<Record<string, string>>;
//# sourceMappingURL=links.d.ts.map