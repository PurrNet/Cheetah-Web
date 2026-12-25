// Written by tools/fetch_words.mjs from notes/frontends/purr-fetch.json: change the table, and run it.
/** What the fetch of the package's own purr counts by: the one table every engine's has. */
export const rules = {
    attempts: 6,
    silenceMs: 30000,
    redirects: 8,
    renames: 41,
    renameWaitMs: 250,
    lockWaitMs: 200,
    lockTries: 5,
    waitsMs: [2000, 4000, 8000],
};
/** What it says. */
export const says = {
    unread: () => `@purrnet/vite's purr.json can't be read. Install @purrnet/vite again, or set another purr in purr({ purr }) in vite.config or the environment variable PURR_COMMAND.`,
    invalid: (host) => `@purrnet/vite's purr.json has an invalid archive for ${host}. Install @purrnet/vite again, or set another purr in purr({ purr }) in vite.config or the environment variable PURR_COMMAND.`,
    missing: (version, host) => `purr ${version} has no release for this system (${host}). Build purr from source and set its path in purr({ purr }) in vite.config or the environment variable PURR_COMMAND.`,
    failed: (version, why, url, folder) => `purr ${version}, which builds the game, couldn't be downloaded: ${why}. The next build tries again (a dev server start, a save or vite build). Or download ${url}, unpack it as the folder ${folder}, or set another purr in purr({ purr }) in vite.config or the environment variable PURR_COMMAND.`,
    other: (named, purr, has, version) => `${named} names ${purr}${has}, but @purrnet/vite needs purr ${version}. Set a purr ${version} there, or clear it to use @purrnet/vite's own.`,
    absent: (named, purr) => `${named} names ${purr}, which isn't there. Set the path of a purr's bin/purr there, or clear it to use @purrnet/vite's own.`,
    noFolder: (path) => `can't create ${path}. Check that the disk has room and that you may write there`,
    noWrite: (path) => `can't write ${path}. Check that the disk has room and that you may write there`,
    noRead: (path) => `can't read ${path}`,
    noRename: (from, to) => `can't rename ${from} to ${to}`,
    address: (url) => `${url} isn't an http or https address`,
    unreachable: (url, why) => `can't reach ${url} (${why})`,
    noTls: (url) => `${url} has no secure connection this system trusts. Check this machine's date and certificates`,
    insecure: (url, to) => `${url} redirects to ${to}, which isn't https`,
    nowhere: (url, status) => `${url} redirects (${status}) without an address`,
    round: (url) => `${url} redirects too many times`,
    gone: (url) => `${url} isn't there (404), so that release may have been removed`,
    status: (url, status) => `${url} answered with HTTP ${status}`,
    noResume: (url, start) => `${url} can't be resumed from byte ${start}`,
    wrongPart: (url) => `${url} sent the wrong part of the file`,
    longer: (url, bytes) => `${url} is longer than the expected ${bytes} bytes`,
    cut: (url, got, bytes) => `${url} ended after ${got} of ${bytes} bytes`,
    silent: (url, seconds) => `${url} didn't answer for ${seconds} seconds`,
    tried: (why, times) => `${why} (asked ${times} times)`,
    wrongHash: (url, hash, expected) => `${url} has the wrong SHA-256, ${hash} instead of ${expected}`,
    damaged: (url, why) => `${url} is damaged (${why})`,
    outside: (url, name) => `${url} has a file that would land outside its folder (${name})`,
    notPurr: (url, program) => `${url} has no bin/${program}, so it isn't purr for this system`,
};
//# sourceMappingURL=fetch-words.js.map