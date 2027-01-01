// The Purr the lowering writes, a line at a time, each line knowing the TypeScript it came from. The map of them is
// written beside the Purr (game.purr.map), by which purr says its errors, its schedule and
// its hints at the TypeScript's lines and in its names.
import ts from "@typescript/typescript6";
import { PACKAGE } from "./model.js";
/** The mark of a statement that ended as no Purr, no error and no reason: purrc makes it an error at its line. */
const LOST = "//purr:lost";
export class Out {
    lines = [];
    /** What holds a body to account while it's lowered here (lost.ts): each line's marks are taken out of it. */
    effects = null;
    /** The lines the statement being lowered wrote itself, without those of the statements in it (Code.told). */
    own = null;
    origins = [];
    names = new Map();
    reasons = new Set();
    /** A line, and the TypeScript that wrote it: null for a brace or one that goes with the line before it. */
    line(indent, text, node) {
        if (this.effects)
            text = this.effects.out(text);
        this.own?.push(text);
        this.lines.push("    ".repeat(indent) + text);
        this.origins.push(node ? originOf(node) : null);
    }
    /** What the TypeScript calls the Purr's `purr`, which `node` declares: `Runner.move` for `Runner_move`. */
    name(purr, host, node) {
        const at = originOf(node);
        this.names.set(purr, `name\t${purr}\t${host}\t${at.file}\t${at.line}\t${at.column}`);
    }
    /** A generated line with no TypeScript origin (e.g. vite.config.ts settings). */
    raw(indent, text) {
        this.lines.push("    ".repeat(indent) + text);
        this.origins.push(null);
    }
    /** How far it is, for `cut`. */
    get at() {
        return [this.lines.length, this.own?.length ?? 0];
    }
    /** The lines written since it was there, taken out of it: `put` has them back. */
    cut([lines, own]) {
        return { lines: this.lines.splice(lines), origins: this.origins.splice(lines), own: this.own?.splice(own) ?? [] };
    }
    put(cut) {
        this.lines.push(...cut.lines);
        this.origins.push(...cut.origins);
        this.own?.push(...cut.own);
    }
    /** `node` wrote no Purr, and should have: it is in the match no more. */
    lost(node) {
        this.line(0, LOST, node);
    }
    /** `node` wrote no Purr, and is right to. */
    nothing(node, why) {
        const at = originOf(node);
        this.reasons.add(`nothing\t${at.file}\t${at.line}\t${at.column}\t${why}`);
    }
    /** What `other` marked lost, whose lines go elsewhere (into one line) or nowhere (refused). */
    takeLost(other) {
        other.lines.forEach((text, i) => {
            if (text !== LOST)
                return;
            this.lines.push(text);
            this.origins.push(other.origins[i]);
        });
        for (const why of other.reasons)
            this.reasons.add(why);
    }
    /** The lines, with none of its marks. */
    written() {
        return this.lines.filter(text => text !== LOST);
    }
    /** `///` lines of a doc comment. */
    doc(indent, text, node) {
        if (!text)
            return;
        for (const line of text.split(/\r?\n/))
            this.line(indent, `///${line ? " " + line : ""}`, node);
    }
    blank() {
        this.lines.push("");
        this.origins.push(null);
    }
    /** Another Out's lines, after this one's. */
    append(other) {
        this.lines.push(...other.lines);
        this.origins.push(...other.origins);
        for (const [purr, line] of other.names)
            this.names.set(purr, line);
        for (const why of other.reasons)
            this.reasons.add(why);
    }
    /** Writes each name of the physics package's, marked till now: with its package where the game has one of that name (`taken`). `PurrTiles` is the lowering's own. */
    settle(space, taken) {
        const marked = new RegExp(`${PACKAGE}(\\w+)`, "g");
        this.lines.forEach((text, i) => {
            if (text.includes(PACKAGE))
                this.lines[i] = text.replace(marked, (_, name) => (taken.has(name) && !name.startsWith("Purr") ? `${space}.${name}` : name));
        });
    }
    text() {
        return this.lines.join("\n") + "\n";
    }
    /** game.purr.map: where each part of the Purr came from, what the TypeScript calls it, and which of its lines are none. */
    map() {
        const entries = ["host\tweb"];
        let last = null;
        this.lines.forEach((text, i) => {
            const at = this.origins[i];
            if (at) {
                if (at.file !== last?.file || at.line !== last.line || at.column !== last.column)
                    entries.push(`${i + 1}\t${at.file}\t${at.line}\t${at.column}`);
                last = at;
            }
            else if (last && /^[^\s{}]/.test(text)) { // A declaration of the lowering's own: no TypeScript from here
                entries.push(`${i + 1}\t\t0\t0`);
                last = null;
            }
        });
        return [...entries, ...this.names.values(), ...this.reasons, ""].join("\n");
    }
}
/** Where the TypeScript of a line of the Purr is, by its map: the line's own place, or the nearest before it. */
export function originAt(map, line) {
    let found = null;
    for (const entry of map.split("\n")) {
        const [at, file, its, column] = entry.split("\t");
        if (column === undefined || !(Number(at) > 0))
            continue; // `host`, or a name's
        if (Number(at) > line)
            break;
        found = file ? { file, line: Number(its), column: Number(column) } : null;
    }
    return found;
}
export function originOf(node) {
    const file = node.getSourceFile();
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart(file));
    return { file: file.fileName, line: line + 1, column: character + 1 };
}
//# sourceMappingURL=out.js.map