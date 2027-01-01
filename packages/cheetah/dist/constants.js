// The page's constants that the match reads: `const RULES = { lives: 3 }`, with RULES.lives in simulated code. The match has the
// number as the game was built, so a line of the page's that changes it would do so on this page alone. @purrnet/vite finds most of
// those lines as it builds. One that it can't, like a library's that writes in what it's given, throws here as it runs.
import { PurrError } from "./errors.js";
/** @internal `value`, of which these `parts` can't change from here on. Nothing else of it is touched. `name`: what the page calls it. */
export function lockConstant(value, parts, name) {
    for (const part of parts)
        lock(value, part, name);
    return value;
}
function lock(value, [key, ...rest], name) {
    if (typeof value !== "object" && typeof value !== "function" || value === null)
        return;
    if (key === undefined)
        return lockWhole(value, name);
    if (key === null) {
        Object.freeze(value);
        for (const one of Object.values(value))
            lock(one, rest, name);
        return;
    }
    const has = Object.getOwnPropertyDescriptor(value, key);
    if (!has || !("value" in has))
        return;
    // (One with an object stays configurable: a Proxy may give no other for what isn't, and a page that wraps CONFIG in one gives CONFIG.ship wrapped too)
    const holds = typeof has.value === "object" && has.value !== null;
    Object.defineProperty(value, key, holds ? { writable: false } : { writable: false, configurable: false });
    lock(has.value, rest, name);
}
function lockWhole(value, name) {
    if (value instanceof Map || value instanceof Set) {
        const no = () => { throw new PurrError("PWB0015", `${name} can't change: the match reads it. Make it a static field of a simulated class.`); };
        for (const method of ["set", "add", "delete", "clear"])
            if (method in value)
                Object.defineProperty(value, method, { value: no });
    }
    else
        Object.freeze(value);
    for (const one of value instanceof Map || value instanceof Set ? value.values() : Object.values(value))
        if (typeof one === "object" && one !== null)
            lockWhole(one, name);
}
//# sourceMappingURL=constants.js.map