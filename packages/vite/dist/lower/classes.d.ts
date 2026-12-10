import ts from "@typescript/typescript6";
import { type PType, type Problem, type SimClass } from "./model.js";
/** The name @purrnet/simulation exports `symbol` as, or undefined for a symbol of anything else. */
export declare function ownName(checker: ts.TypeChecker, symbol: ts.Symbol | undefined): string | undefined;
export declare const EVENTS: readonly ["Started", "EarlySpawned", "Spawned", "Destroyed", "PlayerJoined", "PlayerLeft"];
export declare class Classes {
    private readonly checker;
    readonly all: SimClass[];
    readonly byNode: Map<ts.ClassDeclaration, SimClass>;
    readonly problems: Problem[];
    /** The methods marked @after or @before, said once every class is read. */
    private readonly orders;
    /** Each override of a @simulate or @on method, and what it replaces: an unmarked one runs where that does. */
    private readonly replaces;
    /** The class each class under another extends, by its declaration, until every class is found. */
    private readonly above;
    constructor(checker: ts.TypeChecker, files: readonly ts.SourceFile[]);
    /**
     * `@after(...)` and `@before(...)`: each a method of the match (`Wolf.prototype.move`), a class's @simulate methods
     * (`Sheep`), or every other @simulate method (`Stages.Tick`), as the Purr names of the systems or handlers.
     */
    private order;
    /** Whether `cls` isn't declared yet where `at` is: its own class, or one below it in the file. */
    private notYet;
    /** `Stages.Tick`'s Tick. */
    private stageOf;
    /** What `@after(...)` names: a simulated class, or one of its marked methods. */
    private orderTarget;
    /** The simulated class of a class symbol's declaration. */
    classOf(symbol: ts.Symbol | undefined): SimClass | undefined;
    private find;
    /** The class each class under another extends, once every class is found. */
    private link;
    private findNested;
    /**
     * What a class extends: Simulated, Input or MatchEvent (`root`), directly or through another simulated class
     * (`above`, its declaration). Undefined for a class of the page's; an input or an event under another is refused.
     */
    private baseOf;
    private read;
    /** An event's class holds its fields, which it carries, and nothing else. */
    private readEvent;
    private decorators;
    private field;
    /** The type of a field: its annotation, or its initializer's. */
    private fieldType;
    /** A type as written. null after saying why the match can't hold it. */
    typeOfNode(node: ts.TypeNode, at: ts.Node): PType | null;
    /** A type TypeScript worked out (a field's initializer's). */
    private typeOfType;
    /** A list of `element`: of a value, not of another list. */
    private listOf;
    private refuseType;
    private method;
}
//# sourceMappingURL=classes.d.ts.map