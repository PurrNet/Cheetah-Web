// @purrnet/simulation: a PurrNet Framework game on a web page (notes/three/README.md). It draws nothing:
// @purrnet/three shows the game with Three.js. Simulated classes are written with what's here
// (notes/three/typescript.md) and lowered to the game by @purrnet/vite.

export { Simulation } from "./simulation.js";
export type { ComponentOf, LoadOptions, Status } from "./simulation.js";
export { PurrError } from "./errors.js";
export type { PurrErrorCode } from "./errors.js";
export type { Command, Component, Entity, Game, GameFile, Rotation, Singleton, Vector2, Vector3, Vector4 } from "./types.js";
export { Quat, Vec2, Vec3 } from "./math.js";
export type { f32, i32 } from "./math.js";
export {
    after, before, command, Events, Input, local, MatchEvent, noPlayer, on, simulate, Simulated, Stages, Time, verified,
    view, View,
} from "./authoring.js";
export type {
    Button,
    Devices,
    EventValues,
    FieldsOf,
    Gamepad,
    Keyboard,
    Mouse,
    OrderTarget,
    PlayerID,
    Pointer,
    Sender,
    SimulatedClass,
    SpawnValues,
    Stage,
    ViewOptions,
} from "./authoring.js";
