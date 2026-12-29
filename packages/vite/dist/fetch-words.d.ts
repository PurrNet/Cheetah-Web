/** What the fetch of the package's own purr counts by: the one table every engine's has. */
export declare const rules: {
    readonly attempts: 6;
    readonly silenceMs: 30000;
    readonly redirects: 8;
    readonly renames: 41;
    readonly renameWaitMs: 250;
    readonly lockWaitMs: 200;
    readonly lockTries: 5;
    readonly waitsMs: readonly [2000, 4000, 8000];
};
/** What it says. */
export declare const says: {
    unread: () => string;
    invalid: (host: string) => string;
    missing: (version: string, host: string) => string;
    failed: (version: string, why: string, url: string, folder: string) => string;
    other: (named: string, purr: string, has: string, version: string) => string;
    absent: (named: string, purr: string) => string;
    noFolder: (path: string) => string;
    noWrite: (path: string) => string;
    noRead: (path: string) => string;
    noRename: (from: string, to: string) => string;
    address: (url: string) => string;
    unreachable: (url: string, why: string) => string;
    noTls: (url: string) => string;
    noOpenssl: (url: string) => string;
    insecure: (url: string, to: string) => string;
    nowhere: (url: string, status: number) => string;
    round: (url: string) => string;
    gone: (url: string) => string;
    status: (url: string, status: number) => string;
    noResume: (url: string, start: number) => string;
    wrongPart: (url: string) => string;
    longer: (url: string, bytes: number) => string;
    cut: (url: string, got: number, bytes: number) => string;
    silent: (url: string, seconds: number) => string;
    tried: (why: string, times: number) => string;
    wrongHash: (url: string, hash: string, expected: string) => string;
    damaged: (url: string, why: string) => string;
    outside: (url: string, name: string) => string;
    notPurr: (url: string, program: string) => string;
};
//# sourceMappingURL=fetch-words.d.ts.map