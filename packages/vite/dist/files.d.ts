/**
 * The file at `from` in the place of `to`. Windows refuses while another program has `to` open, which whatever looks at a
 * new file does for a moment: that's asked again until it's let go, for ten seconds at most (purr's own files the same,
 * engine/include/purr/internal/held_file.h).
 */
export declare function replaceFile(from: string, to: string): void;
//# sourceMappingURL=files.d.ts.map