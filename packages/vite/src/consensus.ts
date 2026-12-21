// The builds a project's Consensus rooms take (notes/standalone-consensus.md): registered with purrnet.dev by the dev
// server, as a page opens a room, and by `vite build`, as it builds. Sent with the account signed in on this machine, or
// on a build machine with the project's publisher token. The page never has either.

import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";

/** A build machine's own credential, from the project's Relay page. */
export const PUBLISHER = "PURR_CONSENSUS_PUBLISHER_TOKEN";
const KEY = /^[0-9a-f]{64}$/;
const SECONDS = 15;
const SIGN_IN_SECONDS = 600;

/** purrnet.dev, or a test's own. */
function site(): string {
    return (process.env.PURRNET_API || "https://purrnet.dev/api").replace(/\/+$/, "").replace(/\/api$/, "");
}

/** Where the account's key is kept: PurrNet's folder in this user's config folder, outside every project. */
export function accountFile(): string {
    const folder = process.env.PURRNET_CONFIG || join(process.platform === "win32" ? process.env.APPDATA || join(homedir(), "AppData", "Roaming")
        : process.platform === "darwin" ? join(homedir(), "Library", "Application Support")
        : process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "PurrNet");
    return join(folder, "web-account.json");
}

/** The account's key, "" when signed out. */
export function account(): string {
    try {
        const key: unknown = JSON.parse(readFileSync(accountFile(), "utf8")).apiKey;
        return typeof key === "string" && isKey(key, "pk_") ? key : "";
    } catch {
        return "";
    }
}

function isKey(key: string, prefix: string): boolean {
    return key.startsWith(prefix) && KEY.test(key.slice(prefix.length));
}

function keep(key: string): void {
    const file = accountFile();
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, JSON.stringify({ apiKey: key }) + "\n", { mode: 0o600 });
    chmodSync(file, 0o600); // One written before keeps its mode
}

/** A build of a game, as its rooms' project knows it. */
export interface GameBuild {
    readonly project: string;
    /** The simulation's identity, 64 hex digits. */
    readonly build: string;
    readonly players: number;
}

/** Registers a build with its project. "" or why it isn't registered, with what to do; `signIn` says how to sign in. */
export async function register(game: GameBuild, signIn: () => string | Promise<string>, publisher = ""): Promise<string> {
    if (!isKey(game.project, "pk_pub_")) {
        return "Consensus needs a PurrNet project. Create one on purrnet.dev and give Simulation.load its public key " +
            "(pk_pub_ and 64 letters and digits) as projectKey.";
    }
    if (game.players > 32) return "Consensus takes up to 32 players. Set purr({ maxPlayers }) to 32 or fewer in vite.config, or use hosting: \"player-hosted\".";
    if (game.players < 2 || !KEY.test(game.build)) return "Set purr({ maxPlayers }) to at least 2 in vite.config and build the game again.";
    if (publisher && !isKey(publisher, "pcp_")) return `${PUBLISHER} isn't a publisher token. Copy it from the project's Relay page on purrnet.dev again.`;
    const token = publisher || account();
    if (!token) return signIn();
    let status: number, said: { build?: unknown; maxPlayers?: unknown } | null;
    try {
        // No redirect is followed: the key goes to purrnet.dev alone
        const answer = await fetch(`${site()}/api/editor/consensus/builds`, {
            method: "POST", redirect: "error", signal: AbortSignal.timeout(SECONDS * 1000),
            headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json", "Accept": "application/json", "x-purr-platform": "web" },
            body: JSON.stringify({ projectKey: game.project, build: game.build, maxPlayers: game.players }),
        });
        status = answer.status;
        said = await answer.json().catch(() => null) as typeof said;
    } catch {
        return "Couldn't reach purrnet.dev to register the build. Check the connection and try again.";
    }
    switch (status) {
        case 200:
            return said?.build === game.build && said.maxPlayers === game.players ? ""
                : "purrnet.dev answered without the registered build. Try again in a moment.";
        case 401:
            return publisher ? `purrnet.dev didn't accept ${PUBLISHER}. Check that the token wasn't revoked.` : signIn();
        case 403:
            return `Check that ${publisher ? "the publisher token" : "the signed-in account"} can register builds for this project and that the project has relay access.`;
        case 409:
            return "This build was registered with another player limit. Check purr({ maxPlayers }) in vite.config and build again.";
        case 429:
            return "Too many builds were registered in a short time. Wait a minute and try again.";
        default:
            return `purrnet.dev answered HTTP ${status}. Try again in a moment.`;
    }
}

/**
 * Signing in from a dev server, which opens no browser by itself: a link to purrnet.dev, whose page hands the account's
 * key to a listener on this machine once the person signed in there. One link at a time, which lasts ten minutes.
 */
export class SignIn {
    private server: Server | null = null;
    private link: Promise<string> | null = null;

    /** The link to open; `done` hears that it worked, or why the key couldn't be kept. */
    open(done: (problem: string) => void): Promise<string> {
        return this.link ??= this.listen(done);
    }

    close(): void {
        this.server?.close();
        this.server?.closeAllConnections();
        this.server = null;
        this.link = null;
    }

    private listen(done: (problem: string) => void): Promise<string> {
        const page = new URL(site()).origin;
        const server = createServer((request, response) => {
            const key = new URL(request.url ?? "/", "http://localhost").searchParams.get("key")?.trim() ?? "";
            response.setHeader("Access-Control-Allow-Origin", page);
            response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
            response.setHeader("Access-Control-Allow-Private-Network", "true"); // Chrome asks before a public page reaches this machine
            response.setHeader("Vary", "Origin");
            // Another page could sign this machine in to an account of its own
            if (request.headers.origin !== page) return void response.writeHead(403).end();
            if (request.method === "OPTIONS") return void response.writeHead(204).end();
            if (request.method !== "GET" || !isKey(key, "pk_")) return void response.writeHead(400).end("missing key");
            let problem = "";
            try {
                keep(key);
            } catch (error) {
                problem = `Couldn't save the sign-in to ${accountFile()}: ${(error as Error).message}. Check that the folder can be written.`;
            }
            response.writeHead(problem ? 500 : 200, { "Content-Type": "text/plain" }).end(problem ? "not saved" : "ok", () => this.close());
            done(problem);
        });
        this.server = server;
        server.unref();
        setTimeout(() => { if (this.server === server) this.close(); }, SIGN_IN_SECONDS * 1000).unref();
        return new Promise((ready, refuse) => {
            server.once("error", error => {
                this.close();
                refuse(new Error(`Couldn't listen on this machine for the sign-in: ${error.message}. Try again.`));
            });
            server.listen(0, "127.0.0.1", () => ready(`${site()}/auth/unity?port=${(server.address() as AddressInfo).port}`));
        });
    }
}
