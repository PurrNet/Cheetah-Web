// Injected before the app only by purr-play. Keep keys, source and the compiler in the two development tools.
import { Simulation, Session } from '@purrnet/simulation';

let sim;
const load = Simulation.load;
Simulation.load = async function (...args) {
    sim = await load.apply(this, args);
    import.meta.hot.send('purr:playing', {});
    return sim;
};

import.meta.hot.on('purr:play', async ({ op, host, room, serial, url }) => {
    try {
        if (op === 'check') {
            const status = sim.status;
            if (status.state !== 'connected' || status.server !== host || !status.room ||
                (!host && status.room !== room)) throw Error('Open the same room with the paired host before editing.');
            if (host && !sim.saveCheckpoint()) throw Error('The host could not save this match. Check the debug build.');
        } else if (op === 'apply') {
            const next = await import(/* @vite-ignore */ url);
            if (next.game.typesHash !== sim.game.typesHash) throw Error('Layout changed. Restart Shared Play.');
            const restored = await sim.reload(next.game);
            if (host && !restored) throw Error('The host could not restore the world. Restart Shared Play.');
            if (host) Session.open();
            else Session.join(room);
            const until = performance.now() + 45000;
            for (;;) {
                await new Promise(done => setTimeout(done, 50));
                const status = sim.status;
                if (status.state === 'connected' && status.server === host && status.room &&
                    (host || status.room === room)) break;
                if (performance.now() > until) throw Error('The room did not reopen or rejoin. Restart Shared Play.');
            }
            document.querySelectorAll('vite-error-overlay').forEach(el => el.remove());
        }
        import.meta.hot.send('purr:played', { serial, room: sim.status.room });
    } catch (e) {
        import.meta.hot.send('purr:played', { serial, error: String(e) });
    }
});
