// The host's edits in every dev server's page of its match (notes/shared-play.md), the page's side of it, which the dev
// server alone puts in: what the match says goes to the dev server to be built (edits.ts), what it built is started
// beside the running build and put in when the match says so, and the person is asked. Numbers are purr/share.h's.
const HOLD = 1, RELEASE = 2, ASK = 3, BUILD = 4, SWAP = 5, DROP = 6, NOTE = 7, WARN = 8;
const ACCEPT = 1, DECLINE = 2, OFFER = 3, READY = 4, FAILED = 5;
const IDENTITY = 64;
const hot = import.meta.hot;
const encoder = new TextEncoder(), decoder = new TextDecoder();

let sim = null;
let machine = '', always = false;
let held = false;   // The match runs only what every machine in it has
let running = '';   // ...which is this build
let swapping = false;
let settled = 0;    // The timer that lets go of a match nobody came back to after an edit
const next = new Map(); // Builds started beside the running one, by identity

const send = data => hot.send('purr:edits', data);
const base64 = bytes => {
    let text = '';
    for (let at = 0; at < bytes.length; at += 32768) text += String.fromCharCode(...bytes.subarray(at, at + 32768));
    return btoa(text);
};
const joined = (text, bytes) => {
    const all = new Uint8Array(text.length + bytes.length);
    all.set(encoder.encode(text));
    all.set(bytes, text.length);
    return all;
};

function drop(keep = 0) {
    for (const [identity, build] of next) {
        if (next.size <= keep) return;
        next.delete(identity);
        build.page.dispose?.();
    }
}

async function start(identity, url) {
    const of = sim;
    const { game } = await import(/* @vite-ignore */ url);
    const build = await of.prepare(game);
    if (sim !== of) {
        build.page.dispose?.();
        return false;
    }
    next.get(identity)?.page.dispose?.();
    next.delete(identity);
    next.set(identity, build);
    return true;
}

// In the terminal and over the page
function warn(text) {
    send({ op: 'said', text });
    note(text, true);
}

function heard(event, bytes) {
    const text = event === BUILD ? '' : decoder.decode(bytes);
    if (event === HOLD) {
        clearTimeout(settled);
        held = true;
        running = text.slice(0, IDENTITY);
        if (sim.status.server) send({ op: 'edit', running }); // One saved before anyone came, or as the last went in
    } else if (event === RELEASE) {
        release();
    } else if (event === ASK) {
        ask();
    } else if (event === BUILD) {
        send({ op: 'build', running, identity: decoder.decode(bytes.subarray(0, IDENTITY)), bytes: base64(bytes.subarray(IDENTITY)) });
    } else if (event === SWAP) {
        void swap(text);
    } else if (event === DROP) {
        drop();
    } else if (event === NOTE) {
        note(text);
    } else if (event === WARN) {
        warn(text);
    }
}

// Alone again, or out of the match: it runs the project's newest build, and who is met next is asked about anew
function release() {
    clearTimeout(settled);
    held = false;
    dismiss();
    drop();
    sim.share(machine, always ? 1 : 0, heard);
    send({ op: 'newest', running });
}

async function swap(identity) {
    const build = next.get(identity);
    if (!build) {
        sim.shareSay(FAILED, encoder.encode('the page no longer has the build'));
        return;
    }
    next.delete(identity);
    drop();
    running = identity;
    swapping = true;
    // The new program's match says HOLD once it has the others again
    settled = setTimeout(() => { if (held && !swapping) release(); }, 20000);
    try {
        if (!await sim.constructor.hotReload(build.game, build.page)) throw new Error('the match could not go on in the new build');
        document.querySelectorAll('vite-error-overlay').forEach(overlay => overlay.remove());
    } catch (error) {
        console.error("purr: the edit couldn't be taken in, reloading the page:", error);
        location.reload();
    } finally {
        swapping = false;
    }
}

hot.on('purr:edits', async said => {
    if (!sim) return;
    if (said.op === 'start') {
        ({ machine, always } = said);
        sim.share(machine, always ? 1 : 0, heard);
    } else if (said.op === 'edit') {
        try {
            if (!held || !await start(said.identity, said.url)) return;
            drop(2); // The one going in now, and this
            sim.shareSay(OFFER, joined(said.identity + said.running, Uint8Array.from(atob(said.bytes), c => c.charCodeAt(0))));
        } catch (error) {
            warn(`your edit can't be started in this page: ${error?.message ?? error}`);
        }
    } else if (said.op === 'held') {
        warn(`your edit waits and the match plays on without it: ${said.why}. It goes in once you are alone in the match, ` +
            'or in the next one.');
    } else if (said.op === 'built') {
        try {
            if (!await start(said.identity, said.url)) return;
            if (!sim.shareSay(READY, encoder.encode(said.identity))) drop(); // The host has another by now
        } catch (error) {
            sim.shareSay(FAILED, encoder.encode(String(error?.message ?? error)));
        }
    } else if (said.op === 'failed') {
        sim.shareSay(FAILED, encoder.encode(said.why));
    }
});

