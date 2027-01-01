// A studio's own servers' side of Consensus: a match made for the players a studio names, the matches purrnet.dev keeps of
// a project, and what each one came to, which purrnet.dev or this machine finds out by running it again. Nothing a
// player's machine said is asked.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Replay } from "./replay.js";
import { readResult } from "./result.js";
export { Replay } from "./replay.js";
export { PlayableBuild, PlayedMatch } from "./play.js";
export { readResult } from "./result.js";
export { readWebhook } from "./webhook.js";
/** purrnet.dev refused or couldn't be reached. `again` says whether the same request may work later. */
export class ConsensusError extends Error {
    status;
    constructor(message, /** The answer's status, or 0 for none. */ status) {
        super(message);
        this.status = status;
        this.name = "ConsensusError";
    }
    /** Whether the same request may work later. */
    get again() {
        return this.status === 0 || this.status === 429 || this.status >= 500;
    }
}
const notYet = ({ id, status }) => `Match ${id} ${status === "playing" ? "is still being played"
    : status === "lost" ? "was played, and its inputs couldn't be kept" : "hasn't been played"}.`;
const idOf = (match) => encodeURIComponent(typeof match === "string" ? match : match.id);
const ID = /^[0-9a-f]{32}$/, BUILD = /^[0-9a-f]{64}$/;
/** Compiled replay files kept ready. A game has few builds out at a time. */
const REPLAYS = 8;
/** Parts of a match's inputs read at once. */
const READS = 6;
/**
 * Consensus from your own servers: makes matches for your players, reads the project's matches, and finds out what each
 * one came to.
 */
