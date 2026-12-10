// The package's own purr fetched (notes/three/purr-fetch.md), as the Unity package's PurrToolchain and the Godot
// addon's purr_toolchain.gd fetch theirs: the archive into a .part file, asked again from where it ends; its size and
// SHA-256 held to what the release names; unpacked into a .unpacking folder; that folder renamed to the purr's, so a
// folder of that name is whole.

import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { chmod, mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { get as getHttp, type IncomingMessage } from "node:http";
import { get as getHttps } from "node:https";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { inflateRawSync } from "node:zlib";

/** One fetch: what it asks for and where it goes. */
export interface Job {
    readonly version: string;
    readonly url: string;
    /** The purr's folder, `<root>/<version>-<the hash's first 12 digits>`. */
    readonly folder: string;
    readonly bytes: number;
    readonly sha256: string;
    /** `purr.exe` or `purr`. */
    readonly executable: string;
    /** `<folder>/bin/<executable>`. */
    readonly command: string;
    readonly part: string;
    readonly unpacking: string;
    /** What to do where the fetch can't be made to work: said after every failure. */
    readonly otherwise: string;
    readonly retryMs: number;
}

const ATTEMPTS = 6;
const TIMEOUT_MS = 30000;

/** A failure that asking again may get past (a cut connection, a 5xx). */
class Again extends Error {}

/** Fetches the purr into its folder; throws an Error whose message says why it wasn't, and what to do. */
export async function fetchPurr(job: Job): Promise<void> {
    try {
        await fetchInto(job);
    } catch (e) {
        const said = e instanceof Error ? e.message : String(e);
        throw new Error(`purr: purr ${job.version}, which builds the game, wasn't fetched: ${said}. ${job.otherwise}`);
    }
}

async function fetchInto(job: Job): Promise<void> {
    await mkdir(dirname(job.folder), { recursive: true });
    // An archive that isn't the one named is fetched once more from its start: what was kept of an earlier fetch may
    // be of another file
    for (let whole = 0; ; whole++) {
        await download(job);
        const hash = await sha256(job.part);
        if (hash === job.sha256) break;
        await rm(job.part, { force: true });
        if (whole === 1) {
            throw new Error(`${job.url} isn't the archive this version of @purrnet/vite names: its SHA-256 is ${hash}, ` +
                `and the package names ${job.sha256}`);
        }
    }
    await unpack(job);
    if (!existsSync(join(job.unpacking, "bin", job.executable))) {
        await rm(job.unpacking, { recursive: true, force: true });
        throw new Error(`${job.url} has no bin/${job.executable} in it, so it isn't purr for this system`);
    }
    await place(job);
    await rm(job.part, { force: true });
}

async function size(path: string): Promise<number> {
    try {
        return (await stat(path)).size;
    } catch {
        return 0;
    }
}

// The archive into the .part file, from where it ends
async function download(job: Job): Promise<void> {
    let failed = 0;
    for (;;) {
        let have = await size(job.part);
        if (have > job.bytes) {
            await rm(job.part, { force: true });
            have = 0;
        }
        if (have === job.bytes) return;
        try {
            await more(job, have);
            failed = 0;
            continue;
        } catch (e) {
            if (!(e instanceof Again)) throw e;
            if (await size(job.part) > have) {
                failed = 0; // It gained something: the count is of asks that gain nothing
            } else if (++failed >= ATTEMPTS) {
                throw new Error(`${e.message} (asked ${ATTEMPTS} times)`);
            }
            await sleep(Math.min(job.retryMs << Math.min(failed, 3), 8 * job.retryMs));
        }
    }
}

// One ask for the archive from `have` on, written to the .part file as it comes. Each ask starts at the source again,
// since a link it sends to may have ended.
async function more(job: Job, have: number): Promise<void> {
    const url = job.url;
    const response = await follow(url, have);
    const code = response.statusCode ?? 0;
    const refuse = (error: Error): never => {
        response.resume();
        throw error;
    };
    if (code === 416) {
        await rm(job.part, { force: true }); // What is kept isn't a start of the file there
        refuse(new Again(`${url} has no byte ${have}`));
    }
    if (code === 404) {
        refuse(new Error(`${url} isn't there (404): this version of @purrnet/vite names a purr that wasn't released, ` +
            "or its release was removed"));
    }
    if (code === 401 || code === 403) refuse(new Error(`${url} was refused (${code})`));
    if (code === 408 || code === 429 || code >= 500) refuse(new Again(`${url} answered ${code}`));
    if (code !== 200 && code !== 206) refuse(new Error(`${url} answered ${code}`));
    // A server that sends the whole file again, whatever was asked, is taken from the start
    const append = code === 206 && have > 0 && startsAt(String(response.headers["content-range"] ?? ""), have);
    if (code === 206 && !append && have > 0) refuse(new Again(`${url} answered with another part of the file than asked`));
    const file = await open(job.part, append ? "a" : "w");
    let written = append ? have : 0;
    let longer = false;
    try {
        for await (const chunk of response as AsyncIterable<Buffer>) {
            if (written + chunk.length > job.bytes) {
                longer = true;
                break;
            }
            await file.write(chunk);
            written += chunk.length;
        }
    } catch (e) {
        throw new Again(`${url} ended after ${written} of ${job.bytes} bytes (${e instanceof Error ? e.message : String(e)})`);
    } finally {
        await file.close();
    }
    if (longer) throw new Error(`${url} is longer than the ${job.bytes} bytes this version of @purrnet/vite names`);
    if (written < job.bytes) throw new Again(`${url} ended after ${written} of ${job.bytes} bytes`);
}

// The answer to a GET of `url`, its redirects followed by hand: at most 8, and never from https to anything else
async function follow(url: string, have: number): Promise<IncomingMessage> {
    const secure = url.startsWith("https://");
    let at = url;
    for (let hop = 0; hop < 9; hop++) {
        if (!at.startsWith("https://") && (secure || !at.startsWith("http://"))) {
            throw new Error(`${url} sends to ${at}, which isn't https`);
        }
        const answer = await ask(at, have, url);
        const code = answer.statusCode ?? 0;
        if (code < 300 || code >= 400 || code === 304) return answer;
        answer.resume();
        const to = answer.headers.location;
        if (!to) throw new Error(`${url} sends elsewhere (${code}) without saying where`);
        at = new URL(to, at).href;
    }
    throw new Error(`${url} sends from place to place without end`);
}

// One GET, answered: its headers, the body still to read
function ask(at: string, have: number, url: string): Promise<IncomingMessage> {
    return new Promise((done, fail) => {
        const headers: Record<string, string> = { "User-Agent": "PurrNet-Simulation", "Accept-Encoding": "identity" };
        if (have > 0) headers.Range = `bytes=${have}-`;
        const request = (at.startsWith("https://") ? getHttps : getHttp)(at, { headers }, done);
        // 30 seconds of nothing, in the connect, the answer or the body
        request.setTimeout(TIMEOUT_MS, () => request.destroy(new Again(`${url} didn't answer in ${TIMEOUT_MS / 1000} seconds`)));
        request.on("error", error => fail(error instanceof Again ? error
            : new Again(`${url} couldn't be reached: ${error.message}`)));
    });
}

// "bytes 1000-1999/2000" starts at 1000
function startsAt(range: string, at: number): boolean {
    const m = /^bytes (\d+)-/.exec(range.trim());
    return m !== null && Number(m[1]) === at;
}

function sha256(path: string): Promise<string> {
    return new Promise((done, fail) => {
        const hash = createHash("sha256");
        createReadStream(path).on("data", chunk => hash.update(chunk)).on("error", fail)
            .on("end", () => done(hash.digest("hex")));
    });
}

// ---------------------------------------------------------------------------
// The zip, read here: no program is needed to get the first program

interface Entry {
    readonly name: string;
    readonly method: number;
    readonly flags: number;
    readonly compressed: number;
    readonly size: number;
    readonly offset: number;
    /** The Unix mode the zip has for it, 0 for none. */
    readonly mode: number;
}

// The archive into the .unpacking folder, which nothing else reads
async function unpack(job: Job): Promise<void> {
    await rm(job.unpacking, { recursive: true, force: true });
    await mkdir(job.unpacking, { recursive: true });
    try {
        const zip = await readFile(job.part);
        const entries = centralDirectory(zip, job.url);
        // Every name is checked before anything is written
        for (const entry of entries) {
            const parts = entry.name.replace(/\\/g, "/").split("/");
            if (entry.name.startsWith("/") || entry.name.startsWith("\\") || entry.name.includes(":") || parts.includes("..")) {
                throw new Error(`${job.url} has a file that goes outside its folder (${entry.name})`);
            }
        }
        for (const entry of entries) {
            const name = entry.name.replace(/\\/g, "/");
            const to = join(job.unpacking, ...name.split("/").filter(p => p !== "" && p !== "."));
            if (name.endsWith("/")) {
                await mkdir(to, { recursive: true });
                continue;
            }
            await mkdir(dirname(to), { recursive: true });
            await writeFile(to, contents(zip, entry, job.url));
            if (process.platform !== "win32") {
                // A file keeps the mode the zip has for it, and a program stays one: everything in bin
                const mode = name.startsWith("bin/") ? 0o755 : entry.mode & 0o777;
                if (mode) await chmod(to, mode);
            }
        }
    } catch (e) {
        await rm(job.unpacking, { recursive: true, force: true });
        throw e;
    }
}

function centralDirectory(zip: Buffer, url: string): Entry[] {
    const broken = (why: string) => new Error(`${url} isn't a zip archive that can be read: ${why}`);
    let end = -1;
    for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 0xffff); i--) {
        if (zip.readUInt32LE(i) === 0x06054b50) {
            end = i;
            break;
        }
    }
    if (end < 0) throw broken("it has no end of its central directory");
    let count = zip.readUInt16LE(end + 10);
    let at = zip.readUInt32LE(end + 16);
    if (count === 0xffff || at === 0xffffffff) {
        // Zip64: the locator before the end names the zip64 end, which has the counts
        const locator = end - 20;
        if (locator < 0 || zip.readUInt32LE(locator) !== 0x07064b50) throw broken("its zip64 end can't be found");
        const record = Number(zip.readBigUInt64LE(locator + 8));
        if (record + 56 > zip.length || zip.readUInt32LE(record) !== 0x06064b50) throw broken("its zip64 end can't be read");
        count = Number(zip.readBigUInt64LE(record + 32));
        at = Number(zip.readBigUInt64LE(record + 48));
    }
    const entries: Entry[] = [];
    for (let n = 0; n < count; n++) {
        if (at + 46 > zip.length || zip.readUInt32LE(at) !== 0x02014b50) throw broken(`its entry ${n} can't be read`);
        const madeBy = zip.readUInt16LE(at + 4);
        const flags = zip.readUInt16LE(at + 8);
        const nameLength = zip.readUInt16LE(at + 28);
        const extraLength = zip.readUInt16LE(at + 30);
        const commentLength = zip.readUInt16LE(at + 32);
        const nameBytes = zip.subarray(at + 46, at + 46 + nameLength);
        let compressed = zip.readUInt32LE(at + 20);
        let size = zip.readUInt32LE(at + 24);
        let offset = zip.readUInt32LE(at + 42);
        // Zip64's sizes and offset, in that order, for those that are all ones
        const extra = zip.subarray(at + 46 + nameLength, at + 46 + nameLength + extraLength);
        for (let e = 0; e + 4 <= extra.length;) {
            const id = extra.readUInt16LE(e);
            const length = extra.readUInt16LE(e + 2);
            if (id === 0x0001) {
                let p = e + 4;
                const next = () => { const v = Number(extra.readBigUInt64LE(p)); p += 8; return v; };
                if (size === 0xffffffff) size = next();
                if (compressed === 0xffffffff) compressed = next();
                if (offset === 0xffffffff) offset = next();
            }
            e += 4 + length;
        }
        entries.push({
            name: nameBytes.toString(flags & 0x800 ? "utf8" : "latin1"),
            method: zip.readUInt16LE(at + 10),
            flags, compressed, size, offset,
            mode: madeBy >> 8 === 3 ? zip.readUInt32LE(at + 38) >>> 16 : 0,
        });
        at += 46 + nameLength + extraLength + commentLength;
    }
    return entries;
}