// A Consensus room takes the builds its project knows: the dev server registers this one, with the account signed in
// on its machine
const asked = new Map(); // Who waits to hear of a build
const register = (projectKey, build, players) => new Promise(done => {
    asked.set(build, done);
    hot.send('purr:consensus', { projectKey, build, players });
    setTimeout(() => done('The dev server did not register the build in 30 seconds. Check the network connection and try again.'), 30000);
});

hot.on('purr:consensus', ({ build, why }) => {
    asked.get(build)?.(why);
    asked.delete(build);
});

addEventListener('purr:loaded', event => {
    drop();
    clearTimeout(settled);
    dismiss();
    sim = event.detail;
    held = false;
    sim.registered(register);
    send({ op: 'start' });
});

// Everyone in a Consensus room runs the same code: a build waits until this page has left it
let waits = 0;
const sayItWaits = () => note("Your change to the game's code waits until this page leaves the Consensus room, where everyone " +
    'runs the same code. Call Session.leave() or reload the page to run it.', true);
addEventListener('purr:waits', sayItWaits); // One loading as the page entered a room

function waitToLeave() {
    if (waits) return;
    const of = sim;
    sayItWaits();
    waits = setInterval(() => {
        if (sim === of && of.hostless) return;
        clearInterval(waits);
        waits = 0;
        if (sim === of && !of.closed) send({ op: 'newest', running: '' });
    }, 250);
}

// The project was built: a match with others in it takes the host's from every machine at once, and a player's own
// when they left it
addEventListener('purr:reload', event => {
    if (sim?.hostless) {
        event.preventDefault();
        waitToLeave();
    }
    if (!held) return;
    event.preventDefault();
    if (!swapping && sim.status.server) send({ op: 'edit', running });
});

// ---- What the person sees, apart from the page's own styles ----

const STYLE = `:host { all: initial; position: fixed; inset: auto 16px 16px auto; z-index: 2147483646; max-width: 420px;
    font: 14px/1.45 system-ui, sans-serif; color: #eee; }
div { background: #1c1c22; border: 1px solid #555; border-radius: 8px; padding: 14px 16px; margin-top: 8px;
    box-shadow: 0 6px 24px #0008; overflow-wrap: anywhere; }
.warn { border-color: #d9a13b; }
p { margin: 0 0 10px; } b { display: block; margin-bottom: 6px; }
button { font: inherit; color: inherit; background: #34343e; border: 1px solid #666; border-radius: 6px; padding: 5px 12px;
    margin-right: 8px; cursor: pointer; } button:hover, button:focus-visible { background: #4a4a58; }`;
let shown = null, question = null, line = null, gone = 0;

function root() {
    if (!shown) {
        const host = document.createElement('purr-edits');
        shown = host.attachShadow({ mode: 'open' });
        shown.append(Object.assign(document.createElement('style'), { textContent: STYLE }));
        // The game doesn't hear what is done here
        for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup', 'touchstart', 'touchend', 'wheel'])
            host.addEventListener(type, event => event.stopPropagation());
    }
    if (!shown.host.isConnected) document.body.append(shown.host);
    return shown;
}

function note(text, warns = false) {
    line?.remove();
    line = Object.assign(document.createElement('div'), { textContent: text, className: warns ? 'warn' : '' });
    line.setAttribute('role', 'status');
    root().append(line);
    clearTimeout(gone);
    gone = setTimeout(() => line?.remove(), warns ? 12000 : 4000);
}

function dismiss() {
    question?.remove();
    question = null;
}

function ask() {
    dismiss();
    document.exitPointerLock?.();
    question = document.createElement('div');
    question.setAttribute('role', 'dialog');
    question.setAttribute('aria-label', "Host's edits");
    question.append(
        Object.assign(document.createElement('b'), { textContent: "The host changed the game's code. Run their edits on this machine?" }),
        Object.assign(document.createElement('p'), { textContent: 'Only accept from someone you trust: this compiles and runs ' +
            "their code on this machine. Your project's files stay as they are." }));
    const button = (text, answer) => {
        const b = Object.assign(document.createElement('button'), { textContent: text, type: 'button' });
        b.onclick = () => {
            dismiss();
            if (answer === 'always') {
                always = true;
                send({ op: 'always' });
            }
            sim.shareSay(answer === 'no' ? DECLINE : ACCEPT);
        };
        question.append(b);
    };
    button('This match', 'match');
    button('Always in this project', 'always');
    button('No', 'no');
    root().append(question);
}
