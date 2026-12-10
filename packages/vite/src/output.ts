// What purr says as it builds, sorted as Unity's package sorts it (PurrBuild.KindOf): a compiler's error or warning
// says so, and the rest is progress, which nobody needs to read (AGENTS.md: the console is for what needs fixing).

import { isAbsolute, resolve } from "node:path";

export interface Said {
    readonly kind: "error" | "warning";
    /** All of it: its first line, then the lines under it (the source, `= note:`). */
    readonly text: string;
    /** Where it is, when it names a place: an absolute path, and its line and column from 1. */
    readonly file?: string;
    readonly line?: number;
    readonly column?: number;
}

// `game/game.purr:56:21: error: ...`, as the compiler starts a diagnostic; Windows' paths have their drive's colon
const PLACE = /^((?:[A-Za-z]:)?[^:\n]+):(\d+):(\d+): (error|warning)\b/;

/** purr's output (both streams, in order) as its errors and warnings; paths it names relative to `cwd`. */
export function said(output: string, cwd: string): Said[] {
    // A message is a line that isn't indented, with the indented lines under it
    const messages: string[] = [];
    for (const line of output.replace(/\r\n/g, "\n").split("\n")) {
        if (!line.trim()) continue;
        if (/^\s/.test(line) && messages.length) messages[messages.length - 1] += `\n${line}`;
        else messages.push(line);
    }
    const out: Said[] = [];
    for (const text of messages) {
        const first = text.split("\n")[0]!;
        const error = first.includes(": error") || first.startsWith("purr: can't") || first.includes("FAILED");
        const warning = !error && first.includes(": warning");
        if (!error && !warning) continue;
        const place = PLACE.exec(first);
        const kind = error ? "error" : "warning";
        if (!place) {
            out.push({ kind, text });
            continue;
        }
        const file = isAbsolute(place[1]!) ? place[1]! : resolve(cwd, place[1]!);
        out.push({ kind, text, file, line: Number(place[2]), column: Number(place[3]) });
    }
    return out;
}
