// The project's .purr files on the page: `Duel.Player`, `Duel.Hit` and what else a namespace of theirs has, which
// TypeScript knows from purr.generated.d.ts. @purrnet/vite ends game.js with a call of bindShared, so each is there for
// the page's own modules before they run.
import { bindEvent, bindSimulated, MatchEvent, SharedComponent, sendsToMatch } from "./authoring.js";
import { PurrError } from "./errors.js";
import { simulatedOnly } from "./simulated-only.js";
import { numberEnum } from "./values.js";
/** What the page has of each name: a page that takes the game's next build while it runs has the classes of before still. */
const bound = new Map();
function lastOf(name) { return name.slice(name.lastIndexOf(".") + 1); }
function put(name, value) {
    const path = name.split("."), last = path.pop();
    const space = path.reduce((of, one) => (Object.hasOwn(of, one) ? of[one] : of[one] = {}), globalThis);
    space[last] = value;
    bound.set(name, value);
}
function drop(name) {
    const path = name.split("."), last = path.pop();
    const space = path.reduce((of, one) => of?.[one], globalThis);
    delete space?.[last];
    bound.delete(name);
}
/** The class of `name` under `base`: the one there was, so the page's own hold on it stays right. */
function classOf(name, base) {
    const was = bound.get(name);
    if (typeof was === "function" && was.prototype instanceof base)
        return was;
    const type = class extends base {
    };
    Object.defineProperty(type, "name", { value: lastOf(name) });
    return type;
}
function commandOf(game, { name, texts }, perEntity) {
    return Object.freeze({ kind: "command", name, game, perEntity, ...(texts ? { texts } : {}) });
}
const named = (names) => Object.fromEntries(names.map(name => [name, name]));
/** The game the names are of: the build the page started with, whose later ones the simulation knows it by (isOurGame). */
let first;
/** @internal What @purrnet/vite's build ends game.js with, where the project has .purr files. */
export function bindShared(built, info) {
    const game = first = first?.name === built.name ? first : built;
    const gone = new Set(bound.keys());
    const add = (name, value) => {
        gone.delete(name);
        put(name, value);
    };
    for (const [name, members] of Object.entries(info.enums)) {
        numberEnum(name);
        // As TypeScript's own: Item.Sword is its number, and Item[1] its name
        const numbers = {};
        for (const [member, number] of Object.entries(members))
            numbers[numbers[member] = number] = member;
        add(name, Object.freeze(numbers));
    }
    for (const [name, start] of Object.entries(info.structs)) {
        const type = class {
            constructor() {
                if (typeof start === "string") {
                    throw new PurrError("PWB0015", `The page can't make a new ${name}(), as only the match works out how it starts: ${start}. ` +
                        `Write an object with each of its fields, or give it in the .purr file as a number, true or false, a text, an enum's member or a vector of numbers.`);
                }
                Object.assign(this, start());
            }
        };
        Object.defineProperty(type, "name", { value: lastOf(name) });
        add(name, type);
    }
    for (const [name, fields] of Object.entries(info.events)) {
        const type = classOf(name, MatchEvent);
        bindEvent(type, { name, game, fields: named(fields) });
        add(name, type);
    }
    for (const [name, { fields, commands }] of Object.entries(info.components)) {
        const type = classOf(name, SharedComponent);
        for (const member of Object.getOwnPropertyNames(type.prototype)) {
            if (member !== "constructor")
                delete type.prototype[member];
        }
        bindSimulated(type, {
            name, game, component: Object.freeze({ kind: "component", name, game }), statics: null, fields: named(fields), staticFields: {},
            commands: Object.fromEntries(Object.entries(commands).map(([called, c]) => [called, { command: commandOf(game, c, true), values: named(c.values) }])),
            views: [], heard: [], shown: [],
        });
        add(name, type);
    }
    for (const [name, c] of Object.entries(info.commands))
        add(name, sendsToMatch(name, commandOf(game, c, false), named(c.values)));
    for (const name of info.functions) {
        add(name, () => { throw simulatedOnly(`${name}(...)`, "Call it in simulated code, and read the result from a field on the page."); });
    }
    for (const name of gone)
        drop(name);
}
//# sourceMappingURL=shared.js.map