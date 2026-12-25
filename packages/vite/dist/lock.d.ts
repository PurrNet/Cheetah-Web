import { type FileHandle } from "node:fs/promises";
/** The lock, which closing it lets go; null while it's another program's. Throws where the file can't be had. */
export declare function hold(path: string): Promise<FileHandle | null>;
//# sourceMappingURL=lock.d.ts.map