// What the module purr web writes (game.js, game.d.ts) is typed by: the game, its components and singletons, and the
// values their fields hold.

/** A file of the game's build, beside the module that names it. */
export interface GameFile {
    readonly url: string;
    readonly size: number;
}

/** The game, as the module purr web wrote exports it (`import { game } from "./game/game.js"`). */
export interface Game {
    readonly name: string;
    /** The build's types, which the program it names must have: a module and a program of two builds are refused. */
    readonly typesHash: string;
    /** purr.js, which runs the program in the page. */
    readonly runtime: string;
    readonly program: GameFile;
    readonly pack: GameFile | null;
    /** The flags enums, by name, whose values are numbers (their members' bits) where another enum's are names. */
    readonly flags: readonly string[];
}

/** One of the game's components, as its module exports it (`import { Runner } from "./game/game.js"`). */
export interface Component<Value = unknown> {
    readonly kind: "component";
    /** Its name in the game, qualified by its package's (`Box3D.Body`). */
    readonly name: string;
    readonly game: Game;
    /** Never there: what its values are, for TypeScript alone. */
    readonly __value?: Value;
}

/** One of the game's singletons, as its module exports it. */
export interface Singleton<Value = unknown> {
    readonly kind: "singleton";
    readonly name: string;
    readonly game: Game;
    /** Never there: what its value is, for TypeScript alone. */
    readonly __value?: Value;
}

/**
 * One of the game's commands, as its module exports it (`import { Mark } from "./game/game.js"`): a player's action the
 * page sends (`sim.send(Mark, { at })`), which the match's tick runs on every machine.
 */
export interface Command<Values = unknown> {
    readonly kind: "command";
    readonly name: string;
    readonly game: Game;
    /** Its code takes an entity's components: a send names the entity it's for. */
    readonly perEntity: boolean;
    /** Its text values' defaults, which a send that leaves them out gets. */
    readonly texts?: Readonly<Record<string, string>>;
    /** Never there: what it's sent with, for TypeScript alone. */
    readonly __values?: Values;
}

/** Two numbers as the game's module types a float2 or int2: a Vec2 when read, and anything with x and y when sent. */
export interface Vector2<T = number> {
    readonly x: T;
    readonly y: T;
}

/** A float3 or int3 as the game's module types it: a Vec3 when read, and anything with x, y and z (a THREE.Vector3)
 * when sent. */
export interface Vector3<T = number> {
    readonly x: T;
    readonly y: T;
    readonly z: T;
}

export interface Vector4<T = number> {
    readonly x: T;
    readonly y: T;
    readonly z: T;
    readonly w: T;
}

/** A quaternion as the game's module types it: a Quat when read, and anything with x, y, z and w when sent. */
export interface Rotation {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly w: number;
}

/** One of the match's entities (or this machine's own, `local`), for as long as it lives. */
export interface Entity {
    readonly parent: Entity | null;
    localPosition: import("./math.js").Vec3;
    localRotation: import("./math.js").Quat;
    localScale: import("./math.js").Vec3;
    /** Change parent at tick end. Pass false to keep the local transform. */
    setParent(parent: Entity | null, worldPositionStays?: boolean): void;
    /** It's this machine's player's (its Owner is this machine's player). */
    readonly isOwner: boolean;
    /** It's this machine's alone: a local entity, never sent, rolled back or hashed. */
    readonly local: boolean;
    /** It was in the last frame: false once it's destroyed. */
    readonly alive: boolean;
}
