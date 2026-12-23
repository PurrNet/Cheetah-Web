// What the packages refuse, each with a code a page can test (`error.code`) and a message that says what to do: a
// person or an agent reading it fixes the page with it, without reading these sources.
export class PurrError extends Error {
    /** Stable code identifying the failure. */
    code;
    at;
    trace;
    reason;
    output;
    constructor(code, message, options) {
        super(`${code}: ${message}`, options?.cause === undefined ? undefined : { cause: options.cause });
        this.name = "PurrError";
        this.code = code;
        if (options?.at)
            this.at = options.at;
        if (options?.trace)
            this.trace = options.trace;
        if (options?.reason !== undefined)
            this.reason = options.reason;
        if (options?.output)
            this.output = options.output;
    }
}
/** A value as a message names it: its kind and, for a short one, itself. */
export function described(value) {
    if (value === null)
        return "null";
    if (value === undefined)
        return "undefined";
    if (typeof value === "string")
        return value.length > 40 ? "a string" : JSON.stringify(value);
    if (typeof value === "function")
        return `a function${value.name ? ` (${value.name})` : ""}`;
    if (typeof value === "object") {
        const name = value.constructor?.name;
        return name && name !== "Object" ? `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}` : "an object";
    }
    return String(value);
}
//# sourceMappingURL=errors.js.map