import { type ReactNode } from "react";
import { Simulation as ThreeSimulation } from "@purrnet/three";
import type { Component, DefinedEntity, Entity, EntityInstance, Game, LoadOptions, Simulated } from "@purrnet/cheetah";
type Kind = Component | (abstract new (...args: never[]) => Simulated) | DefinedEntity;
/** What `<Simulation>` takes: the game, and `Simulation.load`'s options, which are read once, as it loads. */
export interface SimulationProps extends LoadOptions {
    /** The game to run: `import { game } from "./game/game.js"`. Another one closes the match and loads that. */
    readonly game: Game;
    /** What shows the match. They render once it has loaded. */
    readonly children?: ReactNode;
    /** What to show while it loads. */
    readonly fallback?: ReactNode;
}
/** The simulation, as `useSimulation` gives it: `@purrnet/three`'s. */
export type Simulation = ThreeSimulation;
/**
 * Runs the game while it's mounted, a frame of it before each of the canvas's. A page has one. An error, in loading or
 * from the running game, is thrown to the nearest error boundary.
 */
export declare function Simulation({ game, children, fallback, ...options }: SimulationProps): ReactNode;
/** What `<Entities>` takes. */
export interface EntitiesProps<E> {
    /** The simulated class, `defineEntity` or component whose entities to show. */
    readonly of: E;
    /** What shows one of them. Its place is the entity's: (0, 0, 0) is where the match has it. */
    readonly children: (entity: Shows<E>) => ReactNode;
}
/** What `<Entities of={...}>` hands its function: the class's object, or the entity. */
export type Shows<E> = E extends abstract new (...args: never[]) => infer T ? T : E extends DefinedEntity<infer D> ? EntityInstance<D> : Entity;
/**
 * Shows each entity of a class with what its function returns, in a group the match moves every frame. The function runs
 * when an entity comes, and again when the component around it renders.
 */
export declare function Entities<E extends Kind>({ of, children }: EntitiesProps<E>): ReactNode;
/**
 * The running simulation, or null until it has loaded. For its commands and `sim.modelOf`, in events and `useFrame`. Works
 * outside `<Canvas>` too.
 */
export declare function useSimulation(): Simulation | null;
/**
 * What `read` returns of the match, or undefined until it has loaded. It's read after every frame, and the component
 * renders again only when it's another value: return a number, a string, or an array of them or of entities. Works
 * outside `<Canvas>` too, as for a HUD.
 */
export declare function useMatch<T>(read: (sim: Simulation) => T): T | undefined;
export { PurrError, Session } from "@purrnet/cheetah";
export type { Component, Entity, Game, LoadOptions, Status } from "@purrnet/cheetah";
//# sourceMappingURL=index.d.ts.map