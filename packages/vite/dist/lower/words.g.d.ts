/** Purr's words: such a name is written `@name`, but after a `.`. */
export declare const WORDS: ReadonlySet<string>;
/** Words only before another name, so only a type or a function named so is written `@name`. */
export declare const LEADING: ReadonlySet<string>;
/** What the language has built in: no type, function or constant can be named so. */
export declare const BUILTIN: ReadonlySet<string>;
/** ...and its generic types. */
export declare const GENERIC: ReadonlySet<string>;
/** What every match declares: a game's own in the global namespace can't be named so. */
export declare const ENGINE: ReadonlySet<string>;
//# sourceMappingURL=words.g.d.ts.map