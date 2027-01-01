// What a call hands a method: a value for each parameter, or none for one it leaves out (`hit(by?: i32)`, `hit(by: i32 = 1)`),
// which Purr's `T?` says. A default is worked out in the method, as JavaScript does: at each call that needs it, after every
// value the call gives. Methods that stand in for each other are called through one signature.
import { sameType } from "./model.js";
import { leftOut, valueOf } from "./maybe.js";
/** What a call hands `p`: none where it leaves it out. */
export function handedType(p) {
    return p.given ?? p.type;
}
/** The fewest values a call of `method` gives. */
export function leastGiven(params) {
    let least = params.length;
    while (least > 0 && params[least - 1].loose)
        least--;
    return least;
}
/** What `a` and `b` can both be handed as: null where nothing is. */
function wider(a, b) {
    if (sameType(a, b))
        return a;
    return sameType(valueOf(a), valueOf(b)) ? a.k === "maybe" ? a : b : null;
}
/** Of the topmost method: looked for once, as every call of any of them asks. */
const standing = new WeakMap();
/** The method `name` of each class that stands in for the same one. */
function standingIn(tree, method) {
    const own = (cls) => cls.methods.find(m => m.name === method.name && !m.isStatic && m.kind === "helper");
    const isAlone = method.isStatic || method.kind !== "helper" || method.owner.kind === "plain" || !!method.begins;
    let root = method;
    if (!isAlone)
        for (let at = method.owner.base; at; at = at.base)
            root = own(at) ?? root;
    let roots = standing.get(tree);
    if (!roots)
        standing.set(tree, roots = new Map());
    let found = roots.get(root);
    if (!found) {
        const all = isAlone ? [method] : tree.subtree(root.owner).flatMap(cls => own(cls) ?? []), most = Math.max(...all.map(m => m.params.length));
        roots.set(root, found = { all, places: Array.from({ length: most }, (_, i) => {
                const those = all.flatMap(m => m.params[i] ?? []), first = those[0];
                return { first, type: those.reduce((type, p) => type && wider(type, handedType(p)), handedType(first)) };
            }) });
    }
    return found;
}
/** What every call of `method`, or of one that stands in for it, hands over. */
export function handsOf(tree, method) {
    return standingIn(tree, method).places.map(({ first, type }, i) => {
        const own = method.params[i] ?? null, left = own ? null : leftOut(first.type);
        return { name: own?.name ?? `purrMore${i}`, type: (own ? type : type && left && wider(left, type)) ?? handedType(own ?? first), of: own };
    });
}
/** The parameter of `method` that needs a value where a call may leave it out: a call goes by the method above it, which says so. */
export function neededBelow(tree, method) {
    for (const above of standingIn(tree, method).all) {
        if (above === method || !tree.isUnder(method.owner, above.owner))
            continue;
        const needs = method.params.find((p, i) => !p.loose && above.params[i]?.loose);
        if (needs)
            return { needs, above };
    }
    return null;
}
//# sourceMappingURL=params.js.map