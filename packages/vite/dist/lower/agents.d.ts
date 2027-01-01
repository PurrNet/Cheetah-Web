import { type NavKind, type PType } from "./model.js";
/** Texts have the agent, the obstacle or the link as {0}, the entity it's on as {1}, and what's given as {2}. */
export interface NavMember {
    readonly type: PType;
    /** The component's field it is, read and set as it. */
    readonly field?: string;
    /** That field is true where this is false. */
    readonly opposite?: true;
    /** The function of SUPPORT its texts call. */
    readonly support?: string;
    /** What is read of the component, where it's no field. */
    readonly read?: string;
    /** What a set of it is, where it's no field (absent: read-only). */
    readonly set?: string;
    /** The Walker's field it sets, for a spawn, which has no Agent yet. */
    readonly way?: string;
    /** ...or the Agent's own for it, which one that's spawned goes by as it comes. */
    readonly made?: string;
    /** Why it can't be set, where there's more to say than that. */
    readonly why?: string;
    /** It's how large it is: nothing where that isn't above 0. */
    readonly large?: true;
    /** The least and the most a field can be, and how a message says it. What the match works out is kept between the two, or where it's `asGiven` the package says what's wrong with it. */
    readonly range?: {
        readonly least: number;
        readonly most: number;
        readonly said: string;
        readonly asGiven?: true;
    };
}
export interface NavMethod {
    readonly takes?: readonly [string, PType];
    readonly gives: PType;
    readonly call: string;
    /** It changes nothing of the component itself. */
    readonly reads?: true;
}
/** A component of the package's that an entity has one of, by the name TypeScript has it. */
export interface NavPart {
    readonly name: string;
    readonly component: string;
    readonly members: Readonly<Record<string, NavMember>>;
    /** What `new PurrNavMeshAgent({ ... })` takes. */
    readonly options: readonly string[];
    /** Its methods, every one of which changes the match. */
    readonly methods: Readonly<Record<string, NavMethod>>;
    /** Why what Unity's has besides is refused, with what to write. */
    readonly refused: Readonly<Record<string, string>>;
    /** A method that asks for this entity's own, as a message shows it. */
    readonly like: string;
}
export declare const NAV_PARTS: Readonly<Record<NavKind, NavPart>>;
/** Which of the three is called `name`, as ownName has it. */
export declare function navNamed(name: string | undefined): NavKind | undefined;
/** `value`, kept in the member's range. */
export declare function navHeld({ range }: NavMember, value: string): string;
export declare function navText(text: string, part: string, entity: string, value?: string): string;
/** The function that asks or changes another entity's agent, obstacle or link, and its lines: `text`, of what a member or a method gives. */
export declare function navReferenced(kind: NavKind, name: string, text: string, gives: PType, changes: boolean, takes?: readonly [string, PType], reads?: boolean): [string, readonly string[]];
//# sourceMappingURL=agents.d.ts.map