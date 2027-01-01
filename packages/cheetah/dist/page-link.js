// The match's link as the page has it (`ladder.link`, a @view's parameter): a PurrNavMeshLink whose members are the last frame's. And
// what of a link an agent has (page-agent.ts), and a link's settings where a simulated class keeps them. What changes any of it is the
// match's (nav-link.ts).
import { entityOfObject } from "./authoring.js";
import { PurrError } from "./errors.js";
import { Vec3 } from "./math.js";
import { NO_LINK, PurrNavMeshLink } from "./nav-link.js";
import { bindPlain } from "./values.js";
export const LINK = "Navigation.Link";
/** Those that `Navigation.setLinks` gave an entity. */
const LINKS = "Navigation.Links";
const OF = Symbol("purr.link");
/** Whether a LinkInfo costs what its area does: its own `area` in link.purr is -1 where it doesn't, and its area as it's said is its mask's. */
const BY_AREA = Symbol("purr.byArea");
/** Each setting as it's read of a LinkInfo, and what it is where the match has none of its entity any more. */
const SETTINGS = {
    startPoint: [info => info.start, Vec3.zero],
    endPoint: [info => info.end, Vec3.zero],
    startTransform: [info => info.startOf, null],
    endTransform: [info => info.endOf, null],
    width: [info => info.width, 0],
    bidirectional: [info => info.bothWays, true],
    activated: [info => !info.closed, false],
    costModifier: [info => info[BY_AREA] ? -1 : info.cost, -1],
    area: [info => 31 - Math.clz32(info.mask & -info.mask), 0],
    enabled: [info => info.enabled, false],
};
/** A LinkInfo by the names of PurrNavMeshLinkOptions, wherever the page reads one (`level.jumps[0].endPoint`). */
const PAGE_INFO = Object.create(Object.prototype, Object.fromEntries(Object.entries(SETTINGS)
    .filter(([name]) => name !== "width" && name !== "enabled") // (The same there)
    .map(([name, [read]]) => [name, {
        get() { return read(this); },
        ...name === "area" ? { set(area) { Object.defineProperty(this, BY_AREA, { value: area >= 0 }); } } : {},
    }])));
bindPlain({ prototype: PAGE_INFO }, "Navigation.LinkInfo");
const refused = (name) => new PurrError("PWB0015", `The page can't set link.${name}: the link is the match's. ` + (name === "occupied"
    ? "The match works out whether an agent is on it."
    : "Change it in a @simulate or @command method that asks for the PurrNavMeshLink, and call that command from here."));
const PAGE_LINK = Object.create(PurrNavMeshLink.prototype, {
    ...Object.fromEntries(Object.entries(SETTINGS).map(([name, [read, without]]) => [name, {
            enumerable: true,
            get() {
                const { host, entity } = this[OF], row = host.valuesByName(entity, LINK);
                return row ? read(row.info) : without;
            },
            set() { throw refused(name); },
        }])),
    occupied: {
        enumerable: true,
        get() {
            const { host, entity } = this[OF];
            return host.entitiesOf("Navigation.Agent").some(agent => {
                const { any, by } = host.valuesByName(agent, "Navigation.Agent").way.over;
                return any && by.index < 0 && rowOf(by.link) === entity;
            });
        },
        set() { throw refused("occupied"); },
    },
});
/** The entity that an object of the page's stands for. */
const rowOf = (object) => object && (entityOfObject(object) ?? object);
const links = new WeakMap();
/** An entity's PurrNavMeshLink, the same object for as long as it's there; undefined where it has none. */
export function linkView(host, entity) {
    if (host.componentField(entity, LINK, "zUp") === undefined)
        return undefined;
    let link = links.get(entity);
    if (!link || link[OF].host !== host) {
        links.set(entity, link = Object.create(PAGE_LINK, { [OF]: { value: { host, entity } } }));
    }
    return link;
}
/** A link that an agent has, from where on the ground it goes over it to where, as link.purr's Told and LinkOpen have it. */
export function linkData(host, by, from, to) {
    if (!by?.any)
        return NO_LINK;
    const on = rowOf(by.link), given = by.index >= 0;
    const row = on ? host.valuesByName(on, given ? LINKS : LINK) : undefined;
    const info = given ? row?.all[by.index] : row?.info, seen = given ? row?.seen[by.index] : row?.seen;
    let ends = by.back ? [to, from] : [from, to];
    if (seen?.on)
        ends = [seen.start.add(seen.aside.scale(by.along)), seen.end.add(seen.aside.scale(by.along))];
    return Object.freeze({
        valid: true, activated: !!info && info.enabled && !info.closed, startPos: ends[by.back ? 1 : 0], endPos: ends[by.back ? 0 : 1],
        owner: by.link,
    });
}
//# sourceMappingURL=page-link.js.map