function contents(zip: Buffer, entry: Entry, url: string): Buffer {
    const broken = (why: string) => new Error(`${url} isn't a zip archive that can be read: ${entry.name} ${why}`);
    if (entry.flags & 1) throw broken("is encrypted");
    if (entry.offset + 30 > zip.length || zip.readUInt32LE(entry.offset) !== 0x04034b50) throw broken("has no local header");
    const start = entry.offset + 30 + zip.readUInt16LE(entry.offset + 26) + zip.readUInt16LE(entry.offset + 28);
    const data = zip.subarray(start, start + entry.compressed);
    if (data.length !== entry.compressed) throw broken("ends before its data does");
    let out: Buffer;
    if (entry.method === 0) out = data;
    else if (entry.method === 8) {
        try {
            out = inflateRawSync(data);
        } catch (e) {
            throw broken(`can't be inflated (${e instanceof Error ? e.message : String(e)})`);
        }
    } else {
        throw broken(`is compressed with method ${entry.method}, and only stored and deflated files are read: ` +
            "the release's archive is made with deflate");
    }
    if (out.length !== entry.size) throw broken(`is ${out.length} bytes, and the archive says ${entry.size}`);
    return out;
}

// The unpacked folder becomes the purr's, in one step: a folder of that name is whole. Another build may have made it
// meanwhile, and a virus scanner may hold a file of this one for a moment.
async function place(job: Job): Promise<void> {
    for (let tries = 0; tries < 41; tries++) {
        if (existsSync(job.command)) {
            await rm(job.unpacking, { recursive: true, force: true });
            return;
        }
        // What is there without its purr is no folder this made whole: one made by hand and left half
        try {
            if (existsSync(job.folder)) await rm(job.folder, { recursive: true, force: true });
            await rename(job.unpacking, job.folder);
            return;
        } catch {
            await sleep(250);
        }
    }
    throw new Error(`it was fetched and unpacked, and ${job.unpacking} couldn't be made ${job.folder}`);
}
