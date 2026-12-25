/**
 * Says a failure on the page, besides the PurrError the page's next call throws: a `purr:failure` event on the window,
 * whose `detail` is the error. A dev server's client hears it (@purrnet/vite's sends it to the terminal and the
 * overlay); this package knows none.
 */
export declare function reportFailure(error: Error): void;
//# sourceMappingURL=failure.d.ts.map