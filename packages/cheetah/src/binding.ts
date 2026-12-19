// @purrnet/cheetah/binding: what a binding (@purrnet/three, and those for other renderers) reads the game through.
// A game's page doesn't need it.

export { FramePacket, PacketEntity, SectionKind } from "./packet.js";
export type { PacketHeader, Section } from "./packet.js";
export type { FrameListener, PageExports, PurrPage, Schema, SimulationKind } from "./simulation.js";
export type { SchemaEnum, SchemaField, SchemaType } from "./values.js";
export { described, PurrError } from "./errors.js";
export { authenticatorOf, nameAuthenticator, validated } from "./authentication.js";
export type { AuthenticationResult, MatchAuthenticator } from "./authentication.js";
export { bindEntity, bindEvent, bindSimulated, entityInfo, simulatedInfo } from "./authoring.js";
export type { DefinedEntityInfo, DefinedEntitySlotInfo, EventInfo, HeardInfo, SimulatedInfo } from "./authoring.js";
export { bindLocal, trackLocal } from "./local-commands.js";
