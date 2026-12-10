// @purrnet/simulation/binding: what a binding (@purrnet/three, and those for other renderers) reads the game through.
// A game's page doesn't need it.

export { FramePacket, PacketEntity, SectionKind } from "./packet.js";
export type { PacketHeader, Section } from "./packet.js";
export type { FrameListener, PageExports, PurrPage, Schema, SimulationKind } from "./simulation.js";
export type { SchemaEnum, SchemaField, SchemaType } from "./values.js";
export { described, PurrError } from "./errors.js";
export { bindEvent, bindSimulated, simulatedInfo } from "./authoring.js";
export type { EventInfo, HeardInfo, SimulatedInfo } from "./authoring.js";
