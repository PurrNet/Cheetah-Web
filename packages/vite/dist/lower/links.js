// PurrNavMeshLink in simulated TypeScript, on the Navigation package's Link: what each of its members is in the package's words, one
// that's made, and what an agent has of the link it's on. It's read, set and referred to as an agent is (agents.ts).
import { BOOL, FLOAT, INT, purrType, VEC3 } from "./model.js";
const setting = (name, type) => ({ type, field: `info.${name}` });
/** Any entity's place, or null. */
const PLACE = { k: "entity", of: null };
const MEMBERS = {
    startPoint: setting("start", VEC3),
    endPoint: setting("end", VEC3),
    startTransform: setting("startOf", PLACE),
    endTransform: setting("endOf", PLACE),
    width: { ...setting("width", FLOAT), range: { least: 0, most: Infinity, said: "from 0 up", asGiven: true } },
    bidirectional: setting("bothWays", BOOL),
    activated: { ...setting("closed", BOOL), opposite: true },
    costModifier: { type: FLOAT, read: "Navigation.LinkCostOf({0}.info)", set: "Navigation.SetLinkCost({0}.info, {2})" },
    area: { type: INT, read: "Navigation.LinkAreaOf({0}.info)", set: "Navigation.SetLinkArea({0}.info, {2})", range: { least: 0, most: 31, said: "from 0 to 31" } },
    enabled: setting("enabled", BOOL),
    occupied: { type: BOOL, read: "Navigation.LinkBusy({1})", why: "The match works out whether an agent is on it. Remove this line." },
};
const MOVES = "isn't needed: a link always moves with its entity. Remove this line.";
export const LINK_PART = {
    name: "PurrNavMeshLink", component: "Navigation.Link", members: MEMBERS,
    options: Object.keys(MEMBERS).filter(name => name !== "occupied"), methods: {},
    refused: {
        updateLink: MOVES, autoUpdate: MOVES,
        agentTypeID: "isn't the match's: every agent walks the ground Navigation.setGround gives. Give the link an area, and leave that out of the areaMask of those who can't take it.",
    },
    like: "check(link: PurrNavMeshLink)",
};
/** Those that say where its ends are: the point, and the entity whose place goes before it. */
export const LINK_ENDS = [["startPoint", "startTransform", "begins"], ["endPoint", "endTransform", "leads"]];
/**
 * A `Navigation.LinkInfo` with these of its fields said, and the rest as Unity's defaults and rules have it: it's joined to ground no
 * further off than those who walk there are wide and step up, and its entity's scale is nothing to it. `cost`: a meter's, where that
 * isn't its area's.
 */
export function linkInfo(fields, area = 0, cost) {
    return `Navigation.LinkInfo { ${[
        ...fields, `mask = ${area ? `1 << ${area}` : "1"}`, cost === undefined ? `area = ${area}` : `cost = ${cost}`, "reach = -1.0", "rise = -1.0", "sized = false",
    ].join(", ")} }`;
}
/** What makes a link of another with `changes` over it (`{ ...this.jump, width: 2 }`): a function's name, and its lines. */
export function linkFrom(changes) {
    const fn = `purrLinkFrom_${changes.map(c => c.name).join("_")}`;
    return [fn, [
            `Navigation.LinkInfo ${fn}(${["Navigation.LinkInfo link", ...changes.map(c => `${purrType(c.member.type)} ${c.name}`)].join(", ")})`,
            "{",
            "    mut Navigation.LinkInfo made = link;",
            ...changes.map(({ name, member: { field, set, opposite } }) => `    ${field ? `${field.replace("info", "made")} = ${opposite ? "!" : ""}${name}`
                : set.replace("{0}.info", "made").replace("{2}", name)};`),
            "    return made;",
            "}",
        ]];
}
export const LINK_SUPPORT = {
    // One whose area or cost only the game knows
    purrLinkWith: [
        "Navigation.LinkInfo purrLinkWith(Navigation.LinkInfo link, int area, float metre)",
        "{",
        "    mut Navigation.LinkInfo made = link;",
        "    Navigation.SetLinkArea(made, area);",
        "    Navigation.SetLinkCost(made, metre);",
        "    return made;",
        "}",
    ],
    purrLinkData: [
        "struct PurrLinkData { bool valid; bool activated; float3 startPos; float3 endPos; Entity owner; }",
        "PurrLinkData purrLinkData(Navigation.LinkCrossing by)",
        "{",
        "    return PurrLinkData { valid = by.any, activated = Navigation.LinkOpen(by), startPos = by.entry, endPos = by.exit, owner = by.link };",
        "}",
    ],
};
/** What an OffMeshLinkData has, and why what Unity's has besides is refused. */
export const LINK_DATA_FIELDS = { valid: BOOL, activated: BOOL, startPos: VEC3, endPos: VEC3, owner: PLACE };
export const LINK_DATA_REFUSED = {
    linkType: "isn't the match's: every link is one the game made. Use owner, the entity whose link it is.",
    offMeshLink: "isn't the match's. Use owner, the entity whose link it is.",
};
//# sourceMappingURL=links.js.map