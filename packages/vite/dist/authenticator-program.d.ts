/** The minimum of an authenticator's class this needs, which the page's package makes sure of. */
type Validated<A> = (authenticator: A, payload: string, broke: string) => Promise<{
    readonly accepted: boolean;
    readonly account: string;
    readonly message: string;
}>;
/** @internal What runs beside the server: a proof a line on its input, an answer a line on its output, until its input ends. */
export declare function runAuthenticator<A>(make: () => A, validated: Validated<A>): void;
export {};
//# sourceMappingURL=authenticator-program.d.ts.map