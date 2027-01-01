import type MagicString from "magic-string";
import ts from "@typescript/typescript6";
import { type Problem } from "./model.js";
/**
 * What a field holds, as @purrnet/cheetah's packets.ts reads and writes it: one of its words ("i32", "text", "any"), a
 * word and what it's of (["list", "i32"]), or the fields of an object. Its text is part of the packet's id, so it says
 * nothing but what changes the bytes.
 */
export type PacketShape = string | readonly [string, ...(PacketShape | number)[]] | {
    readonly [field: string]: PacketShape;
};
/** A class whose objects a packet's fields hold: `name` in the packet's own file, or `name` of what `from` exports. */
export interface PacketClass {
    readonly name: string;
    readonly from?: string;
    /** `name` is a class of what `from` exports as a whole (`THREE.Vector3`). */
    readonly of?: string;
}
export interface PacketBinding {
    /** Its class's name, with its package's before it when that isn't the game's own. */
    readonly name: string;
    readonly shape: PacketShape;
    /** By the numbers `shape` has of them. */
    readonly classes: readonly PacketClass[];
    /** The `}` that ends the class: what binds it goes before. */
    readonly brace: number;
}
export interface PacketType {
    readonly file: ts.SourceFile;
    /** The class's own name, "" for one with none. */
    readonly name: string;
    readonly end: number;
    /** Undefined for a class that only others extend. */
    readonly packet?: PacketBinding;
}
/** Whether a file may have a packet's class: its text alone, as most have none. */
export declare const PACKET_TEXT: RegExp;
/** Whether `file` has a class of packet, for an editor that asks of one file. */
export declare function holdsPacket(checker: ts.TypeChecker, file: ts.SourceFile): boolean;
/** Each of the program's classes of packet, but those the match's files have as simulated ones. `root`: the project's folder. */
export declare function packetsOf(program: ts.Program, root: string, problems: Problem[]): PacketType[];
/** What the bundle has after a class's fields: its name and shape. */
export declare function bindPacket(s: MagicString, packets: readonly PacketBinding[], line: (text: string) => void): void;
/**
 * A compiled package's classes of packet (an add-on's, from npm), by the text of one of its files: each one's name and
 * its fields'. What a field holds isn't said there, so each value says it as it's sent ("any"). null for a file with none.
 */
export declare function packagedPackets(code: string, file: string, root: string): PacketBinding[] | null;
//# sourceMappingURL=packets.d.ts.map