// @purrnet/simulation/binding: what a binding (@purrnet/three, and those for other renderers) reads the game through.
// A game's page doesn't need it.
export { FramePacket, PacketEntity, SectionKind } from "./packet.js";
export { described, PurrError } from "./errors.js";
export { authenticatorOf, nameAuthenticator, validated } from "./authentication.js";
export { bindEntity, bindEvent, bindSimulated, entityInfo, simulatedInfo } from "./authoring.js";
//# sourceMappingURL=binding.js.map