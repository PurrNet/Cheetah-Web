import { type PType } from "./model.js";
export declare const AGENT_COMPONENT = "Navigation.Agent";
/** Texts have the agent as {0}, the entity it's on as {1}, and what's given as {2}. */
export interface AgentMember {
    readonly type: PType;
    /** The Agent's field it is, read and set as it. */
    readonly field?: string;
    /** What is read of the Agent, where it's no field. */
    readonly read?: string;
    /** What a set of it is, where it's no field (absent: read-only). */
    readonly set?: string;
    /** The Walker's field it sets, for a spawn, which has no Agent yet. */
    readonly way?: string;
    /** ...or the Agent's own for it, which one that's spawned goes by as it comes. */
    readonly made?: string;
}
export declare const AGENT_MEMBERS: Readonly<Record<string, AgentMember>>;
/** What `new PurrNavMeshAgent({ ... })` takes: its settings, and where it's to go. */
export declare const AGENT_OPTIONS: readonly string[];
/** Its methods, every one of which changes it. */
export declare const AGENT_METHODS: Readonly<Record<string, {
    readonly takes?: readonly [string, PType];
    readonly gives: PType;
    readonly call: string;
}>>;
/** Why what Unity's NavMeshAgent has besides is refused, with what to write. */
export declare const AGENT_REFUSED: Readonly<Record<string, string>>;
export declare function agentText(text: string, agent: string, entity: string, value?: string): string;
/** The function that asks or changes another entity's agent, and its lines: `text`, of what a member or a method gives. */
export declare function agentReferenced(name: string, text: string, gives: PType, changes: boolean, takes?: readonly [string, PType]): [string, readonly string[]];
//# sourceMappingURL=agents.d.ts.map