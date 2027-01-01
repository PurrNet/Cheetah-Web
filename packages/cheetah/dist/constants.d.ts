/** The way to what the match reads: "lives", or null for each place in a list. What is there is read whole. */
type Part = readonly (string | null)[];
/** @internal `value`, of which these `parts` can't change from here on. Nothing else of it is touched. `name`: what the page calls it. */
export declare function lockConstant<T>(value: T, parts: readonly Part[], name: string): T;
export {};
//# sourceMappingURL=constants.d.ts.map