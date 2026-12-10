// Why the game's program stopped, for PWB0005: what the runtime said as it stopped (the line it printed before it
// aborted), the game's line it stopped at (the browser's stack, through the build's DWARF line table) and what it
// printed before. Nothing here runs until the program has stopped, but for keeping its last lines.

import type { PurrFailure, SourceAt } from "./errors.js";

/** The program's last lines, kept as they're printed (purr.js hands them over a line at a time). */
export class Output {
    private readonly lines: string[] = [];

    heard(line: string): void {
        this.lines.push(line);
        if (this.lines.length > 64) this.lines.splice(0, 32);
    }

    /** What's kept, oldest first. */
    all(): readonly string[] {
        return this.lines;
    }
}

/** @internal The running program, as purr.js gives it (`Purr.program()`): compiled, and where its code section's contents start. */
export interface RunningProgram {
    readonly module: WebAssembly.Module;
    readonly code: number;
}

const PRINTED = 8; // The lines of output a message shows

/** What PWB0005 says of a program that stopped: its message's text after the code, and the same as data. */
export function described(error: unknown, output: readonly string[], program: RunningProgram | null,
                          ended?: number): PurrFailure & { readonly message: string } {
    const lines = [...output];
    // purr.js prints the failure's stack as it stops (fail): the browser's console has it, the message doesn't
    const stack = error instanceof Error ? error.stack || String(error) : String(error);
    if (ended === undefined && lines.length && lines[lines.length - 1] === `purr: ${stack}`) lines.pop();
    // The runtime's own message is its last line, "purr: ...", with the lines indented under it
    let reasonFrom = lines.length;
    while (reasonFrom > 0 && /^\s/.test(lines[reasonFrom - 1]!)) reasonFrom--;
    let reason: string;
    if (reasonFrom > 0 && lines[reasonFrom - 1]!.startsWith("purr: ")) {
        reasonFrom--;
        reason = [lines[reasonFrom]!.slice(6), ...lines.slice(reasonFrom + 1)].join("\n");
    } else {
        reasonFrom = lines.length;
        reason = ended !== undefined ? `it ended with exit code ${ended}`
            : !(error instanceof Error) ? String(error)
            : error.message === "unreachable" ? "it stopped (the wasm trap `unreachable`) without saying why"
            : error.name === "RuntimeError" ? `the browser stopped it: ${error.message}`
            : error.message;
    }
    const printed = lines.slice(Math.max(0, reasonFrom - PRINTED), reasonFrom);

    let trace = ended === undefined && program ? gameTrace(stack, program) : null;
    // A build with no line table still says where a Debug.Assert was
    const asserted = /^assertion failed at (.+):(\d+): /.exec(reason);
    if (!trace?.length && asserted) trace = [{ file: asserted[1]!, line: Number(asserted[2]), column: 0 }];
    const at = trace?.[0];

    const place = (s: SourceAt) => `${s.file}:${s.line}${s.column ? `:${s.column}` : ""}`;
    // Where it failed, unless what the runtime said names the place already (a Debug.Assert's message does)
    const named = at && reason.includes(`${at.file}:${at.line}`);
    let message = ended === undefined ? `the game's program failed${at && !named ? ` at ${place(at)}` : ""}: ${indented(reason)}`
        : `the game's program ended: ${indented(reason)}`;
    if (trace && trace.length > 1) message += `\nCalled from ${trace.slice(1, 4).map(place).join(", from ")}.`;
    if (printed.length) message += `\nWhat it printed last:\n${printed.map(line => `  ${line}`).join("\n")}`;
    message += "\n" + (at ? `To go on: change the game's code at ${at.file.replace(/^.*[\\/]/, "")}:${at.line} so it ` +
            "doesn't stop there, build it again and load it (a page reloaded, or Simulation.load again)"
        : ended !== undefined ? "The lines above say why; load the game again with Simulation.load to play on"
        : program && !hasLines(program) ? "To see the game's line it stopped at, build it without --distribution " +
            "(whose program has no line table), and load it again"
        : "It stopped outside the game's own code: the lines above say what it was doing. " +
            "Load the game again with Simulation.load to play on");
    return {
        message,
        ...(at ? { at, trace: trace! } : {}),
        reason,
        output: printed,
    };
}

