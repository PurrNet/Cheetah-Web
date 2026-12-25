/** The minimum of an authenticator's class this needs, which the page's package makes sure of: null for a check that broke. */
type Validated<A> = (authenticator: A, payload: string) => Promise<{
    readonly accepted: boolean;
    readonly account: string;
    readonly message: string;
} | null>;
/** @internal What runs beside the server: a proof a line on its input, an answer a line on its output, until its input ends. */
export declare function runAuthenticator<A>(make: () => A, validated: Validated<A>): void;
export {};
//# sourceMappingURL=authenticator-program.d.ts.map