export class ConsensusServer {
    options;
    site;
    replays = new Map();
    constructor(options) {
        this.options = options;
        if (!options.secretKey?.startsWith("sk_"))
            throw new Error("secretKey is the project's secret key, which starts with sk_. Never put it in the game.");
        const site = options.site ?? "https://purrnet.dev";
        let end = site.length;
        while (site[end - 1] === "/")
            end--;
        this.site = site.slice(0, end);
    }
    /**
     * Makes a match for the players you name, with a pass for each. The same name and players again give the same match
     * and passes, so after a `ConsensusError` whose `again` is true just make it again.
     */
    async create(match) {
        return await (await this.ask("POST", "matches", match)).json();
    }
    /** The match you made with that name, or null. */
    async named(name) {
        const { matches } = await (await this.ask("GET", `matches?name=${encodeURIComponent(name)}`)).json();
        return matches[0] ?? null;
    }
    /**
     * The finished matches after `after`, oldest first. Store `next` and ask with it the next time: it's the same while
     * nothing is new. `more` says another page is ready now.
     */
    async list({ after, limit } = {}) {
        const query = new URLSearchParams();
        if (after)
            query.set("after", after);
        if (limit !== undefined)
            query.set("limit", String(limit));
        return await (await this.ask("GET", `matches?${query}`)).json();
    }
    /** Every match a room's name has had, the newest first. One being played is with them. */
    async ofRoom(room) {
        const { matches } = await (await this.ask("GET", `matches?room=${encodeURIComponent(room)}`)).json();
        return matches;
    }
    /** One match, or null when the project has none of that ID. */
    async match(id) {
        if (!ID.test(id))
            return null;
        try {
            return await (await this.ask("GET", `matches/${id}`)).json();
        }
        catch (error) {
            if (error instanceof ConsensusError && error.status === 404)
                return null;
            throw error;
        }
    }
    /**
     * Has purrnet.dev tell your server at `url` of each match once it's over, so it needn't keep asking for the list, and
     * again once a check you asked for is done. A project has one address. `readWebhook` reads what comes to it.
     */
    async setWebhook(url) {
        return await (await this.ask("PUT", "webhook", { url })).json();
    }
    /** The address and its secret, or null when none is set. */
    async webhook() {
        try {
            return await (await this.ask("GET", "webhook")).json();
        }
        catch (error) {
            if (error instanceof ConsensusError && error.status === 404)
                return null;
            throw error;
        }
    }
    /** Stops telling your address of matches. */
    async removeWebhook() {
        await this.ask("DELETE", "webhook");
    }
    /**
     * Asks purrnet.dev to run a match that ended again, and doesn't wait for it. The match's `check` says what it came to
     * once it's done, and your webhook is told. Asking twice is one check, and one that `failed` is tried again.
     */
    async askCheck(match) {
        return await (await this.ask("POST", `matches/${idOf(match)}/check`)).json();
    }
    /**
     * Has purrnet.dev run a match that ended again, and waits for what it came to, for `seconds` at most. Mostly that's a
     * few seconds. It throws a `ConsensusError` when purrnet.dev refuses, doesn't answer or takes longer.
     */
    async check(match, seconds = 600) {
        const until = Date.now() + seconds * 1000;
        let asked = await this.askCheck(match);
        for (let wait = 500;; wait = Math.min(wait * 1.5, 5000)) {
            const { status, result, ticks, reason } = asked.check ?? { status: "waiting", result: null, ticks: null, reason: null };
            if (status !== "waiting")
                return { status, result, ticks: ticks ?? 0, reason };
            if (Date.now() + wait > until)
                throw new ConsensusError(`Match ${asked.id} still waits for its check. Ask again later.`, 0);
            await new Promise(done => setTimeout(done, wait));
            asked = await (await this.ask("GET", `matches/${asked.id}`)).json();
        }
    }
    /** What the project's checks took this month. */
    async usage() {
        return await (await this.ask("GET", "usage")).json();
    }
    /** The inputs the relay signed for a match that ended. */
    async inputs(match) {
        if (!match.inputs)
            throw new Error(notYet(match));
        const parts = [];
        while (parts.length < match.inputs.parts) {
            const some = Array.from({ length: Math.min(READS, match.inputs.parts - parts.length) }, (_, i) => parts.length + i);
            parts.push(...await Promise.all(some.map(async (part) => new Uint8Array(await (await this.ask("GET", `matches/${match.id}/inputs?part=${part}`)).arrayBuffer()))));
        }
        return Buffer.concat(parts);
    }
    /** The replay file the match's build sent to purrnet.dev, or null when it has none. */
    async replayFile(match) {
        if (!match.replayFile)
            return null;
        return new Uint8Array(await (await this.ask("GET", `matches/${match.id}/replay`)).arrayBuffer());
    }
    /**
     * Runs a match that ended again on this machine, with the replay file you have of its build in `replays`, and says what
     * it came to. Whatever a match holds is a `status`, so a bad one never stops a server that goes through them. It
     * throws when purrnet.dev doesn't answer (`ConsensusError`), or when a replay file of yours can't be read.
     */
    async checkHere(match) {
        const { inputs, ticks, build, seats, seed, players } = match;
        if (!inputs || ticks === null || build === null || seats === null || seed === null)
            throw new Error(notYet(match));
        const replay = await this.replay(build);
        if (!replay)
            return { status: "unknown-build", result: null, ticks: 0, reason: null };
        const ran = await replay.run({ ...match, build, inputs, ticks, seats, seed }, await this.inputs(match), this.options.seconds);
        return { status: ran.outcome, result: ran.result === null ? null : readResult(ran.result, player => players?.[player - 1] ?? player),
            ticks: ran.ticks, reason: ran.reason ?? null };
    }
    replay(build) {
        const kept = this.replays.get(build);
        if (kept)
            return kept;
        const loading = this.load(build);
        this.replays.set(build, loading);
        // A build without one may get its file while this server runs, and one that couldn't be read may be mended
        const forget = () => { this.replays.delete(build); };
        loading.then(replay => { if (!replay)
            forget(); }, forget);
        if (this.replays.size > REPLAYS)
            this.replays.delete(this.replays.keys().next().value);
        return loading;
    }
    async load(build) {
        if (!BUILD.test(build))
            return null; // Its name is about to be a file's
        const { replays } = this.options;
        if (!replays)
            throw new Error("checkHere needs the replay files of your builds: set replays. check needs none.");
        const file = typeof replays === "function" ? await replays(build)
            : await readFile(join(replays, `${build}.prw`)).catch((error) => {
                if (error.code === "ENOENT")
                    return null;
                throw error;
            });
        return file && Replay.load(file);
    }
    async ask(method, path, body) {
        let answer;
        try {
            answer = await fetch(`${this.site}/api/consensus/${path}`, {
                method, ...(body && { body: JSON.stringify(body) }),
                headers: { authorization: `Bearer ${this.options.secretKey}`, ...(body && { "content-type": "application/json" }) },
                signal: AbortSignal.timeout(60_000),
            });
        }
        catch (error) {
            throw new ConsensusError(`${this.site} can't be reached: ${error instanceof Error ? error.message : String(error)}`, 0);
        }
        if (answer.ok)
            return answer;
        const said = await answer.json().catch(() => null);
        throw new ConsensusError(typeof said?.error === "string" ? said.error : `${this.site} answered ${answer.status}.`, answer.status);
    }
}
//# sourceMappingURL=index.js.map