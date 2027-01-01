import { type PlayerID } from "./authoring.js";
import { type PageHost } from "./page.js";
/**
 * A packet that goes from one player's page to others' outside the match, as soon as it can and with no promise that it
 * arrives: voice, a cursor, a ping on a map. Extend it and add fields. Each needs a type or a value to start with, and a
 * `#` field isn't sent. All of it together is 512 bytes at most.
 *
 *     export class VoiceFrame extends MatchPacket {
 *         sequence: i32 = 0;
 *         data = new Uint8Array();
 *     }
 *
 * Send one with `Session.sendPacket(frame)` and hear it with `Session.onPacket(VoiceFrame, (sender, frame) => { ... })`.
 */
export declare abstract class MatchPacket {
    /** @internal TypeScript takes only a class that extends this one for a packet. */
    protected readonly __packet: true;
}
/** A class of packet, as `Session.onPacket` takes it. */
export type PacketClass<T extends MatchPacket = MatchPacket> = new (...args: never[]) => T;
/** @internal What a field holds: @purrnet/vite's PacketShape. */
export type PacketShape = string | readonly [string, ...(PacketShape | number)[]] | {
    readonly [field: string]: PacketShape;
};
/** @internal The entity of the match with these words as the page has it, null for one that isn't there. `type`: as its object of that class, null where it has none. */
export type EntityAt = (b0: number, b1: number, l0: number, l1: number, type?: Function) => unknown;
/** @internal What the build says of a class of packet: its name to other machines, and its fields. `classes`: those they hold. */
export declare function bindPacket(type: Function, name: string, shape: PacketShape, classes?: () => readonly Function[]): void;
/** @internal Session's `onPacket`. A page may hear before its game loads. */
export declare function hearPacket<T extends MatchPacket>(type: PacketClass<T>, listener: (sender: PlayerID, packet: T) => void): () => void;
/** @internal Session's `sendPacket`. `host`: the running program, null for none. `to`: what the page gave after the packet. */
export declare function sendPacket(host: PageHost | null, packet: MatchPacket, to: readonly unknown[]): boolean;
/**
 * @internal Once a frame, after what became of the session was told: hands each packet that came to who hears it. A
 * listener may stop hearing, send, or close the simulation.
 */
export declare function hearPackets(host: PageHost, entityAt: EntityAt): void;
//# sourceMappingURL=packets.d.ts.map