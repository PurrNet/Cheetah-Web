#!/usr/bin/env node
// A one-session Vite launch. Pairing material stays in Node, outside Vite's environment and browser modules.
import { randomBytes } from 'node:crypto';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { createServer } from 'vite';

const client = '/@purrnet/shared-play.js';
const modulePath = '/@purrnet/play/';
const read = file => readFileSync(file, 'utf8');

export function sharedPlay({ host, invitations, note = console.log, error = console.error }) {
    let server, play, page, pending, work, artifacts, output;
    let serial = 0;
    async function request(op, room, id) {
        if (!page) throw Error('Start the game in one tab and join the same room before editing.');
        const answer = Promise.withResolvers();
        const timer = setTimeout(() => answer.reject(Error('The game did not respond. Restart Shared Play.')), 60000);
        pending = answer;
        try {
            page.send('purr:play', { op, host, room, serial: ++serial, url: modulePath + 'game.js?build=' + id });
            return await answer.promise;
        } finally { clearTimeout(timer); pending = undefined; }
    }

    async function built(exe, source, destination, packages) {
        output = destination;
        if (play) return play.publish();
        const tool = await import(pathToFileURL(join(dirname(exe), 'shared-play.mjs')).href);
        work = mkdtempSync(join(tmpdir(), 'purr-vite-'));
        const scratch = join(work, 'game');
        const files = tool.inputs(source, host ? null : scratch);
        const inspect = (dir, out) => {
            const js = read(join(out, 'game.js'));
            const layout = js.match(/typesHash:\s*"([0-9a-f]+)"/i)?.[1];
            if (!layout) throw Error('Rebuild with the same purr in both editors.');
            return { id: tool.identity(join(dir, '.purr/web-debug/gen-page')), layout,
                pack: js.match(/game-[0-9a-f]+\.pack/i)?.[0] ?? '', out };
        };
        const adapter = {
            reopens: true,
            initial: inspect(source, output),
            check: (_, room) => request('check', room),
            candidate: () => ({ ...inspect(source, output), edits: files.changes() }),
            async build(edits) {
                files.replace(edits);
                const out = join(work, 'out');
                await tool.compile(exe, ['web', scratch, '-o', out, ...packages]);
                return inspect(scratch, out);
            },
            async apply(build, room) {
                artifacts = build.out;
                return request('apply', room, build.id);
            },
        };
        play = await tool.share({ host, invitations, adapter, note, error });
    }
    function close() {
        pending?.reject(Error('Shared Play ended. Restart to pair again.'));
        play?.close();
        if (work) rmSync(work, { recursive: true, force: true });
    }
    return {
        name: '@purrnet/shared-play', apply: 'serve', api: { host, built },
        config: () => ({ optimizeDeps: { include: ['@purrnet/simulation'] } }),
        configureServer(dev) {
            server = dev;
            server.httpServer.once('close', close);
            server.ws.on('purr:playing', (_, peer) => {
                if (page) return;
                page = peer;
                page.socket.once('close', close);
            });
            server.ws.on('purr:played', (data, peer) => {
                if (page !== peer || data.serial !== serial || !pending) return;
                if (data.error) pending.reject(Error(data.error));
                else pending.resolve(data.room);
            });
            server.middlewares.use(modulePath, (req, res) => {
                const name = req.url.split('?')[0].slice(1);
                if (!artifacts || !/^(game\.js|purr-[0-9a-f]+\.js|game-[0-9a-f]+\.(wasm|pack))$/i.test(name)) {
                    res.writeHead(404).end();
                    return;
                }
                res.setHeader('Cache-Control', 'no-store');
                res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' :
                    name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream');
                res.end(readFileSync(join(artifacts, name)));
            });
        },
        transformIndexHtml: { order: 'pre', handler: () => [
            { tag: 'script', attrs: { type: 'module', src: client }, injectTo: 'head-prepend' },
        ] },
        resolveId: id => id === client ? '\0' + client : null,
        load: id => id === '\0' + client ? read(new URL('./play-client.js', import.meta.url)) : null,
    };
}

async function launch() {
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    console.log('Shared Play restores the host’s world, opens a new room and rejoins after each edit. Player IDs may change.');
    console.log('Only follow someone you trust to run simulation code. Send invitations privately.');
    const answer = (await prompt.question('Your LAN or VPN IPv4:port to host, or paste a host invitation to follow: ')).trim();
    const host = !answer.includes('#');
    const invitations = [];
    if (host) {
        do {
            const invite = answer + '#' + randomBytes(32).toString('hex');
            invitations.push(invite);
            console.log('Invitation for one coworker: ' + invite);
        } while ((await prompt.question('Invite another coworker? [y/N] ')).trim().toLowerCase() === 'y');
    } else invitations.push(answer);
    prompt.close();
    const server = await createServer({ plugins: [sharedPlay({ host, invitations })], server: { host: '127.0.0.1' } });
    await server.listen();
    server.printUrls();
}

if (import.meta.main) await launch();
