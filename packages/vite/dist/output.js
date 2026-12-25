// A run of purr, and what it says (`--messages json`, notes/messages.md): one JSON object a line, each message at the
// developer's own file. An error or a warning is what needs fixing; the rest is progress, which nobody needs to read
// (AGENTS.md: the console is for what needs fixing).
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
const ofKind = (read, name) => read.kinds.split(" ").some(kind => name.endsWith(kind));
/** Whether the file at `path` is one of them. */
export function reads(read, path) {
    const key = pathKey(path), of = pathKey(read.file).replace(/\/$/, "");
    return read.kinds === undefined ? key === of : key.startsWith(of + "/") && !key.slice(of.length).includes("/.") && ofKind(read, key);
}
/** The files of one, in one order. A folder in it with a purr.packages is a package of its own, which has its own. */
export function filesRead(read) {
    if (read.kinds === undefined)
        return [read.file];
    const files = [];
    const look = (dir) => {
        const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1);
        if (dir !== read.file && entries.some(entry => entry.name === "purr.packages"))
            return;
        for (const entry of entries) {
            if (entry.isDirectory() && !entry.name.startsWith("."))
                look(join(dir, entry.name));
            else if (entry.isFile() && ofKind(read, entry.name))
                files.push(join(dir, entry.name));
        }
    };
    look(read.file);
    return files;
}
/** What purr couldn't do, with its messages. */
export class PurrFailed extends Error {
    messages;
    constructor(messages) {
        super(messages.map(m => m.text).join("\n"));
        this.messages = messages;
    }
}
/** A path as messages show it: from `root` where it's in there. */
export function shown(path, root) {
    const r = relative(root, path).split(sep).join("/");
    return r.startsWith("..") || isAbsolute(r) ? path.replace(/\\/g, "/") : r || ".";
}
/** A message at a place of `file`, worded as Vite's other errors are: `src/hero.ts:12:5: error: ...`. */
export function saidAt(root, kind, file, line, column, text, code = "") {
    return { kind, text: `${shown(file, root)}:${line}:${column}: ${kind}${code ? ` ${code}` : ""}: ${text}`, file, line, column };
}
function saidOf(event, root) {
    const kind = event.severity === "error" ? "error" : "warning";
    const { file, line, column, code } = event;
    const words = { ...(code ? { code } : {}), words: [event.text, ...(event.notes ?? [])].join("\n") };
    if (!file || !line)
        return { kind, text: event.shown, ...(file ? { file } : {}), ...words };
    // The excerpt is of the Purr, which is the compiler's: Vite's overlay shows the TypeScript's own lines
    if (event.purr === undefined)
        return { kind, text: event.shown, file, line, column: column ?? 1, ...words };
    const at = saidAt(root, kind, file, line, column ?? 1, event.text, event.code);
    return { ...at, ...words, text: [at.text, ...(event.notes ?? []).map(note => `      = note: ${note}`)].join("\n") };
}
/** A line of what purr wrote, or null for one that isn't purr's. */
function eventOf(line) {
    try {
        return line.startsWith("{") ? JSON.parse(line) : null;
    }
    catch {
        return null;
    }
}
/** What went wrong with a purr that ran beside this, by all it wrote to stderr: its errors' own words, or a crash's last ones. */
export function wrongIn(stderr) {
    const lines = stderr.split(/\r?\n/), errors = lines.map(eventOf).filter(event => event?.event === "message" && event.severity === "error");
    return (errors.length ? errors.map(event => event.text) : lines.filter(line => !eventOf(line))).join("\n").trim();
}
/** Runs purr in the project's folder, and hands it `input` where no other program of the machine reads it. */
export function runPurr(command, args, root, input = "") {
    return new Promise(done => {
        const messages = [];
        let stdout = "", other = "", rest = "", read = [];
        const heard = (line) => {
            if (!line.trim())
                return;
            const event = eventOf(line);
            if (!event)
                other += `${line}\n`;
            else if (event.event === "message" && event.severity !== "info")
                messages.push(saidOf(event, root));
            else if (event.event === "end")
                read = event.reads ?? [];
        };
        const end = (code) => {
            if (rest)
                heard(rest);
            if (code !== 0 && !messages.some(m => m.kind === "error")) {
                const words = (other + stdout).trim();
                messages.push({ kind: "error", text: `purr ${args[0]} failed with exit code ${code}` + (words ? `:\n${words}` : " and no output") });
            }
            done({ code, messages, stdout, reads: read, other });
        };
        const child = spawn(command, [...args, "--messages", "json"], { cwd: root, stdio: "pipe", windowsHide: true });
        child.stdin.on("error", () => { });
        child.stdin.end(input);
        child.stdout.setEncoding("utf8").on("data", chunk => { stdout += chunk; });
        child.stderr.setEncoding("utf8").on("data", chunk => {
            const lines = (rest + chunk).split(/\r?\n/);
            rest = lines.pop();
            for (const line of lines)
                heard(line);
        });
        child.on("error", error => {
            messages.push({ kind: "error", text: `purr: can't run ${command}: ${error.message}` });
            end(-1);
        });
        child.on("close", code => end(code ?? -1));
    });
}
/** A file's path as TypeScript and Vite name it: forward slashes, no query; the drive's letter in one case. */
export function pathKey(path) {
    const plain = path.split("?")[0].replace(/\\/g, "/");
    return process.platform === "win32" ? plain.toLowerCase() : plain;
}
//# sourceMappingURL=output.js.map