function indented(text: string): string {
    return text.replace(/\n/g, "\n  ");
}

function hasLines(program: RunningProgram): boolean {
    return WebAssembly.Module.customSections(program.module, ".debug_line").length > 0;
}

/** The game's calls in a failure's stack, innermost first: each wasm frame through the line table, the .purr ones kept. */
function gameTrace(stack: string, program: RunningProgram): SourceAt[] {
    // Chrome's "at f (wasm://wasm/…:wasm-function[12]:0x4a2f)", Firefox's "f@…:wasm-function[12]:0x4a2f": the module's offsets
    const offsets: number[] = [];
    for (const match of stack.matchAll(/wasm-function\[\d+\]:0x([0-9a-f]+)/gi)) {
        const address = parseInt(match[1]!, 16) - program.code;
        if (address >= 0) offsets.push(address);
    }
    if (!offsets.length) return [];
    const found = lineTable(program, offsets);
    const trace: SourceAt[] = [];
    for (const s of found) {
        if (!s || !/\.purr$/i.test(s.file)) continue;
        const last = trace[trace.length - 1];
        if (!last || last.file !== s.file || last.line !== s.line || last.column !== s.column) trace.push(s);
    }
    return trace;
}

/** The DWARF line table's rows for these code addresses (relative to the code section's contents, as wasm's DWARF is). */
function lineTable(program: RunningProgram, addresses: readonly number[]): (SourceAt | null)[] {
    const sections = (name: string) => WebAssembly.Module.customSections(program.module, name);
    const [table] = sections(".debug_line");
    const found: (SourceAt | null)[] = addresses.map(() => null);
    if (!table) return found;
    const strings = (name: string) => {
        const [section] = sections(name);
        return section ? new Uint8Array(section) : null;
    };
    const debugStr = strings(".debug_str"), lineStr = strings(".debug_line_str");
    const bytes = new Uint8Array(table);
    const view = new DataView(table);
    const decoder = new TextDecoder();
    let at = 0;
    const u8 = () => bytes[at++]!;
    const u16 = () => { at += 2; return view.getUint16(at - 2, true); };
    const u32 = () => { at += 4; return view.getUint32(at - 4, true); };
    const u64 = () => { at += 8; return view.getUint32(at - 8, true) + view.getUint32(at - 4, true) * 2 ** 32; };
    const uleb = () => {
        let value = 0, scale = 1, byte;
        do {
            byte = u8();
            value += (byte & 0x7f) * scale;
            scale *= 128;
        } while (byte & 0x80);
        return value;
    };
    const sleb = () => {
        let value = 0, scale = 1, byte;
        do {
            byte = u8();
            value += (byte & 0x7f) * scale;
            scale *= 128;
        } while (byte & 0x80);
        return byte & 0x40 ? value - scale : value;
    };
    const textAt = (from: Uint8Array | null, offset: number) => {
        if (!from) return "";
        let end = offset;
        while (end < from.length && from[end]) end++;
        return decoder.decode(from.subarray(offset, end));
    };
    const cstr = () => {
        const text = textAt(bytes, at);
        at += new TextEncoder().encode(text).length + 1;
        return text;
    };
    const joined = (dir: string, name: string) =>
        !dir || /^([a-z]:)?[\\/]/i.test(name) ? name : `${dir.replace(/[\\/]$/, "")}/${name}`;

    while (at < bytes.length) {
        let length = u32(), offsetSize = 4;
        if (length === 0xffffffff) { length = u64(); offsetSize = 8; }
        const end = at + length;
        const version = u16();
        let addressSize = 4;
        if (version >= 5) { addressSize = u8(); u8(); }
        const headerLength = offsetSize === 8 ? u64() : u32();
        const program = at + headerLength;
        const minimumInstruction = u8();
        if (version >= 4) u8(); // Operations an instruction: 1, wasm not being VLIW
        u8(); // Whether a row is a statement, at first
        const lineBase = (u8() << 24) >> 24;
        const lineRange = u8();
        const opcodeBase = u8();
        const opcodeLengths = [0];
        for (let i = 1; i < opcodeBase; i++) opcodeLengths.push(u8());
        const files: string[] = [];
        if (version >= 5) {
            const form = (code: number): string | number => {
                switch (code) {
                    case 0x08: return cstr(); // string
                    case 0x0e: return textAt(debugStr, offsetSize === 8 ? u64() : u32()); // strp
                    case 0x1f: return textAt(lineStr, offsetSize === 8 ? u64() : u32()); // line_strp
                    case 0x0b: return u8();
                    case 0x05: return u16();
                    case 0x06: return u32();
                    case 0x07: return u64();
                    case 0x0f: return uleb();
                    case 0x1e: at += 16; return 0; // data16: an MD5
                    case 0x09: at += uleb(); return 0; // block
                    default: throw new Error(`a line table's form ${code}`);
                }
            };
            const entries = () => {
                const formats: [number, number][] = [];
                for (let n = u8(); n > 0; n--) formats.push([uleb(), uleb()]);
                const list: { path: string; dir: number }[] = [];
                for (let n = uleb(); n > 0; n--) {
                    let path = "", dir = 0;
                    for (const [kind, code] of formats) {
                        const value = form(code);
                        if (kind === 1) path = String(value); // DW_LNCT_path
                        else if (kind === 2) dir = Number(value); // DW_LNCT_directory_index
                    }
                    list.push({ path, dir });
                }
                return list;
            };
            const dirs = entries().map(d => d.path);
            for (const f of entries()) files.push(joined(dirs[f.dir] ?? "", f.path));
        } else {
            const dirs = [""];
            for (let dir = cstr(); dir; dir = cstr()) dirs.push(dir);
            files.push("");
            for (let name = cstr(); name; name = cstr()) {
                const dir = uleb();
                uleb();
                uleb();
                files.push(joined(dirs[dir] ?? "", name));
            }
        }
        at = program;
        let address = 0, file = 1, line = 1, column = 0;
        let previous: { address: number; file: number; line: number; column: number } | null = null;
        const row = () => {
            if (previous) {
                for (let i = 0; i < addresses.length; i++) {
                    const wanted = addresses[i]!;
                    if (previous.address <= wanted && wanted < address) {
                        found[i] = previous.line ? { file: files[previous.file] ?? "", line: previous.line, column: previous.column } : null;
                    }
                }
            }
            previous = { address, file, line, column };
        };
        while (at < end) {
            const op = u8();
            if (op >= opcodeBase) {
                const adjusted = op - opcodeBase;
                address += Math.floor(adjusted / lineRange) * minimumInstruction;
                line += lineBase + adjusted % lineRange;
                row();
            } else if (op === 0) {
                const size = uleb();
                const next = at + size;
                const sub = u8();
                if (sub === 1) { // The sequence's end
                    row();
                    previous = null;
                    address = 0; file = 1; line = 1; column = 0;
                } else if (sub === 2) {
                    address = addressSize === 8 ? u64() : u32();
                } else if (sub === 3) { // A file named in the program (DWARF 4 and before), its directory and the rest skipped
                    files.push(cstr());
                }
                at = next;
            } else if (op === 1) row();
            else if (op === 2) address += uleb() * minimumInstruction;
            else if (op === 3) line += sleb();
            else if (op === 4) file = uleb();
            else if (op === 5) column = uleb();
            else if (op === 8) address += Math.floor((255 - opcodeBase) / lineRange) * minimumInstruction;
            else if (op === 9) address += u16();
            else for (let n = opcodeLengths[op] ?? 0; n > 0; n--) uleb();
        }
        at = end;
    }
    return found;
}

/**
 * Says a failure on the page, besides the PurrError the page's next call throws: a `purr:failure` event on the window,
 * whose `detail` is the error. A dev server's client hears it (@purrnet/vite's sends it to the terminal and the
 * overlay); this package knows none.
 */
export function reportFailure(error: Error): void {
    if (typeof window === "undefined" || typeof CustomEvent === "undefined") return;
    window.dispatchEvent(new CustomEvent("purr:failure", { detail: error }));
}
