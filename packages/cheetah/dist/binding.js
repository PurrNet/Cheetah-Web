// @purrnet/cheetah/binding: what a binding (@purrnet/three, and those for other renderers) reads the game through.
// A game's page doesn't need it. A renderer's binding extends ModelSimulation.
export { ModelSimulation } from "./models.js";
export { FramePacket, PacketEntity } from "./packet.js";
export { SectionKind } from "./embed.g.js";
export { described, PurrError } from "./errors.js";
export { authenticatorOf, nameAuthenticator, validated } from "./authentication.js";
export { workerHost } from "./simulation.js";
export { bindWorkers, bindEntity, bindEvent, bindInput, bindSimulated, boundEntities, entityInfo, simulatedInfo } from "./authoring.js";
export { bindFamilies, bindPlain } from "./values.js";
export { bindLocal, trackLocal } from "./local-commands.js";
export { bindNative } from "./native.js";
//# sourceMappingURL=binding.js.map