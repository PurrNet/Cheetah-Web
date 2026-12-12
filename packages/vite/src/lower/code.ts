// A simulated method's body as Purr (notes/three/typescript.md, What it becomes): its statements and expressions, and
// what it reaches, which says the parameters of the system, handler, command or function it becomes.

import ts from "@typescript/typescript6";
import { ownName, type Classes } from "./classes.js";
import {
    ANIMATOR, ANIM_STATE_INFO, ANIM_TRANSITION_INFO, AUDIENCE, BEHAVIOR_STATUS, BODY_TYPE, BOOL, CHUNK, FLOAT, GEO_BOUNDS, GEO_MESH, INT, INT3, NAV_HIT, NAV_MESH, NAV_NEAREST, NAV_PATH, NAV_PATH_STATUS, PLAYER, QUAT, TEXT, VEC2, VEC3, VISIBILITY_GROUP, VOID,
    problemAt, purrLocal, purrType, sameType, spoken,
    type Problem, type PType, type Shown, type SimBehaviorTree, type SimClass, type SimEntity, type SimEntitySlot, type SimMethod,
} from "./model.js";
import type { Out } from "./out.js";
import {
    bodyTypePurr, jointCommonFields, jointSpec, mergeTilemapCells, physicsComponentFromOwn,
    physicsComponentSpec, physicsEventFields, PHYSICS_WORLD_SETTINGS,
    type PhysicsDim,
} from "./physics.js";
import type { Dispatch, Tree, Variant } from "./tree.js";

function localPose(name: string): boolean {
    return name === "localPosition" || name === "localRotation" || name === "localScale";
}

/** None, read, written. */
export type Access = 0 | 1 | 2;

/** What a method's code reaches: its parameters in Purr. */
export class Needs {
    self: Access = 0;
    transform: Access = 0;
    body: Access = 0;
    capsule: Access = 0;
    physics: Access = 0;
    time = false;
    viewTime = false;
    matchTime: Access = 0;
    chunksStreaming: Access = 0;
    behaviorAgent: Access = 0;
    readonly behaviorTrees = new Set<SimBehaviorTree>();
    world: Access = 0;
    /** The entity itself (this): a function is handed it. */
    entity = false;
    /** The components of the entity's other classes it reaches, those above the method's own or under it. */
    readonly components = new Map<SimClass, Access>();
    readonly statics = new Map<SimClass, Access>();
    /** The classes its loops go through (findAll), and whether a loop reads their fields from the row. */
    readonly queries = new Map<SimClass, boolean>();
    /** The defined entities its loops go through (Def.findAll()). */
    readonly entityQueries = new Map<SimEntity, boolean>();
    /** Sibling / ECS component parameters read (1) or written (2) by this method, keyed by TS parameter name. */
    readonly paramAccess = new Map<string, Access>();
    /** Defined entities with compound parts / tilemaps spawned by this code. */
    readonly attachParts = new Set<SimEntity>();

    component(cls: SimClass, access: Access): void {
        this.components.set(cls, Math.max(this.components.get(cls) ?? 0, access) as Access);
    }

    static(cls: SimClass, access: Access): void {
        this.statics.set(cls, Math.max(this.statics.get(cls) ?? 0, access) as Access);
    }

    param(name: string, access: Access): void {
        this.paramAccess.set(name, Math.max(this.paramAccess.get(name) ?? 0, access) as Access);
    }

    key(): string {
        return [this.self, this.transform, this.body, this.capsule, this.physics, this.time, this.viewTime, this.matchTime,
                this.chunksStreaming, this.behaviorAgent,
                [...this.behaviorTrees].map(b => b.holder).sort().join(","),
                this.world, this.entity,
                [...this.statics].map(([c, a]) => c.name + a).sort().join(),
                [...this.components].map(([c, a]) => c.name + a).sort().join(";")].join();
    }
}

/** A value of the code: its Purr, its type, and what's known of it. */
interface Value {
    readonly code: string;
    readonly type: PType;
    /** A literal whole number (`2`), which is an i32 beside one and an f32 elsewhere. */
    readonly whole?: number;
    /** A whole number in a number's type (Math.floor's): an i32 slot takes it as int(...). */
    readonly rounded?: boolean;
    /** A loop's row, whose fields are read from the row. */
    readonly row?: { readonly name: string; readonly cls: SimClass };
    /** For a physics component accessed via an entity handle (`c.body`), the owning entity's Purr code. */
    readonly ownerEntity?: string;
    /** String literal content, when known (used for BodyType enum coercion). */
    readonly textLiteral?: string;
    /** Optional value (`T?` in Purr, e.g. from `Map.get(k)`): unwrapped with `??`, `!`, or `!== undefined`. */
    readonly optional?: boolean;
}

interface Local {
    readonly purr: string;
    readonly type: PType;
    /** A const given a whole number in a number's type (Math.floor's): an i32 takes it. */
    readonly rounded?: boolean;
    readonly row?: { readonly name: string; readonly cls: SimClass };
    /** A parameter, or a loop's value: read, never changed in place (a list of it is a copy TypeScript shares). */
    readonly given?: boolean;
    /** Optional value (`T?` in Purr, e.g. `const v = map.get(k)`). */
    readonly optional?: boolean;
    /** A sibling / ECS component parameter on @simulate, @on or @command. */
    readonly componentParam?: { readonly tsName: string; readonly kind: "simulated" | "physics" | "animator" };
}

const MATH: Record<string, { readonly purr: string; readonly args: number; readonly whole?: boolean }> = {
    abs: { purr: "Math.Abs", args: 1 }, sign: { purr: "Math.Sign", args: 1 },
    sqrt: { purr: "Math.Sqrt", args: 1 }, sin: { purr: "Math.Sin", args: 1 }, cos: { purr: "Math.Cos", args: 1 },
    tan: { purr: "Math.Tan", args: 1 }, asin: { purr: "Math.Asin", args: 1 }, acos: { purr: "Math.Acos", args: 1 },
    atan: { purr: "Math.Atan", args: 1 }, atan2: { purr: "Math.Atan2", args: 2 }, exp: { purr: "Math.Exp", args: 1 },
    log: { purr: "Math.Log", args: 1 }, log2: { purr: "Math.Log2", args: 1 }, log10: { purr: "Math.Log10", args: 1 },
    pow: { purr: "Math.Pow", args: 2 }, min: { purr: "Math.Min", args: 2 }, max: { purr: "Math.Max", args: 2 },
    floor: { purr: "Math.Floor", args: 1, whole: true }, ceil: { purr: "Math.Ceil", args: 1, whole: true },
    trunc: { purr: "Math.Trunc", args: 1, whole: true },
};

/** A list's methods that change it, each a statement of its own. */
const LIST_CHANGES = new Set(["push", "pop", "shift", "splice", "sort"]);
/** A Map's methods that change it. */
const MAP_CHANGES = new Set(["set", "delete", "clear"]);
/** A Set's methods that change it. */
const SET_CHANGES = new Set(["add", "delete", "clear"]);
/** Geometry.Mesh methods that mutate the mesh in place. */
const GEO_MESH_CHANGES = new Set([
    "clear", "addBox", "addGrid", "addSphere", "addCylinder",
    "append", "weld", "recalculateNormals", "recalculateTangents", "transform", "flipWinding",
]);
/** Audience / NavMesh methods that mutate the value in place. */
const VALUE_CHANGES = new Set(["add", "remove", "build"]);

const VECTOR_CONSTANTS: Record<string, string> = {
    "Vec2.zero": "float2(0, 0)", "Vec2.one": "float2(1, 1)",
    "Vec3.zero": "float3(0, 0, 0)", "Vec3.one": "float3(1, 1, 1)", "Vec3.up": "float3(0, 1, 0)",
    "Vec3.down": "float3(0, -1, 0)", "Vec3.right": "float3(1, 0, 0)", "Vec3.left": "float3(-1, 0, 0)",
    "Vec3.forward": "float3(0, 0, 1)", "Vec3.back": "float3(0, 0, -1)", "Quat.identity": "quaternion.identity",
};

/** Thrown where a construct is refused: the problem's been said, and the method goes no further. */
class Refused extends Error {}

/** What every method's code is lowered with: the program's classes, and what the writer keeps across methods. */
export interface Context {
    readonly checker: ts.TypeChecker;
    readonly classes: Classes;
    readonly tree: Tree;
    /** Each function's needs as known so far, by its variant's key: a call hands it those. */
    readonly helperNeeds: ReadonlyMap<string, Needs>;
    /** Each `View(...)` call of a class's, numbered in the order they're written. */
    readonly shownIndex: ReadonlyMap<ts.CallExpression, number>;
    /** The functions of SUPPORT the game's code calls, which the writer adds once. */
    readonly support: Set<string>;
    /** Generated per-type support helpers written once after SUPPORT. */
    readonly customSupport: Map<string, readonly string[]>;
    /** A function the code calls: the writer writes it once. */
    use(variant: Variant): void;
    /** A call through a reference that tests the entity's class: the writer writes its function once. */
    useAny(dispatch: Dispatch): void;
}

/**
 * How a method is compiled: for which class (`view`, whose overrides its calls on `this` run), and as what: an entry's
 * system or handler, a function, or an entry as a function (`super.tick()`).
 */
export interface Compile {
    readonly view: SimClass;
    readonly form: "entry" | "function" | "base";
}

/** A component's class's depth, then name: the order a function takes components in. */
function depthOf(cls: SimClass): number {
    let n = 0;
    for (let at = cls.base; at; at = at.base) n++;
    return n;
}

/** The components a function of `owner`'s is handed, in its parameters' order: its own first, then those above. */
export function componentsOf(needs: Needs, owner: SimClass): [SimClass, Access][] {
    const rest = [...needs.components].sort(([a], [b]) => depthOf(a) - depthOf(b) || (a.name < b.name ? -1 : 1));
    return needs.self ? [[owner, needs.self], ...rest] : rest;
}

/** A component's parameter in a method of `owner`'s: its own is purrSelf, another class's purrUnit. */
export function componentName(cls: SimClass, owner: SimClass): string {
    return cls === owner ? "purrSelf" : `purr${cls.name}`;
}

export function mergeNeeds(into: Needs, from: Needs): void {
    into.self = Math.max(into.self, from.self) as Access;
    into.transform = Math.max(into.transform, from.transform) as Access;
    into.body = Math.max(into.body, from.body) as Access;
    into.capsule = Math.max(into.capsule, from.capsule) as Access;
    into.physics = Math.max(into.physics, from.physics) as Access;
    into.time ||= from.time;
    into.viewTime ||= from.viewTime;
    into.matchTime = Math.max(into.matchTime, from.matchTime) as Access;
    into.chunksStreaming = Math.max(into.chunksStreaming, from.chunksStreaming) as Access;
    into.behaviorAgent = Math.max(into.behaviorAgent, from.behaviorAgent) as Access;
    for (const bt of from.behaviorTrees) into.behaviorTrees.add(bt);
    into.world = Math.max(into.world, from.world) as Access;
    into.entity ||= from.entity;
    for (const [c, a] of from.components) into.component(c, a);
    for (const [s, a] of from.statics) into.static(s, a);
}

/** What a call through a reference that tests the entity's class reaches: what each case's body does. */
export function anyNeeds(dispatch: Dispatch, helperNeeds: ReadonlyMap<string, Needs>): { needs: Needs; writes: boolean } {
    const needs = new Needs();
    let writes = false;
    let world: Access = 1;
    for (const c of dispatch.cases) {
        const n = helperNeeds.get(c.variant.key) ?? new Needs();
        writes ||= n.self === 2 || n.transform === 2 || n.body === 2 || n.capsule === 2 || [...n.components.values()].includes(2);
        needs.time ||= n.time;
        needs.viewTime ||= n.viewTime;
        needs.matchTime = Math.max(needs.matchTime, n.matchTime) as Access;
        needs.chunksStreaming = Math.max(needs.chunksStreaming, n.chunksStreaming) as Access;
        needs.behaviorAgent = Math.max(needs.behaviorAgent, n.behaviorAgent) as Access;
        for (const bt of n.behaviorTrees) needs.behaviorTrees.add(bt);
        needs.physics = Math.max(needs.physics, n.physics) as Access;
        for (const [s, a] of n.statics) needs.static(s, a);
        world = Math.max(world, n.world) as Access;
    }
    needs.world = writes ? 2 : world;
    return { needs, writes };
}

/** Lowers one method's body into `out`, at `indent`, and says what it reached. */
export class Code {
    readonly needs = new Needs();
    /** Its `View(() => ...)`s, as lowered. */
    readonly shown: Shown[] = [];
    private readonly scopes: Map<string, Local>[] = [new Map()];
    private temps = 0;
    /** The call a statement is made of, which may change another entity's components (other.damage(2);). */
    private statementCall: ts.CallExpression | null = null;
    /** The Edits that call asked for, which the statement wraps it in. */
    private edits: string[] = [];
    private readonly inHelper: boolean;
    private readonly isInput: boolean;
    /** Whether this method runs on the fixed physics step (Physics3D/Physics2D Touched, Parted, Hit handlers). */
    private readonly fixedSide: boolean;
    private readonly checker: ts.TypeChecker;
    private readonly classes: Classes;
    private readonly tree: Tree;
    private readonly helperNeeds: ReadonlyMap<string, Needs>;
    private readonly shownIndex: ReadonlyMap<ts.CallExpression, number>;
    private readonly support: Set<string>;
    private readonly customSupport: Map<string, readonly string[]>;
    /** The method's class: its component is purrSelf. */
    private readonly owner: SimClass;
    /** The class the code is compiled for: its calls on `this` run that class's overrides. */
    private readonly runsFor: SimClass;
    private readonly form: Compile["form"];
    /** If this method takes a physics Body sibling parameter, its TS name (reused for `this.position` and `ignore: this`). */
    private readonly bodyParamName: string | null = null;
    /** If this method takes a physics CapsuleCollider sibling parameter, its TS name (reused for CharacterController). */
    private readonly capsuleParamName: string | null = null;
    /** Whether this method runs per-entity (non-static, OR static ECS system with component parameters). */
    private readonly hasMatchedEntity: boolean;
    /** Nesting depth of `for (... of Foo.findAll())` query loops (Purr forbids `await` inside query loops). */
    private inQueryLoop = 0;

    constructor(
        private readonly ctx: Context,
        private readonly method: SimMethod,
        private readonly out: Out,
        private readonly problems: Problem[],
        as?: Compile,
    ) {
        this.checker = ctx.checker;
        this.classes = ctx.classes;
        this.tree = ctx.tree;
        this.helperNeeds = ctx.helperNeeds;
        this.shownIndex = ctx.shownIndex;
        this.support = ctx.support;
        this.customSupport = ctx.customSupport;
        this.owner = method.owner;
        this.runsFor = as?.view ?? method.owner;
        this.form = as?.form ?? (method.kind === "helper" ? "function" : "entry");
        this.inHelper = this.form !== "entry";
        this.isInput = method.owner.kind === "input";
        this.fixedSide = method.kind === "on" && method.eventPhysics !== undefined;
        this.hasMatchedEntity = !method.isStatic || method.params.some(p => p.component !== undefined);
        for (const p of method.params) {
            this.declare(p.name, p.type, p.node.name, false, true,
                p.component ? { tsName: p.name, kind: p.component } : undefined);
            if (p.component) {
                this.needs.paramAccess.set(p.name, 0);
                if (p.component === "physics" && p.type.k === "physicsComp" && p.type.name === "Body") {
                    this.bodyParamName = p.name;
                }
                if (p.component === "physics" && p.type.k === "physicsComp" && p.type.name === "CapsuleCollider") {
                    this.capsuleParamName = p.name;
                }
            }
        }
        if (method.sender) this.declare(method.sender.name, PLAYER, method.sender.node.name);
    }

    /** A parameter's name in Purr (a Purr keyword gets a _). */
    purrName(name: string): string {
        return this.find(name)?.purr ?? name;
    }

    /** The body's statements, each a line or more of `out`. False once something in it was refused. */
    body(indent: number): boolean {
        const body = this.method.node.body!;
        if (this.form === "entry" && this.method.changedField) {
            const valueParams = this.method.params.filter(p => !p.component);
            if (valueParams.length === 1) {
                const p0 = valueParams[0]!;
                this.out.line(indent, `${purrType(p0.type)} ${this.purrName(p0.name)} = purrChange.value;`, p0.node);
            } else if (valueParams.length === 2) {
                const p0 = valueParams[0]!;
                const p1 = valueParams[1]!;
                this.out.line(indent, `${purrType(p0.type)} ${this.purrName(p0.name)} = purrChange.old;`, p0.node);
                this.out.line(indent, `${purrType(p1.type)} ${this.purrName(p1.name)} = purrChange.value;`, p1.node);
            }
        }
        let ok = true;
        for (const statement of body.statements) {
            try {
                this.statement(statement, indent);
            } catch (e) {
                if (!(e instanceof Refused)) throw e;
                ok = false;
            }
        }
        return ok;
    }

    // ---------------------------------------------------------------------------------------------------- statements

    private statement(node: ts.Statement, indent: number): void {
        if (ts.isBlock(node)) {
            this.out.line(indent, "{", node);
            this.scoped(() => { for (const s of node.statements) this.statement(s, indent + 1); });
            this.out.line(indent, "}", null);
            return;
        }
        if (ts.isVariableStatement(node)) {
            const isConst = (node.declarationList.flags & ts.NodeFlags.Const) !== 0;
            for (const d of node.declarationList.declarations) this.variable(d, isConst, indent);
            return;
        }
        if (ts.isExpressionStatement(node)) {
            this.expressionStatement(node.expression, node, indent);
            return;
        }
        if (ts.isIfStatement(node)) {
            const condClean = skipOuter(node.expression);
            if (ts.isIdentifier(condClean) && this.find(condClean.text)?.componentParam) {
                this.statement(node.thenStatement, indent);
                return;
            }
            const condition = this.condition(node.expression);
            this.out.line(indent, `if (${condition})`, node);
            this.branch(node.thenStatement, indent);
            if (node.elseStatement) {
                this.out.line(indent, "else", node.elseStatement);
                this.branch(node.elseStatement, indent);
            }
            return;
        }
        if (ts.isReturnStatement(node)) {
            if (!node.expression) {
                this.out.line(indent, "return;", node);
                return;
            }
            if (this.method.returns.k === "void") throw this.refuse("PTS0002", node, "this method gives nothing back");
            const given = this.expression(node.expression, this.method.returns);
            this.notShared(node.expression, given);
            const value = this.coerce(given, this.method.returns, node.expression);
            this.out.line(indent, `return ${value};`, node);
            return;
        }
        if (ts.isWhileStatement(node)) {
            this.out.line(indent, `while (${this.condition(node.expression)})`, node);
            this.branch(node.statement, indent);
            return;
        }
        if (ts.isForStatement(node)) {
            this.forLoop(node, indent);
            return;
        }
        if (ts.isForOfStatement(node)) {
            this.forOf(node, indent);
            return;
        }
        if (ts.isBreakStatement(node) || ts.isContinueStatement(node)) {
            if (node.label) throw this.refuse("PTS0002", node, "a labeled break or continue isn't built");
            this.out.line(indent, ts.isBreakStatement(node) ? "break;" : "continue;", node);
            return;
        }
        if (ts.isEmptyStatement(node)) return;
        if (ts.isSwitchStatement(node)) {
            this.switchStatement(node, indent);
            return;
        }
        const what = ts.isDoStatement(node) ? "do ... while isn't built: write while"
            : ts.isThrowStatement(node) || ts.isTryStatement(node) ? "simulated code doesn't throw or catch: the match " +
                "goes on, so check the case with if and return"
            : ts.isForInStatement(node) ? "for ... in isn't built: write for ... of Runner.findAll(), or a counted for"
            : ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) ? "a function or class inside a " +
                "simulated method isn't built: write a method of the class"
            : "this statement isn't built in simulated code";
        throw this.refuse("PTS0002", node, what);
    }

    /** A switch of an i32, its cases constants, none falling into the next. */
    private switchStatement(node: ts.SwitchStatement, indent: number): void {
        const selector = this.expression(node.expression, INT);
        if (selector.type.k !== "int") {
            throw this.refuse("PTS0002", node.expression, `a switch in simulated code is of an i32, and this is ` +
                `${spoken(selector.type)}: write if and else if`);
        }
        this.out.line(indent, `switch (${selector.code})`, node);
        this.out.line(indent, "{", null);
        const clauses = node.caseBlock.clauses;
        this.scoped(() => clauses.forEach((clause, i) => {
            if (ts.isCaseClause(clause)) {
                const value = this.expression(clause.expression, INT);
                if (value.type.k !== "int" || (value.whole === undefined && !/^-?\d+$/.test(value.code))) {
                    throw this.refuse("PTS0002", clause.expression, "a case is a whole number written there (case 2:)");
                }
                this.out.line(indent + 1, `case ${value.whole === undefined ? value.code : intText(value.whole)}:`, clause);
            } else {
                this.out.line(indent + 1, "default:", clause);
            }
            if (!clause.statements.length) return; // A label of the next clause's code
            for (const s of clause.statements) this.statement(s, indent + 2);
            if (!endsInJump(clause.statements)) {
                if (i < clauses.length - 1) {
                    throw this.refuse("PTS0002", clause, "this case goes on into the next, which simulated code doesn't: " +
                        "end it with break (or return), or put the cases' labels together (case 1: case 2: ...)");
                }
                this.out.line(indent + 2, "break;", null);
            }
        }));
        this.out.line(indent, "}", null);
    }

    private branch(node: ts.Statement, indent: number): void {
        if (ts.isBlock(node)) this.statement(node, indent);
        else {
            this.out.line(indent, "{", node);
            this.scoped(() => this.statement(node, indent + 1));
            this.out.line(indent, "}", null);
        }
    }

    private scoped(run: () => void): void {
        this.scopes.push(new Map());
        try { run(); } finally { this.scopes.pop(); }
    }

    private variable(d: ts.VariableDeclaration, isConst: boolean, indent: number): void {
        if (!ts.isIdentifier(d.name)) throw this.refuse("PTS0002", d.name, "a destructured variable isn't built: name each");
        if (!d.initializer) {
            throw this.refuse("PTS0002", d.name, `${d.name.text} starts with a value in simulated code: give it one`);
        }
        let type: PType | null = null;
        if (d.type) {
            type = this.classes.typeOfNode(d.type, d.name);
            if (!type) throw new Refused();
        } else {
            const container = this.classes.containerFromInit(d.initializer, d.name, false);
            if (container === null) throw new Refused();
            if (container) type = container;
        }
        const init = skipOuter(d.initializer);
        if (ts.isCallExpression(init) && ts.isPropertyAccessExpression(init.expression)
            && (init.expression.name.text === "pop" || init.expression.name.text === "shift")
            && this.isList(init.expression.expression)) {
            // const last = items.pop() / const first = items.shift(): element taken out (zero from an empty list)
            const op = init.expression.name.text;
            const list = this.expression(init.expression.expression);
            if (list.type.k !== "list") throw this.refuse("PTS0002", init, `${op} takes an element of a list`);
            const element = list.type.of;
            if (type && !sameType(type, element)) {
                throw this.refuse("PTS0001", d.initializer, `this is ${spoken(element)}, where ${spoken(type)} is`);
            }
            const purr = this.declare(d.name.text, element, d.name);
            this.out.line(indent, `mut ${purrType(element)} ${purr} = ${zeroOf(element)};`, d);
            this.listChange(init, init.expression.expression, op, d, indent, purr);
            return;
        }
        let value: Value;
        let code: string;
        try {
            value = this.expression(d.initializer, type ?? undefined);
            this.notShared(d.initializer, value);
            if (value.type.k === "void") throw this.refuse("PTS0002", d.initializer, "this gives no value to keep");
            if (value.row) throw this.refuse("PTS0002", d.initializer, "a loop's entity is used where it's named");
            if (value.optional) {
                if (!isConst && this.assigned(d.name)) {
                    throw this.refuse("PTS0002", d.name, `unwrap ${d.name.text} first (${d.initializer.getText()} ?? fallback) before reassigning it`);
                }
                const purr = this.declare(d.name.text, value.type, d.name, false, false, undefined, true);
                this.out.line(indent, `var ${purr} = ${value.code};`, d);
                return;
            }
            if (!type) type = value.whole !== undefined && value.type.k === "int" ? FLOAT : value.type;
            code = this.coerce(value, type, d.initializer);
        } catch (err) {
            if (err instanceof Refused) {
                // Keep the local name in scope so downstream lines don't cascade misleading PTS0003 errors.
                const tsType = this.checker.getTypeAtLocation(d.name);
                const fallback: PType = type
                    ?? ((tsType.flags & ts.TypeFlags.StringLike) !== 0 ? TEXT
                        : (tsType.flags & ts.TypeFlags.BooleanLike) !== 0 ? BOOL : FLOAT);
                this.declare(d.name.text, fallback, d.name);
            }
            throw err;
        }
        // A const list, map, set, Geometry.Mesh, Navigation.NavMesh or Audience changed in place is mut in Purr too
        const mutable = (!isConst || type.k === "shared" || type.k === "list" || type.k === "map" || type.k === "set" || type.k === "geoMesh" || type.k === "navMesh" || type.k === "audience") && this.assigned(d.name);
        const purr = this.declare(d.name.text, type, d.name, !mutable && type.k === "float" && !!value.rounded);
        if (type.k === "devices" && mutable) throw this.refuse("PTS0002", d.name, "a part of the devices is read, not changed");
        // A part of the devices is named by Purr's own type (Keyboard, Mouse): var says it
        this.out.line(indent, `${mutable ? "mut " : ""}${type.k === "devices" ? "var" : purrType(type)} ${purr} = ${code};`, d);
    }

    /** Whether a variable is ever changed after it's declared: assigned, or a list/map/set of it changed in place. */
    private assigned(name: ts.Identifier): boolean {
        const symbol = this.checker.getSymbolAtLocation(name);
        let found = false;
        // What a write changes: items[i], items.length, and struct list fields like nav.vertices change their root
        const root = (e: ts.Expression): ts.Expression => {
            e = skipOuter(e);
            while (ts.isElementAccessExpression(e) || ts.isPropertyAccessExpression(e)) {
                e = skipOuter(e.expression);
            }
            return e;
        };
        const visit = (node: ts.Node): void => {
            if (found) return;
            const target = ts.isBinaryExpression(node) && isAssignment(node.operatorToken.kind) ? root(node.left)
                : (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node))
                    && (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)
                    ? root(node.operand)
                : ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
                    && (LIST_CHANGES.has(node.expression.name.text) || MAP_CHANGES.has(node.expression.name.text)
                        || SET_CHANGES.has(node.expression.name.text) || GEO_MESH_CHANGES.has(node.expression.name.text)
                        || VALUE_CHANGES.has(node.expression.name.text))
                    ? root(node.expression.expression) : null;
            if (target && ts.isIdentifier(target) && this.checker.getSymbolAtLocation(target) === symbol) found = true;
            node.forEachChild(visit);
        };
        visit(this.method.node.body!);
        return found;
    }

    private forLoop(node: ts.ForStatement, indent: number): void {
        this.scoped(() => {
            let init = "";
            if (node.initializer) {
                if (!ts.isVariableDeclarationList(node.initializer) || node.initializer.declarations.length !== 1) {
                    throw this.refuse("PTS0002", node.initializer, "a for's start declares one variable (let i = 0)");
                }
                const d = node.initializer.declarations[0]!;
                if (!ts.isIdentifier(d.name) || !d.initializer) {
                    throw this.refuse("PTS0002", d, "a for's variable is named and starts with a value");
                }
                let type: PType | null = d.type ? this.classes.typeOfNode(d.type, d.name) : null;
                if (d.type && !type) throw new Refused();
                const value = this.expression(d.initializer, type ?? undefined);
                if (!type) type = value.whole !== undefined && value.type.k === "int" ? FLOAT : value.type;
                const purr = this.declare(d.name.text, type, d.name);
                // Its step changes it; its body may too, and then it's mut
                const changedInBody = this.changes(node.statement, d.name);
                init = `${changedInBody ? "mut " : ""}${purrType(type)} ${purr} = ${this.coerce(value, type, d.initializer)}`;
            }
            const condition = node.condition ? this.condition(node.condition) : "";
            const step = node.incrementor ? this.step(node.incrementor) : "";
            this.out.line(indent, `for (${init}; ${condition}; ${step})`, node);
            this.branch(node.statement, indent);
        });
    }

    private changes(body: ts.Node, name: ts.Identifier): boolean {
        const symbol = this.checker.getSymbolAtLocation(name);
        let found = false;
        const visit = (node: ts.Node): void => {
            const target = ts.isBinaryExpression(node) && isAssignment(node.operatorToken.kind) ? node.left
                : (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) ? node.operand : null;
            if (target && ts.isIdentifier(target) && this.checker.getSymbolAtLocation(target) === symbol) found = true;
            if (!found) node.forEachChild(visit);
        };
        visit(body);
        return found;
    }

    private step(node: ts.Expression): string {
        if ((ts.isPostfixUnaryExpression(node) || ts.isPrefixUnaryExpression(node))
            && (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) {
            const target = this.target(node.operand);
            if (target.kind !== "plain") throw this.refuse("PTS0002", node, "a for's step changes its own variable");
            return `${target.code}${node.operator === ts.SyntaxKind.PlusPlusToken ? "++" : "--"}`;
        }
        if (ts.isBinaryExpression(node) && isAssignment(node.operatorToken.kind)) {
            const target = this.target(node.left);
            if (target.kind !== "plain") throw this.refuse("PTS0002", node, "a for's step changes its own variable");
            return `${target.code} ${node.operatorToken.getText()} ${this.coerce(this.expression(node.right, target.type),
                target.type, node.right)}`;
        }
        throw this.refuse("PTS0002", node, "a for's step changes its variable (i++, i += 2)");
    }

    /** for (const runner of Runner.findAll()): a query of the class's entities, in the match's order. */
    private forOf(node: ts.ForOfStatement, indent: number): void {
        const iterated = node.expression;
        const definedEnt = this.findAllEntityOf(iterated);
        if (definedEnt) {
            if (this.inHelper || this.isInput) {
                throw this.refuse("PTS0002", iterated, `a loop over ${definedEnt.name}.findAll() is written in a @simulate, @on ` +
                    "or @command method itself; in a helper method it isn't built yet");
            }
            if (!ts.isVariableDeclarationList(node.initializer) || node.initializer.declarations.length !== 1
                || !ts.isIdentifier(node.initializer.declarations[0]!.name)) {
                throw this.refuse("PTS0002", node.initializer, `for ... of names one variable (const item)`);
            }
            const name = node.initializer.declarations[0]!.name as ts.Identifier;
            if (!this.needs.entityQueries.has(definedEnt)) this.needs.entityQueries.set(definedEnt, false);
            const row = `purrRow${++this.temps}`;
            this.out.line(indent, `foreach (var ${row} in purrAll${definedEnt.name})`, node);
            this.out.line(indent, "{", null);
            this.inQueryLoop++;
            try {
                this.scoped(() => {
                    this.scopes[this.scopes.length - 1]!.set(name.text, {
                        purr: `${row}.entity`, type: { k: "defined", of: definedEnt },
                    });
                    if (ts.isBlock(node.statement)) {
                        for (const s of node.statement.statements) this.statement(s, indent + 1);
                    } else this.statement(node.statement, indent + 1);
                });
            } finally {
                this.inQueryLoop--;
            }
            this.out.line(indent, "}", null);
            return;
        }
        const cls = this.findAllOf(iterated);
        if (!cls) {
            const container = this.iteratedContainer(iterated);
            if (container) {
                this.forOfContainer(node, container, indent);
                return;
            }
        }
        if (!cls && this.isList(iterated)) {
            // A list's elements, each a copy, in order
            if (!ts.isVariableDeclarationList(node.initializer) || node.initializer.declarations.length !== 1
                || !ts.isIdentifier(node.initializer.declarations[0]!.name)) {
                throw this.refuse("PTS0002", node.initializer, "for ... of names one variable (const score)");
            }
            const name = node.initializer.declarations[0]!.name as ts.Identifier;
            if (this.assigned(name)) throw this.refuse("PTS0002", name, `${name.text} is each element in turn: keep a changed one in a let of its own`);
            const list = this.expression(iterated);
            if (list.type.k !== "list") throw this.refuse("PTS0002", iterated, "for ... of goes through a list, map, set, or Runner.findAll()");
            const of = list.type.of;
            this.scoped(() => {
                const purr = this.declare(name.text, of, name, false, true);
                this.out.line(indent, `foreach (var ${purr} in ${list.code})`, node);
                this.out.line(indent, "{", null);
                if (ts.isBlock(node.statement)) {
                    for (const s of node.statement.statements) this.statement(s, indent + 1);
                } else this.statement(node.statement, indent + 1);
                this.out.line(indent, "}", null);
            });
            return;
        }
        if (!cls) {
            throw this.refuse("PTS0002", iterated, "for ... of goes through a list, map, set, or a simulated class's entities " +
                "(for (const runner of Runner.findAll()))");
        }
        if (this.form === "base") {
            throw this.refuse("PTS0002", iterated, `super.${this.method.name}() runs ${this.owner.name}'s ` +
                `${this.method.name} as a function, where a loop over ${cls.name}.findAll() isn't built yet: keep the ` +
                "loop in a method the override doesn't replace, or write it in the override itself");
        }
        if (this.inHelper || this.isInput) {
            throw this.refuse("PTS0002", iterated, `a loop over ${cls.name}.findAll() is written in a @simulate, @on ` +
                "or @command method itself; in a helper method it isn't built yet");
        }
        if (!ts.isVariableDeclarationList(node.initializer) || node.initializer.declarations.length !== 1
            || !ts.isIdentifier(node.initializer.declarations[0]!.name)) {
            throw this.refuse("PTS0002", node.initializer, "for ... of names one variable (const runner)");
        }
        const name = node.initializer.declarations[0]!.name as ts.Identifier;
        if (!this.needs.queries.has(cls)) this.needs.queries.set(cls, false);
        const row = `purrRow${++this.temps}`;
        this.out.line(indent, `foreach (var ${row} in purrAll${cls.name})`, node);
        this.out.line(indent, "{", null);
        this.inQueryLoop++;
        try {
            this.scoped(() => {
                this.scopes[this.scopes.length - 1]!.set(name.text, {
                    purr: `${row}.entity`, type: { k: "entity", of: cls }, row: { name: row, cls },
                });
                if (ts.isBlock(node.statement)) {
                    for (const s of node.statement.statements) this.statement(s, indent + 1);
                } else this.statement(node.statement, indent + 1);
            });
        } finally {
            this.inQueryLoop--;
        }
        this.out.line(indent, "}", null);
    }

    /** Recognizes `map`, `map.entries()`, `map.keys()`, `map.values()`, `set`, `set.keys()`, `set.values()`. */
    private iteratedContainer(node: ts.Expression):
        | { kind: "map"; mode: "entries" | "keys" | "values"; target: ts.Expression }
        | { kind: "set"; target: ts.Expression }
        | null {
        const clean = skipOuter(node);
        if (ts.isCallExpression(clean) && clean.arguments.length === 0 && ts.isPropertyAccessExpression(clean.expression)) {
            const method = clean.expression.name.text;
            const recv = clean.expression.expression;
            if ((method === "entries" || method === "keys" || method === "values") && this.isMap(recv)) {
                return { kind: "map", mode: method, target: recv };
            }
            if ((method === "keys" || method === "values") && this.isSet(recv)) {
                return { kind: "set", target: recv };
            }
        }
        if (this.isMap(clean)) return { kind: "map", mode: "entries", target: clean };
        if (this.isSet(clean)) return { kind: "set", target: clean };
        return null;
    }

    /** Lowers `for ... of` over a Map or Set in insertion order. */
    private forOfContainer(
        node: ts.ForOfStatement,
        container: { kind: "map"; mode: "entries" | "keys" | "values"; target: ts.Expression } | { kind: "set"; target: ts.Expression },
        indent: number,
    ): void {
        const value = this.expression(container.target);
        const keyCode = (raw: string, keyType: PType) =>
            keyType.k === "entity" && keyType.of ? `Entity<${keyType.of.name}>(${raw})`
                : keyType.k === "defined" ? `Entity<${keyType.of.name}>(${raw})` : raw;
        if (container.kind === "set") {
            if (value.type.k !== "set") throw this.refuse("PTS0002", container.target, `${spoken(value.type)} isn't a Set`);
            if (!ts.isVariableDeclarationList(node.initializer) || node.initializer.declarations.length !== 1
                || !ts.isIdentifier(node.initializer.declarations[0]!.name)) {
                throw this.refuse("PTS0002", node.initializer, "for ... of a Set names one variable (const id)");
            }
            const name = node.initializer.declarations[0]!.name as ts.Identifier;
            if (this.assigned(name)) throw this.refuse("PTS0002", name, `${name.text} is each element in turn: keep a changed one in a let of its own`);
            const keyType = value.type.of;
            const needsCast = (keyType.k === "entity" && !!keyType.of) || keyType.k === "defined";
            this.scoped(() => {
                const raw = needsCast ? `purrKey${++this.temps}` : this.declare(name.text, keyType, name, false, true);
                if (needsCast) {
                    this.checkName(name.text, name);
                    this.scopes[this.scopes.length - 1]!.set(name.text, { purr: keyCode(raw, keyType), type: keyType, given: true });
                }
                this.out.line(indent, `foreach (var ${raw} in ${value.code})`, node);
                this.out.line(indent, "{", null);
                if (ts.isBlock(node.statement)) {
                    for (const s of node.statement.statements) this.statement(s, indent + 1);
                } else this.statement(node.statement, indent + 1);
                this.out.line(indent, "}", null);
            });
            return;
        }
        if (value.type.k !== "map") throw this.refuse("PTS0002", container.target, `${spoken(value.type)} isn't a Map`);
        const { key: keyType, value: valType } = value.type;
        if (!ts.isVariableDeclarationList(node.initializer) || node.initializer.declarations.length !== 1) {
            throw this.refuse("PTS0002", node.initializer, "for ... of a Map names the entry (const [key, value])");
        }
        const declName = node.initializer.declarations[0]!.name;
        const entry = `purrEntry${++this.temps}`;
        if (container.mode === "entries") {
            if (!ts.isArrayBindingPattern(declName) || declName.elements.length < 1 || declName.elements.length > 2) {
                throw this.refuse("PTS0002", declName, "for ... of a Map destructures the key and value: for (const [k, v] of map)");
            }
            const kEl = declName.elements[0];
            const vEl = declName.elements[1];
            const kId = kEl && ts.isBindingElement(kEl) && ts.isIdentifier(kEl.name) ? kEl.name : null;
            const vId = vEl && ts.isBindingElement(vEl) && ts.isIdentifier(vEl.name) ? vEl.name : null;
            if ((kEl && !ts.isOmittedExpression(kEl) && !kId) || (vEl && !ts.isOmittedExpression(vEl) && !vId)) {
                throw this.refuse("PTS0002", declName, "for ... of a Map names plain variables: for (const [k, v] of map)");
            }
            if (kId && this.assigned(kId)) throw this.refuse("PTS0002", kId, `${kId.text} is each key in turn: keep a changed one in a let of its own`);
            if (vId && this.assigned(vId)) throw this.refuse("PTS0002", vId, `${vId.text} is each value in turn: keep a changed one in a let of its own`);
            this.out.line(indent, `foreach (var ${entry} in ${value.code})`, node);
            this.out.line(indent, "{", null);
            this.scoped(() => {
                if (kId) {
                    this.checkName(kId.text, kId);
                    this.scopes[this.scopes.length - 1]!.set(kId.text, { purr: keyCode(`${entry}.key`, keyType), type: keyType, given: true });
                }
                if (vId) {
                    this.checkName(vId.text, vId);
                    this.scopes[this.scopes.length - 1]!.set(vId.text, { purr: `${entry}.value`, type: valType, given: true });
                }
                if (ts.isBlock(node.statement)) {
                    for (const s of node.statement.statements) this.statement(s, indent + 1);
                } else this.statement(node.statement, indent + 1);
            });
            this.out.line(indent, "}", null);
            return;
        }
        if (!ts.isIdentifier(declName)) {
            throw this.refuse("PTS0002", declName, `for ... of ${container.mode}() names one variable`);
        }
        if (this.assigned(declName)) throw this.refuse("PTS0002", declName, `${declName.text} is each item in turn: keep a changed one in a let of its own`);
        this.out.line(indent, `foreach (var ${entry} in ${value.code})`, node);
        this.out.line(indent, "{", null);
        this.scoped(() => {
            this.checkName(declName.text, declName);
            const itemType = container.mode === "keys" ? keyType : valType;
            const itemCode = container.mode === "keys" ? keyCode(`${entry}.key`, keyType) : `${entry}.value`;
            this.scopes[this.scopes.length - 1]!.set(declName.text, { purr: itemCode, type: itemType, given: true });
            if (ts.isBlock(node.statement)) {
                for (const s of node.statement.statements) this.statement(s, indent + 1);
            } else this.statement(node.statement, indent + 1);
        });
        this.out.line(indent, "}", null);
    }

    private findAllOf(node: ts.Expression): SimClass | undefined {
        if (!ts.isCallExpression(node) || node.arguments.length || !ts.isPropertyAccessExpression(node.expression)
            || node.expression.name.text !== "findAll") return undefined;
        return this.classAt(node.expression.expression);
    }

    private findAllEntityOf(node: ts.Expression): SimEntity | undefined {
        if (!ts.isCallExpression(node) || node.arguments.length || !ts.isPropertyAccessExpression(node.expression)
            || node.expression.name.text !== "findAll") return undefined;
        return this.entityAt(node.expression.expression);
    }

    // ---------------------------------------------------------------------------------------------------- views

    /**
     * `View(() => ...)`: an event the match sends at this line, carrying what the lambda reads of the match, which the
     * page's copy of the lambda hears (notes/three/typescript.md).
     */
    private view(node: ts.CallExpression, statement: ts.Node, indent: number): void {
        const index = this.shownIndex.get(node);
        if (this.isInput || index === undefined) {
            throw this.refuse("PTS0002", node, "View(() => ...) is written in a simulated method of a simulated class");
        }
        const args = this.args(node, [1, 2]);
        let options: ts.Expression | undefined;
        let arrow: ts.Expression | undefined;
        if (args.length === 1) {
            arrow = args[0];
        } else {
            if (ts.isArrowFunction(args[0]!)) {
                throw this.refuse("PTS0002", node, "View puts its options before the function: View({ verified: true }, () => ...)");
            }
            options = args[0];
            arrow = args[1];
        }
        if (!arrow || !ts.isArrowFunction(arrow) || arrow.parameters.length) {
            throw this.refuse("PTS0002", arrow ?? node, "View takes a function of no parameters, written there: " +
                "View(() => sound.play()) or View({ verified: true }, () => sound.play())");
        }
        let verified = false;
        if (options) {
            const property = ts.isObjectLiteralExpression(options) && options.properties.length === 1
                ? options.properties[0]! : null;
            const value = property && ts.isPropertyAssignment(property) && ts.isIdentifier(property.name)
                && property.name.text === "verified" ? property.initializer : null;
            if (!value || (value.kind !== ts.SyntaxKind.TrueKeyword && value.kind !== ts.SyntaxKind.FalseKeyword)) {
                throw this.refuse("PTS0002", options, "a View's options are written there, as { verified: true } (run " +
                    "once the server confirmed the tick) or { verified: false }");
            }
            verified = value.kind === ts.SyntaxKind.TrueKeyword;
        }
        const cls = this.method.owner;
        const methodNode = this.method.node;
        const fields = new Map<string, { name: string; type: PType }>();
        const reads: { start: number; end: number; text: string }[] = [];
        const values: string[] = [];
        const outside = (declaration: ts.Node | undefined) => !!declaration
            && declaration.pos >= methodNode.pos && declaration.end <= methodNode.end
            && !(declaration.pos >= arrow.pos && declaration.end <= arrow.end);
        const outerLocal = (id: ts.Identifier) => {
            // { left }: the name is the property's, and its value the variable's
            const symbol = ts.isShorthandPropertyAssignment(id.parent) && id.parent.name === id
                ? this.checker.getShorthandAssignmentValueSymbol(id.parent) : this.checker.getSymbolAtLocation(id);
            return outside(symbol?.valueDeclaration ?? symbol?.declarations?.[0]) ? this.find(id.text) : undefined;
        };
        const capture = (expression: ts.Expression, prefix = "") => {
            const value = this.expression(expression);
            const type = value.whole !== undefined && value.type.k === "int" ? FLOAT : value.type;
            if (!["float", "int", "bool", "vec2", "vec3", "quat", "player", "enum", "entity", "text", "list", "map", "set"].includes(type.k)) {
                throw this.refuse("PTS0001", expression, `${expression.getText()} is ${spoken(type)}, which a View ` +
                    "doesn't carry: read what it needs of it (hit.damage), or keep it in a local first");
            }
            let field = fields.get(value.code);
            if (!field) {
                field = { name: `a${fields.size}`, type };
                fields.set(value.code, field);
                values.push(`${field.name} = ${this.coerce(value, type, expression)}`);
            }
            reads.push({ start: expression.getStart(), end: expression.end, text: `${prefix}__purrV.${field.name}` });
        };
        const isMatchField = (name: string) => !this.method.isStatic
            && (!!this.tree.field(name, cls) || ["position", "rotation", "owner", "parent", "localPosition", "localRotation", "localScale"].includes(name));
        const visit = (n: ts.Node): void => {
            // A write: of the match's, or of what's copied
            const target = ts.isBinaryExpression(n) && isAssignment(n.operatorToken.kind) ? n.left
                : (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n))
                    && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)
                    ? n.operand : null;
            if (target) {
                const t = skipOuter(target);
                if ((ts.isPropertyAccessExpression(t) && t.expression.kind === ts.SyntaxKind.ThisKeyword
                     && isMatchField(t.name.text)) || (ts.isIdentifier(t) && outerLocal(t))) {
                    throw this.refuse("PTS0009", n, `a View shows: ${t.getText()} is the match's (or copied from it ` +
                        "at this line), and simulated code changes it outside the View. A value of this machine's own " +
                        "is a @local field");
                }
            }
            if (ts.isPropertyAccessExpression(n)) {
                const root = n.expression;
                const name = n.name.text;
                if (root.kind === ts.SyntaxKind.ThisKeyword) {
                    if (isMatchField(name) || (this.method.isStatic && this.tree.staticField(name, cls))) {
                        capture(n);
                        return;
                    }
                    const called = this.tree.method(name, cls) ?? this.tree.method(name, cls, true);
                    if ((called && !["view", "local", "command"].includes(called.kind)) || name === "send"
                        || name === "setParent" || name === "destroy" || name === "giveOwnership" || name === "removeOwnership" || name === "snap") {
                        throw this.refuse("PTS0007", n, `${name} is the match's code, which the page doesn't have: ` +
                            "call it outside the View, and hand the View what it needs");
                    }
                    return; // The page's: a @local field, a @view
                }
                if (ts.isIdentifier(root)) {
                    const local = outerLocal(root);
                    const own = ownName(this.checker, this.checker.getSymbolAtLocation(root));
                    if ((local && local.type.k === "event") || own === "Match"
                        || (!local && this.staticAt(root, name))) {
                        capture(n);
                        return;
                    }
                }
                visit(root);
                return;
            }
            if (ts.isShorthandPropertyAssignment(n) && outerLocal(n.name)) {
                capture(n.name, `${n.name.text}: `);
                return;
            }
            if (ts.isIdentifier(n)) {
                const local = outerLocal(n);
                if (local) {
                    if (local.type.k === "event") {
                        throw this.refuse("PTS0001", n, `a View carries values: read the event's fields (${n.text}.` +
                            "damage) where it needs them");
                    }
                    capture(n);
                }
                return;
            }
            n.forEachChild(visit);
        };
        visit(arrow.body);
        const event = `PurrShown_${cls.name}_${index}`;
        const self = this.method.isStatic ? "default" : this.self();
        this.out.line(indent, `Send(${event} { ${[`self = ${self}`, `line = ${index}`, ...values].join(", ")} });`, statement);
        this.shown.push({ event, method: `__purrShown${index}`, owner: cls, in: this.method, arrow, verified,
                          fields: [...fields.values()], reads });
    }

    // ---------------------------------------------------------------------------------------- expression statements

    private expressionStatement(e: ts.Expression, node: ts.Node, indent: number): void {
        while (ts.isParenthesizedExpression(e)) e = e.expression;
        if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.EqualsToken
            && ts.isPropertyAccessExpression(e.left) && e.left.name.text === "length" && this.isList(e.left.expression)) {
            if (!ts.isNumericLiteral(e.right) || e.right.text !== "0") {
                throw this.refuse("PTS0002", e.right, "a list's length is set to 0 alone, which empties it: add with " +
                    "push, take out with pop and splice");
            }
            this.listChange(null, e.left.expression, "clear", node, indent);
            return;
        }
        if (ts.isBinaryExpression(e) && isAssignment(e.operatorToken.kind)) {
            this.assignment(e.left, e.operatorToken.getText(), e.right, node, indent);
            return;
        }
        if ((ts.isPostfixUnaryExpression(e) || ts.isPrefixUnaryExpression(e))
            && (e.operator === ts.SyntaxKind.PlusPlusToken || e.operator === ts.SyntaxKind.MinusMinusToken)) {
            const one = ts.factory.createNumericLiteral(1);
            this.assignment(e.operand, e.operator === ts.SyntaxKind.PlusPlusToken ? "+=" : "-=", one, node, indent);
            return;
        }
        if (ts.isAwaitExpression(e)) {
            this.awaitStatement(e, node, indent);
            return;
        }
        if (ts.isCallExpression(e) && ts.isIdentifier(e.expression)
            && ownName(this.checker, this.checker.getSymbolAtLocation(e.expression)) === "View") {
            this.view(e, node, indent);
            return;
        }
        if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression)
            && LIST_CHANGES.has(e.expression.name.text) && this.isList(e.expression.expression)) {
            this.listChange(e, e.expression.expression, e.expression.name.text, node, indent);
            return;
        }
        if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression)
            && MAP_CHANGES.has(e.expression.name.text) && this.isMap(e.expression.expression)) {
            this.mapChange(e, e.expression.expression, e.expression.name.text, node, indent);
            return;
        }
        if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression)
            && SET_CHANGES.has(e.expression.name.text) && this.isSet(e.expression.expression)) {
            this.setChange(e, e.expression.expression, e.expression.name.text, node, indent);
            return;
        }
        if (ts.isCallExpression(e)) {
            this.statementCall = e;
            this.edits = [];
            let value: Value;
            try {
                value = this.call(e);
            } finally {
                this.statementCall = null;
            }
            if (!this.edits.length) {
                this.out.line(indent, `${value.code};`, node);
                return;
            }
            // Another entity's method that changes it: run where it's edited
            this.out.line(indent, this.edits.join(", "), node);
            this.out.line(indent, "{", null);
            this.out.line(indent + 1, `${value.code};`, node);
            this.out.line(indent, "}", null);
            this.edits = [];
            return;
        }
        throw this.refuse("PTS0002", e, "this does nothing as a statement: simulated code changes the match with " +
            "assignments and calls");
    }

    /** `await Match.wait(s)`, `await Match.nextTick()`, or `await this.asyncHelper(...)` as a statement. */
    private awaitStatement(e: ts.AwaitExpression, node: ts.Node, indent: number): void {
        if (!this.method.isAsync) {
            throw this.refuse("PTS0002", e, "await goes in an async method (async reload() { await Match.wait(1.5); })");
        }
        if (this.inQueryLoop > 0) {
            throw this.refuse("PTS0002", e, "await isn't allowed inside a for ... of findAll() loop: keep the entities " +
                "in a list first, then wait in a loop over the list");
        }
        const awaited = skipOuter(e.expression);
        if (ts.isCallExpression(awaited) && ts.isPropertyAccessExpression(awaited.expression)) {
            const obj = awaited.expression.expression;
            const name = awaited.expression.name.text;
            const own = ts.isIdentifier(obj) ? ownName(this.checker, this.checker.getSymbolAtLocation(obj)) : undefined;
            if (own === "Match" && name === "wait") {
                const [secExpr] = this.args(awaited, 1);
                const sec = this.typed(secExpr!, FLOAT);
                if (!this.classes.timeScaled) {
                    this.out.line(indent, `await Wait.Seconds(${sec});`, node);
                    return;
                }
                this.needs.matchTime = Math.max(this.needs.matchTime, 1) as Access;
                this.needs.time = true;
                const until = `purrUntil${++this.temps}`;
                this.out.line(indent, `double ${until} = purrMatchTime.ticks + purrMatchTimeWait(${sec}, purrTime.dt);`, node);
                this.out.line(indent, `while (purrMatchTime.ticks < ${until})`, node);
                this.out.line(indent, "{", null);
                this.out.line(indent + 1, "await Wait.Ticks(1);", node);
                this.out.line(indent, "}", null);
                return;
            }
            if (own === "Match" && name === "nextTick") {
                this.args(awaited, 0);
                this.out.line(indent, "await Wait.Ticks(1);", node);
                return;
            }
            const asyncCall = this.tryAwaitHelper(awaited);
            if (asyncCall) {
                this.out.line(indent, `await ${asyncCall.code};`, node);
                return;
            }
        }
        throw this.refuse("PTS0002", e, "simulated code awaits Match.wait(seconds), Match.nextTick(), or an async " +
            "method of a simulated class");
    }

    /** Recognizes `this.asyncHelper(...)`, `super.asyncHelper(...)`, or `Class.asyncStatic(...)` under `await`. */
    private tryAwaitHelper(node: ts.CallExpression): Value | null {
        if (!ts.isPropertyAccessExpression(node.expression)) return null;
        const name = node.expression.name.text;
        const object = node.expression.expression;
        const cls = this.classAt(object);
        if (cls) {
            const method = this.tree.method(name, cls, true);
            if (method?.isAsync) return this.helperCall(this.tree.variant(method, method.owner, "function"), node, "static", true);
        }
        if (object.kind === ts.SyntaxKind.SuperKeyword && !this.isInput) {
            const above = this.owner.base;
            const target = above ? this.tree.method(name, above, this.method.isStatic) : undefined;
            if (target?.isAsync) return this.superCall(name, node, true);
        }
        if (object.kind === ts.SyntaxKind.ThisKeyword && !this.method.isStatic && !this.isInput) {
            const method = this.tree.method(name, this.runsFor);
            if (method?.isAsync) return this.helperCall(this.tree.variant(method, this.runsFor, "function"), node, "this", true);
        }
        return null;
    }

    private assignment(left: ts.Expression, operator: string, right: ts.Expression, node: ts.Node, indent: number): void {
        if (!["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>="].includes(operator)) {
            throw this.refuse("PTS0002", node, `${operator} isn't built in simulated code`);
        }
        // Match.timeScale = ... (and compound assignments on it)
        const cleanLeft = skipOuter(left);
        if (ts.isPropertyAccessExpression(cleanLeft) && ts.isIdentifier(cleanLeft.expression)
            && ownName(this.checker, this.checker.getSymbolAtLocation(cleanLeft.expression)) === "Match") {
            if (cleanLeft.name.text !== "timeScale") {
                throw this.refuse("PTS0002", cleanLeft.name, `Match.${cleanLeft.name.text} is read-only: only Match.timeScale can be set`);
            }
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample sets its own fields alone");
            if (!["=", "+=", "-=", "*=", "/="].includes(operator)) {
                throw this.refuse("PTS0002", node, `${operator} isn't built on Match.timeScale`);
            }
            if (operator === "=") {
                const c = this.constNumber(right);
                if (c !== null && c < 0) {
                    throw this.refuse("PTS0002", right, "Match.timeScale can't be less than 0 (0 pauses, 1 is full speed)");
                }
                if (c !== null && c > 1) {
                    throw this.refuse("PTS0002", right, "Match.timeScale is 1 at most in the match for now (0 pauses, 1 is full speed)");
                }
            }
            const value = this.expression(right, FLOAT);
            const rhs = this.coerce(value, FLOAT, right);
            this.needs.matchTime = 2;
            const wanted = operator === "=" ? rhs : `purrMatchTime.timeScale ${operator[0]} (${rhs})`;
            this.out.line(indent, `purrMatchTime.timeScale = purrMatchTimeSet(purrMatchTime.timeScale, ${wanted});`, node);
            return;
        }
        const target = this.target(left);
        const value = this.expression(right, target.type);
        if (operator === "=") this.notShared(right, value);
        if (operator === "+=" && target.type.k === "text") {
            // Text joined on: what it shows
            const joined = this.asText(right);
            if (target.kind === "plain") {
                this.out.line(indent, `${target.code} += ${joined};`, node);
                return;
            }
            const n = ++this.temps;
            this.out.line(indent, `purrWorld.Edit<${target.component}>(${target.entity}, purrEdit${n})`, node);
            this.out.line(indent, "{", null);
            this.out.line(indent + 1, `purrEdit${n}.${target.field} += ${joined};`, node);
            this.out.line(indent, "}", null);
            return;
        }
        if (operator !== "=" && !isNumber(target.type)) {
            throw this.refuse("PTS0002", node, `${operator} works on numbers; ${spoken(target.type)} is set whole ` +
                "(this.position = this.position.add(step))");
        }
        if (operator === "/=" && target.type.k === "int") {
            throw this.refuse("PTS0005", node, `${left.getText()} is an i32, and /= gives a fraction: write ` +
                `${left.getText()} = Math.trunc(${left.getText()} / ${right.getText()})`);
        }
        const code = operator === "=" ? this.coerce(value, target.type, right) : this.operand(value, target.type, right);
        let finalCode = target.asLong && !/^-?\d+$/.test(code) ? `long(${code})` : code;
        if (this.classes.parenting && ts.isPropertyAccessExpression(cleanLeft) && cleanLeft.name.text === "rotation"
            && (target.kind === "plain" ? target.code === "purrTransform.localRotation" : target.component === "Transform")) {
            if (target.kind === "edit" && !/^[\w.]+$/.test(target.entity)) {
                const once = `purrRotated${++this.temps}`;
                this.out.line(indent, `var ${once} = ${target.entity};`, node);
                target.entity = once;
            }
            const entity = target.kind === "plain" ? this.self() : target.entity;
            finalCode = `(Math.Inverse(${this.rotationChain(entity)}) * ${finalCode})`;
        }
        if (target.kind === "plain") {
            this.out.line(indent, `${target.code} ${operator} ${finalCode};`, node);
            return;
        }
        // Another entity's: its component is changed through the World, the value worked out before
        const n = ++this.temps;
        let given = finalCode;
        if (!/^[\w.]+$/.test(finalCode)) {
            given = `purrValue${n}`;
            const declType = target.asLong ? "long" : purrType(target.type);
            this.out.line(indent, `${declType} ${given} = ${finalCode};`, node);
        }
        this.out.line(indent, `purrWorld.Edit<${target.component}>(${target.entity}, purrEdit${n})`, node);
        this.out.line(indent, "{", null);
        this.out.line(indent + 1, `purrEdit${n}.${target.field} ${operator} ${given};`, node);
        this.out.line(indent, "}", null);
    }

    /** What an assignment changes: a local, a field of this entity or of the statics, or another entity's. */
    private target(node: ts.Expression):
        | { kind: "plain"; code: string; type: PType; asLong?: boolean }
        | { kind: "edit"; component: string; entity: string; field: string; type: PType; asLong?: boolean } {
        while (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) node = node.expression;
        if (ts.isElementAccessExpression(node)) {
            // A list's element: written where it is, nothing past the end
            const list = this.target(node.expression);
            if (list.type.k !== "list") {
                throw this.refuse("PTS0002", node, list.type.k === "text" ? "a string's characters are read, not set: " +
                    "make the new text of its pieces (text.slice(0, i) + c + text.slice(i + 1))"
                    : `${spoken(list.type)} has no elements to set`);
            }
            const base = skipOuter(node.expression);
            if (list.kind === "plain" && ts.isIdentifier(base) && this.find(base.text)?.given) {
                throw this.refuse("PTS0002", node, `${base.text} was handed in, and TypeScript would change the caller's ` +
                    `list where the match changes a copy: change the field itself, or copy it first (const mine = [...${base.text}])`);
            }
            const index = `[${this.index(node.argumentExpression)}]`;
            return list.kind === "plain" ? { kind: "plain", code: list.code + index, type: list.type.of }
                : { ...list, field: list.field + index, type: list.type.of };
        }
        if (ts.isIdentifier(node)) {
            const local = this.find(node.text);
            if (!local) {
                throw this.refuse("PTS0003", node, `${node.text} is the page's, outside the match, and simulated code ` +
                    "changes the match alone: keep it in a field (a static one for one value of the match), or put it in " +
                    "View(() => ...), an @on(T) @local method, or a @view method");
            }
            if (local.row) throw this.refuse("PTS0002", node, "a loop's variable is the entity it's at");
            if (local.componentParam) {
                throw this.refuse("PTS0002", node, `${node.text} is an entity's component parameter: set its fields (${node.text}.velocity = ...)`);
            }
            return { kind: "plain", code: local.purr, type: local.type };
        }
        if (!ts.isPropertyAccessExpression(node)) {
            throw this.refuse("PTS0002", node, "simulated code sets a variable or a field (this.speed = 2)");
        }
        const name = node.name.text;
        const object = skipOuter(node.expression);
        if (this.classes.shared.fields.size) {
            const symbol = this.checker.getTypeAtLocation(object).getSymbol();
            const field = this.classes.shared.fields.get(this.classes.shared.name(this.checker, symbol) + "." + name);
            if (field) {
                const base = this.target(object);
                return base.kind === "plain" ? { kind: "plain", code: base.code + "." + name, type: field }
                    : { ...base, field: base.field + "." + name, type: field };
            }
        }
        // Physics3D.gravity = ... / Physics2D.gravity = ...
        const ownObj = ts.isIdentifier(object) ? ownName(this.checker, this.checker.getSymbolAtLocation(object)) : undefined;
        if (ownObj === "Chunks" && (name === "size" || name === "linger")) {
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample sets its own fields alone");
            this.classes.usesChunks = true;
            this.needs.chunksStreaming = 2;
            return { kind: "plain", code: `purrChunksStreaming.${name}`, type: name === "size" ? FLOAT : INT };
        }
        if (ownObj === "Physics3D" || ownObj === "Physics2D") {
            const dim: PhysicsDim = ownObj === "Physics3D" ? 3 : 2;
            const settingType = PHYSICS_WORLD_SETTINGS[dim][name];
            if (!settingType) {
                throw this.refuse("PTS0002", node.name, `${ownObj} has no writable world setting ${name} ` +
                    `(available: ${Object.keys(PHYSICS_WORLD_SETTINGS[dim]).join(", ")})`);
            }
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample sets its own fields alone");
            this.needs.physics = 2;
            return { kind: "plain", code: `purrPhysics.${name}`, type: settingType };
        }
        const statics = this.staticsAt(object);
        if (statics) {
            const found = this.tree.staticField(name, statics);
            if (!found) throw this.refuse("PTS0002", node.name, `${statics.name} has no static field ${name} of the match's`);
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample sets its own fields alone");
            // A static is its declaring class's: Harvester.count, where Unit declares it, is Unit's
            this.needs.static(found.owner, 2);
            return { kind: "plain", code: `purr${found.owner.name}Statics.${found.field.purr}`, type: found.field.type };
        }
        if (localPose(name) && this.ownReceiver(object)) {
            this.requireTransform({ k: "entity", of: this.owner }, object);
            this.needs.transform = 2;
            return { kind: "plain", code: `purrTransform.${name}`, type: name === "localRotation" ? QUAT : VEC3 };
        }
        // Component parameter write: body.impulse = ..., crate.hp -= 10
        if (ts.isIdentifier(object)) {
            const local = this.find(object.text);
            if (local?.componentParam) {
                if (local.componentParam.kind === "animator") {
                    if (name === "speed" || name === "applyRootMotion") {
                        this.classes.usesAnimator = true;
                        this.needs.param(local.componentParam.tsName, 2);
                        return { kind: "plain", code: `${local.purr}.${name}`, type: name === "speed" ? FLOAT : BOOL };
                    }
                    throw this.refuse("PTS0002", node.name, `PurrAnimator.${name} is not writable in simulated code (speed and applyRootMotion are)`);
                }
                if (local.componentParam.kind === "physics" && local.type.k === "physicsComp") {
                    if (local.type.name === "CharacterController" && (name === "isGrounded" || name === "velocity" || name === "collisionFlags")) {
                        throw this.refuse("PTS0002", node.name,
                            `Physics3D.CharacterController.${name} is read-only (updated by move / simpleMove)`);
                    }
                    const spec = physicsComponentSpec(local.type.dim, local.type.name);
                    const field = spec?.fields[name];
                    if (!field) {
                        throw this.refuse("PTS0002", node.name,
                            `Physics${local.type.dim}D.${local.type.name} has no field ${name}`);
                    }
                    if (field.target === "self") {
                        this.needs.param(local.componentParam.tsName, 2);
                        return { kind: "plain", code: `${local.purr}.${field.purr}`, type: field.type };
                    }
                    if (field.target === "capsule") {
                        if (this.capsuleParamName) {
                            this.needs.param(this.capsuleParamName, 2);
                            return { kind: "plain", code: `${this.purrName(this.capsuleParamName)}.${field.purr}`, type: field.type };
                        }
                        this.needs.capsule = 2;
                        return { kind: "plain", code: `purrCapsule.${field.purr}`, type: field.type };
                    }
                    this.needs.world = 2;
                    return {
                        kind: "edit",
                        component: field.target === "filter" ? "CollisionFilter" : "BodySettings",
                        entity: this.self(),
                        field: field.purr,
                        type: field.type,
                        ...(field.asLong ? { asLong: true } : {}),
                    };
                }
                if (local.componentParam.kind === "simulated" && local.type.k === "entity" && local.type.of) {
                    const cls = local.type.of;
                    if (name === "position" || name === "rotation") {
                        return this.selfPoseTarget(name);
                    }
                    const { field, owner } = this.instanceField(cls, name, node);
                    if (owner === cls) {
                        this.needs.param(local.componentParam.tsName, 2);
                        return { kind: "plain", code: `${local.purr}.${field.purr}`, type: field.type };
                    }
                    this.needs.world = 2;
                    return { kind: "edit", component: owner.name, entity: this.self(), field: field.purr, type: field.type };
                }
            }
        }
        // Chained write on a defineEntity handle's slot: crate.body.velocity = ..., crate.crate.hp = ...
        if (ts.isPropertyAccessExpression(object)) {
            const baseExpr = object.expression;
            const slotKey = object.name.text;
            const baseVal = this.tryDefinedExpr(baseExpr);
            if (baseVal) {
                const ent = baseVal.ent;
                const slot = ent.slots.find(s => s.key === slotKey);
                if (!slot) throw this.refuse("PTS0002", object.name, `${ent.name} has no slot ${slotKey}`);
                this.needs.world = 2;
                if (slot.kind === "animator") {
                    if (name === "speed" || name === "applyRootMotion") {
                        this.classes.usesAnimator = true;
                        return { kind: "edit", component: "Animator.Animated", entity: baseVal.code, field: name, type: name === "speed" ? FLOAT : BOOL };
                    }
                    throw this.refuse("PTS0002", node.name, `PurrAnimator.${name} is not writable in simulated code`);
                }
                if (slot.kind === "simulated") {
                    const { field, owner } = this.instanceField(slot.cls, name, node);
                    return { kind: "edit", component: owner.name, entity: baseVal.code, field: field.purr, type: field.type };
                }
                if (slot.tsName === "CharacterController" && (name === "isGrounded" || name === "velocity" || name === "collisionFlags")) {
                    throw this.refuse("PTS0002", node.name,
                        `Physics3D.CharacterController.${name} is read-only (updated by move / simpleMove)`);
                }
                const spec = physicsComponentSpec(slot.dim, slot.tsName);
                const field = spec?.fields[name];
                if (!field) throw this.refuse("PTS0002", node.name, `Physics${slot.dim}D.${slot.tsName} has no field ${name}`);
                return {
                    kind: "edit",
                    component: field.target === "self" ? slot.purr
                        : field.target === "capsule" ? "Capsule"
                        : field.target === "filter" ? "CollisionFilter" : "BodySettings",
                    entity: baseVal.code,
                    field: field.purr,
                    type: field.type,
                    ...(field.asLong ? { asLong: true } : {}),
                };
            }
        }
        if (object.kind === ts.SyntaxKind.ThisKeyword) {
            const cls = this.method.owner;
            if (this.isInput) {
                const field = cls.fields.find(f => f.name === name);
                if (!field) throw this.refuse("PTS0002", node.name, `${cls.name} has no field ${name}`);
                return { kind: "plain", code: field.purr, type: field.type };
            }
            if (name === "position" || name === "rotation") {
                return this.selfPoseTarget(name);
            }
            const { field, owner } = this.instanceField(cls, name, node);
            this.need(owner, 2);
            return { kind: "plain", code: `${this.componentName(owner)}.${field.purr}`, type: field.type };
        }
        const entity = this.expression(object);
        if (localPose(name) && (entity.type.k === "entity" || entity.type.k === "defined")) {
            this.requireTransform(entity.type, object);
            this.needs.world = 2;
            return { kind: "edit", component: "Transform", entity: entity.code, field: name,
                     type: name === "localRotation" ? QUAT : VEC3 };
        }
        if (entity.type.k === "defined") {
            const ent = entity.type.of;
            this.needs.world = 2;
            if (name === "position" || name === "rotation") {
                if (ent.hasBody && ent.physics === 3) {
                    return { kind: "edit", component: "Body", entity: entity.code, field: name, type: name === "position" ? VEC3 : QUAT };
                }
                if (!ent.hasBody) {
                    return { kind: "edit", component: "Transform", entity: entity.code,
                             field: name === "position" ? (this.classes.parenting ? "position" : "localPosition") : "localRotation", type: name === "position" ? VEC3 : QUAT };
                }
                throw this.refuse("PTS0002", node.name, `on a 2D physics entity, set its Body slot (${object.getText()}.body.position / .angle)`);
            }
            throw this.refuse("PTS0002", node.name, `${ent.name}'s ${name} is a component slot: set its fields (${object.getText()}.${name}.field = ...)`);
        }
        if (entity.type.k === "navMesh") {
            this.classes.usesNavigation = true;
            if (name === "vertices") return { kind: "plain", code: `${entity.code}.vertices`, type: { k: "list", of: VEC3 } };
            if (name === "indices") return { kind: "plain", code: `${entity.code}.indices`, type: { k: "list", of: INT } };
            if (name === "areas") return { kind: "plain", code: `${entity.code}.areas`, type: { k: "list", of: INT } };
            if (name === "costs") return { kind: "plain", code: `${entity.code}.costs`, type: { k: "list", of: FLOAT } };
        }
        if (entity.type.k === "geoMesh") {
            this.classes.usesGeometry = true;
            if (name === "vertices") return { kind: "plain", code: `${entity.code}.vertices`, type: { k: "list", of: VEC3 } };
            if (name === "normals") return { kind: "plain", code: `${entity.code}.normals`, type: { k: "list", of: VEC3 } };
            if (name === "uvs") return { kind: "plain", code: `${entity.code}.uvs`, type: { k: "list", of: VEC2 } };
            if (name === "indices") return { kind: "plain", code: `${entity.code}.indices`, type: { k: "list", of: INT } };
        }
        if (entity.type.k !== "entity") {
            throw this.refuse("PTS0002", node, `simulated code sets a field of this entity, of the statics or of ` +
                `another entity; ${object.getText()} is ${spoken(entity.type)}, which is set whole`);
        }
        const of = entity.type.of ?? this.narrowedAny(object);
        if (!of) {
            throw this.refuse("PTS0002", node, `simulated code sets a field of this entity, of the statics or of ` +
                `another entity; ${object.getText()} is ${spoken(entity.type)}, narrow it with instanceof first`);
        }
        this.needs.world = 2;
        if (name === "position" || name === "rotation") {
            if (this.classes.bodyDimFor(of) === 3) {
                return { kind: "edit", component: "Body", entity: entity.code, field: name, type: name === "position" ? VEC3 : QUAT };
            }
            return { kind: "edit", component: "Transform", entity: entity.code,
                     field: name === "position" ? (this.classes.parenting ? "position" : "localPosition") : "localRotation", type: name === "position" ? VEC3 : QUAT };
        }
        const { field, owner } = this.instanceField(this.narrowed(object, of), name, node);
        return { kind: "edit", component: owner.name, entity: entity.type.of ? this.cast(entity.code, entity.type.of, owner) : `Entity<${owner.name}>(${entity.code})`,
                 field: field.purr, type: field.type };
    }

    private ownReceiver(object: ts.Expression): boolean {
        return !this.isInput && (object.kind === ts.SyntaxKind.ThisKeyword && !this.method.isStatic
            || ts.isIdentifier(object) && this.find(object.text)?.componentParam?.kind === "simulated");
    }

    private requireTransform(type: PType, node: ts.Node): void {
        if (type.k !== "entity" && type.k !== "defined") {
            throw this.refuse("PTS0002", node, "parenting takes a simulated entity or null");
        }
        if (type.k === "defined" ? type.of.hasBody : type.of && this.classes.bodyDimFor(type.of)) {
            throw this.refuse("PTS0012", node, "a physics Body owns this entity's pose. Use an entity with a Transform for parenting and local coordinates");
        }
    }

    private parentArgument(node: ts.Expression): string {
        if (this.ownReceiver(skipOuter(node))) {
            this.requireTransform({ k: "entity", of: this.owner }, node);
            return this.self();
        }
        const up = this.expression(node);
        this.requireTransform(up.type, node);
        return up.code;
    }

    private hierarchyRead(entity: Value, name: string, node: ts.Node, own: boolean): Value {
        this.requireTransform(entity.type, node);
        if (!own || name === "parent") this.needs.world = Math.max(this.needs.world, 1) as Access;
        if (name === "parent") return { code: `purrWorld.Parent(${entity.code})`, type: { k: "entity", of: null } };
        if (own) this.needs.transform = Math.max(this.needs.transform, 1) as Access;
        const transform = own ? "purrTransform" : `purrWorld.Get<Transform>(${entity.code})`;
        return { code: `${transform}.${name}`, type: name === "localRotation" ? QUAT : VEC3 };
    }

    // Like PCS0589, check later statements of the same block, up to a wait.
    private checkLocalWrites(call: ts.CallExpression, child: ts.Expression, parent: ts.Expression): void {
        const line = call.parent;
        if (!ts.isExpressionStatement(line) || !ts.isBlock(line.parent)) return;
        const visit = (n: ts.Node): boolean => {
            if (ts.isFunctionLike(n)) return false;
            if (ts.isAwaitExpression(n)) return true;
            if (ts.isBinaryExpression(n) && isAssignment(n.operatorToken.kind) && ts.isPropertyAccessExpression(n.left)
                && localPose(n.left.name.text) && skipOuter(n.left.expression).getText() === child.getText()) {
                throw this.refuse("PTS0011", call, `setParent keeps the world pose at tick end and recomputes ${n.left.getText()}. ` +
                    `To set local coordinates right away, pass ${child.getText()}.setParent(${parent.getText()}, false)`);
            }
            return n.forEachChild(visit) ?? false;
        };
        for (const next of line.parent.statements) if (next.pos >= line.end && visit(next)) break;
    }

    // Purr stores localRotation. Compose the chain independently of non-uniform scale.
    private rotationChain(entity: string, includeSelf = false): string {
        this.needs.world = Math.max(this.needs.world, 1) as Access;
        this.customSupport.set("purrRotationChain", [
            "quaternion purrRotationChain(World world, Entity first)",
            "{",
            "    mut Entity up = first;",
            "    mut quaternion turn = quaternion.identity;",
            "    while (up != default)",
            "    {",
            "        turn = world.Get<Transform>(up).localRotation * turn;",
            "        up = world.Parent(up);",
            "    }",
            "    return turn;",
            "}",
        ]);
        return `purrRotationChain(purrWorld, ${includeSelf ? entity : `purrWorld.Parent(${entity})`})`;
    }

    private otherPose(entity: string, name: "position" | "rotation"): Value {
        if (name === "position") return { type: VEC3, code: this.classes.parenting
            ? `purrWorld.LocalToWorld(${entity}).c3.xyz` : `purrWorld.Get<Transform>(${entity}).localPosition` };
        const local = `purrWorld.Get<Transform>(${entity}).localRotation`;
        return { type: QUAT, code: this.classes.parenting ? this.rotationChain(entity, true) : local };
    }

    /** Pose target (`this.position` / `this.rotation`) on the current entity: Body when 3D physics-backed, else Transform. */
    private selfPoseTarget(name: "position" | "rotation"): { kind: "plain"; code: string; type: PType } {
        const type = name === "position" ? VEC3 : QUAT;
        if (this.bodyParamName && this.classes.physics === 3) {
            this.needs.param(this.bodyParamName, 2);
            return { kind: "plain", code: `${this.purrName(this.bodyParamName)}.${name}`, type };
        }
        if (this.classes.bodyDimFor(this.owner) === 3) {
            this.needs.body = 2;
            return { kind: "plain", code: `purrBody.${name}`, type };
        }
        this.needs.transform = 2;
        return { kind: "plain", code: name === "rotation" ? "purrTransform.localRotation"
            : this.classes.parenting ? "purrTransform.position" : "purrTransform.localPosition", type };
    }

    /** Pose read (`this.position` / `this.rotation`) on the current entity: Body when 3D physics-backed, else Transform. */
    private selfPoseRead(name: "position" | "rotation"): Value {
        const type = name === "position" ? VEC3 : QUAT;
        if (this.bodyParamName && this.classes.physics === 3) {
            this.needs.param(this.bodyParamName, 1);
            return { code: `${this.purrName(this.bodyParamName)}.${name}`, type };
        }
        if (this.classes.bodyDimFor(this.owner) === 3) {
            this.needs.body = Math.max(this.needs.body, 1) as Access;
            return { code: `purrBody.${name}`, type };
        }
        this.needs.transform = Math.max(this.needs.transform, 1) as Access;
        if (this.classes.parenting) return { type, code: name === "position" ? "purrTransform.position"
            : `(${this.rotationChain(this.self())} * purrTransform.localRotation)` };
        return { code: `purrTransform.local${name === "position" ? "Position" : "Rotation"}`, type };
    }

    /** Checks whether `expr` evaluates to a `defined` entity handle without throwing on non-defined targets. */
    private tryDefinedExpr(expr: ts.Expression): { code: string; ent: SimEntity } | null {
        const clean = skipOuter(expr);
        if (ts.isIdentifier(clean)) {
            const local = this.find(clean.text);
            if (local?.type.k === "defined") return { code: local.purr, ent: local.type.of };
        }
        return null;
    }

    /** A field of an entity of `cls`, and the class that declares it: its component holds it. */
    private instanceField(cls: SimClass, name: string, node: ts.Node) {
        const found = this.tree.field(name, cls);
        if (found) return found;
        if (this.tree.isLocal(name, cls)) {
            throw this.refuse("PTS0002", node, `${cls.name}'s ${name} is @local, this machine's, which the match ` +
                "never sees: read and write it in a @view method");
        }
        if (name === "owner" || name === "isOwner" || name === "alive") {
            throw this.refuse("PTS0002", node, `${name} is the match's to say: it isn't set here` +
                (name === "owner" ? " (use giveOwnership(player), removeOwnership(), or spawn({ owner }))" : ""));
        }
        throw this.refuse("PTS0002", node, `${cls.name} has no field ${name} of the match's`);
    }

    // ---------------------------------------------------------------------------------------------------- expressions

    private condition(node: ts.Expression): string {
        const value = this.expression(node, BOOL);
        if (value.type.k === "rayHit") return `${value.code}.entity != default`;
        if (value.type.k !== "bool") {
            throw this.refuse("PTS0002", node, `a condition is a boolean, and this is ${spoken(value.type)}: compare it ` +
                "(x !== 0, other !== null)");
        }
        return value.code;
    }

    private expression(node: ts.Expression, want?: PType): Value {
        switch (node.kind) {
        case ts.SyntaxKind.NumericLiteral: return this.number((node as ts.NumericLiteral).text, node, want);
        case ts.SyntaxKind.TrueKeyword: return { code: "true", type: BOOL };
        case ts.SyntaxKind.FalseKeyword: return { code: "false", type: BOOL };
        case ts.SyntaxKind.NullKeyword:
            if (want?.k === "entity") return { code: "default", type: want };
            return { code: "default", type: { k: "entity", of: null } };
        case ts.SyntaxKind.ThisKeyword: {
            if (this.method.isStatic || this.isInput) {
                throw this.refuse("PTS0002", node, "this, in a static method, is the class: read its statics " +
                    "(this.count, Runner.count)");
            }
            return { code: this.self(), type: { k: "entity", of: this.method.owner } };
        }
        }
        if (ts.isParenthesizedExpression(node)) {
            const inner = this.expression(node.expression, want);
            return { ...inner, code: `(${inner.code})` };
        }
        if (ts.isAwaitExpression(node)) {
            if (!this.method.isAsync) {
                throw this.refuse("PTS0002", node, "await goes in an async method (async reload() { await Match.wait(1.5); })");
            }
            if (this.inQueryLoop > 0) {
                throw this.refuse("PTS0002", node, "await isn't allowed inside a for ... of findAll() loop: keep the entities " +
                    "in a list first, then wait in a loop over the list");
            }
            const awaited = skipOuter(node.expression);
            if (ts.isCallExpression(awaited)) {
                const asyncCall = this.tryAwaitHelper(awaited);
                if (asyncCall) {
                    if (asyncCall.type.k === "void") {
                        throw this.refuse("PTS0002", node, "this async method gives no value: await it on a line of its own");
                    }
                    return { code: `(await ${asyncCall.code})`, type: asyncCall.type };
                }
            }
            throw this.refuse("PTS0002", node, "simulated code awaits Match.wait(seconds), Match.nextTick(), or an async " +
                "method of a simulated class");
        }
        if (ts.isNonNullExpression(node)) {
            const innerExpr = skipOuter(node.expression);
            if (ts.isCallExpression(innerExpr) && ts.isPropertyAccessExpression(innerExpr.expression)
                && innerExpr.expression.name.text === "get" && this.isMap(innerExpr.expression.expression)) {
                const map = this.expression(innerExpr.expression.expression);
                if (map.type.k === "map") {
                    const [keyExpr] = this.args(innerExpr, 1);
                    const key = this.coerce(this.expression(keyExpr!, map.type.key), map.type.key, keyExpr!);
                    return { code: `${map.code}[${key}]`, type: map.type.value };
                }
            }
            const inner = this.expression(node.expression, want);
            if (inner.optional) return { code: `${inner.code}!`, type: inner.type };
            return inner;
        }
        if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
            return this.expression(node.expression, want);
        }
        if (ts.isIdentifier(node)) return this.identifier(node, want);
        if (ts.isPropertyAccessExpression(node)) return this.property(node);
        if (ts.isCallExpression(node)) return this.call(node);
        if (ts.isNewExpression(node)) return this.construct(node, want);
        if (ts.isBinaryExpression(node)) return this.binary(node, want);
        if (ts.isPrefixUnaryExpression(node)) return this.prefix(node, want);
        if (ts.isConditionalExpression(node)) {
            const condition = this.condition(node.condition);
            const a = this.expression(node.whenTrue, want);
            const b = this.expression(node.whenFalse, want ?? a.type);
            const type = this.common(a, b, node);
            return { code: `${condition} ? ${this.operand(a, type, node.whenTrue)} : ${this.operand(b, type, node.whenFalse)}`,
                     type };
        }
        if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
            if (want?.k === "bodyType") {
                const bt = bodyTypePurr(node.text);
                if (!bt) throw this.refuse("PTS0002", node, `BodyType is "static", "kinematic" or "dynamic", and was ${JSON.stringify(node.text)}`);
                return { code: bt, type: BODY_TYPE };
            }
            return this.textLiteral(node.text, node);
        }
        if (ts.isTemplateExpression(node)) {
            // Joined as + joins: the head first, so the first value joins text
            const parts = [this.textLiteral(node.head.text, node.head).code];
            for (const span of node.templateSpans) {
                parts.push(`(${this.asText(span.expression)})`);
                if (span.literal.text) parts.push(this.textLiteral(span.literal.text, span.literal).code);
            }
            return { code: parts.join(" + "), type: TEXT };
        }
        if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
            throw this.refuse("PTS0002", node, "a function value isn't built in simulated code: write a method " +
                "(a list's sort takes one: items.sort((a, b) => a - b))");
        }
        if (ts.isArrayLiteralExpression(node)) return this.listLiteral(node, want);
        if (ts.isElementAccessExpression(node)) return this.element(node);
        if (ts.isObjectLiteralExpression(node)) {
            throw this.refuse("PTS0002", node, "an object literal is what spawn takes (Runner.spawn({ ... })), " +
                "and nothing else in simulated code");
        }
        if (ts.isPostfixUnaryExpression(node) || ts.isPrefixUnaryExpression(node)) {
            throw this.refuse("PTS0002", node, "++ and -- are statements of their own in simulated code");
        }
        throw this.refuse("PTS0002", node, "this isn't built in simulated code");
    }

    // ---------------------------------------------------------------------------------------------------- text and lists

    /** Whether TypeScript says `node` is an array: a list, where the match has one. */
    private isList(node: ts.Expression): boolean {
        return this.checker.isArrayType(this.checker.getTypeAtLocation(node));
    }

    /** Whether TypeScript says `node` is a Map (or ReadonlyMap). */
    private isMap(node: ts.Expression): boolean {
        const name = this.checker.getTypeAtLocation(node).getSymbol()?.getName();
        return name === "Map" || name === "ReadonlyMap";
    }

    /** Whether TypeScript says `node` is a Set (or ReadonlySet). */
    private isSet(node: ts.Expression): boolean {
        const name = this.checker.getTypeAtLocation(node).getSymbol()?.getName();
        return name === "Set" || name === "ReadonlySet";
    }

    private textLiteral(text: string, node: ts.Node): Value {
        const code = purrText(text);
        if (code === null) {
            throw this.refuse("PTS0002", node, "the match's text holds no control character but a line end (\\n, \\r) " +
                "and a tab (\\t)");
        }
        return { code, type: TEXT, textLiteral: text };
    }

    /** A value text shows (in a template, joined by +, String(x)): text, a number or a boolean. */
    private asText(node: ts.Expression): string {
        const value = this.expression(node);
        if (value.type.k === "text") return value.code;
        if (value.type.k === "enum") return `int(${value.code})`;
        if (value.type.k === "player") {
            throw this.refuse("PTS0002", node, "PlayerID is opaque. Use a display name in simulated text or format the ID in a View or @local handler");
        }
        if (isNumber(value.type) || value.type.k === "bool") return this.operand(value, value.type, node);
        throw this.refuse("PTS0002", node, `${spoken(value.type)} isn't shown as text by simulated code: show its ` +
            `parts${isVector(value.type) ? ` (\`\${${node.getText()}.x}\`)` : ""}`);
    }

    /** `[1, 2]`, `[]` where the list's type is known, and `[...items]`: a copy of a list. */
    private listLiteral(node: ts.ArrayLiteralExpression, want?: PType): Value {
        const only = node.elements.length === 1 ? node.elements[0]! : null;
        if (only && ts.isSpreadElement(only)) {
            const copied = this.expression(only.expression, want);
            if (copied.type.k !== "list") {
                throw this.refuse("PTS0002", only, `[...] copies a list in simulated code, and this is ${spoken(copied.type)}`);
            }
            return { code: copied.code, type: copied.type }; // The match copies a list wherever it's put
        }
        const type = want?.k === "list" ? want : null;
        if (!type) {
            throw this.refuse("PTS0001", node, "say what this list holds: give its variable a type " +
                "(const scores: i32[] = [1, 2])");
        }
        const items = node.elements.map(e => {
            if (ts.isSpreadElement(e)) throw this.refuse("PTS0002", e, "... copies a list alone ([...items]): add the rest with push");
            if (ts.isOmittedExpression(e)) throw this.refuse("PTS0002", e, "a list written out holds a value at each place");
            return this.coerce(this.expression(e, type.of), type.of, e);
        });
        return { code: `[${items.join(", ")}]`, type };
    }

    /** `items[i]`: a list's element, the element type's zero past its end. */
    private element(node: ts.ElementAccessExpression): Value {
        const list = this.expression(node.expression);
        if (list.type.k === "text") {
            throw this.refuse("PTS0002", node, `a character of a string is ${node.expression.getText()}.charAt(i) in ` +
                "simulated code (\"\" past its end)");
        }
        if (list.type.k !== "list") {
            throw this.refuse("PTS0002", node, `${spoken(list.type)} has no elements: [i] reads a list's`);
        }
        return { code: `${list.code}[${this.index(node.argumentExpression)}]`, type: list.type.of };
    }

    /** A place in a list or text: an i32 (a number may be a fraction, which names no place). */
    private index(node: ts.Expression): string {
        return this.coerce(this.expression(node, INT), INT, node);
    }

    /** `text.method(...)`: what Purr's text has of TypeScript's string's. */
    private textMethod(text: Value, name: string, node: ts.CallExpression): Value {
        const of = (i: number) => this.coerce(this.expression(node.arguments[i]!, TEXT), TEXT, node.arguments[i]!);
        switch (name) {
        case "includes": case "startsWith": case "endsWith": {
            this.args(node, 1);
            const purr = name === "includes" ? "Contains" : name === "startsWith" ? "StartsWith" : "EndsWith";
            return { code: `${text.code}.${purr}(${of(0)})`, type: BOOL };
        }
        case "indexOf":
            this.args(node, 1);
            return { code: `${text.code}.IndexOf(${of(0)})`, type: INT };
        case "slice": {
            const args = this.args(node, [0, 2]);
            if (!args.length) return text;
            this.support.add("purrTextSlice");
            const end = args[1] ? this.index(args[1]) : "2147483647";
            return { code: `purrTextSlice(${text.code}, ${this.index(args[0]!)}, ${end})`, type: TEXT };
        }
        case "charAt":
            this.args(node, 1);
            return { code: `("" + ${text.code}[${this.index(node.arguments[0]!)}])`, type: TEXT };
        case "replaceAll": {
            this.args(node, 2);
            if (textOf(node.arguments[0]!) === "") {
                throw this.refuse("PTS0002", node.arguments[0]!, "replacing an empty string isn't built: name the text to replace");
            }
            return { code: `${text.code}.Replace(${of(0)}, ${of(1)})`, type: TEXT };
        }
        case "trim":
            this.args(node, 0);
            this.support.add("purrTextTrim");
            return { code: `purrTextTrim(${text.code})`, type: TEXT };
        case "toString":
            this.args(node, 0);
            return text;
        case "localeCompare":
            throw this.refuse("PTS0002", node.expression, "localeCompare depends on the machine's locale: compare " +
                "strings ordinally with <, <=, >, >=, or sort string[] with names.sort()");
        }
        throw this.refuse("PTS0002", node.expression, `a string's ${name} isn't built in simulated code: it has length, ` +
            "includes, startsWith, endsWith, indexOf, slice, charAt, trim and replaceAll, compares with <, <=, >, >=, and " +
            "joins with + and `${...}`");
    }

    /** A list's methods that read it: `items.includes(x)`, `indexOf(x)`, `slice()`. Changing it is a statement. */
    private listMethod(list: Value, name: string, node: ts.CallExpression): Value {
        const type = list.type as { k: "list"; of: PType };
        switch (name) {
        case "includes": case "indexOf": {
            this.args(node, 1);
            if (type.of.k === "quat") throw this.refuse("PTS0002", node, `a list of Quats isn't searched: compare with a.equals(b) in a loop`);
            const item = this.coerce(this.expression(node.arguments[0]!, type.of), type.of, node.arguments[0]!);
            return { code: `${list.code}.${name === "includes" ? "Contains" : "IndexOf"}(${item})`, type: name === "includes" ? BOOL : INT };
        }
        case "slice":
            if (node.arguments.length) throw this.refuse("PTS0002", node, "a list's slice copies it whole ([...items]); a piece of it isn't built");
            return { code: list.code, type };
        case "push": case "pop": case "shift": case "splice": case "sort":
            throw this.refuse("PTS0002", node, `${name} changes the list, so it's a statement of its own ` +
                `(${node.getText()};)${name === "pop" || name === "shift" ? `, or a const's value (const item = items.${name}())` : ""}`);
        }
        throw this.refuse("PTS0002", node.expression, `a list's ${name} isn't built in simulated code: it has length, ` +
            "[i], push, pop, shift, splice(i, 1), splice(i, 0, x), sort((a, b) => ...), includes, indexOf, and for ... of");
    }

    /** A statement that changes a list where it is: push, pop, splice, sort, `length = 0`. */
    private listChange(node: ts.CallExpression | null, place: ts.Expression, name: string, statement: ts.Node,
                       indent: number, into?: string): void {
        const target = this.target(place);
        if (target.type.k !== "list") throw this.refuse("PTS0002", place, `${spoken(target.type)} isn't a list`);
        const of = target.type.of;
        if (target.kind === "plain") {
            const local = ts.isIdentifier(skipOuter(place)) ? this.find((skipOuter(place) as ts.Identifier).text) : undefined;
            if (local?.given) {
                throw this.refuse("PTS0002", place, `${place.getText()} was handed in, and TypeScript would change the ` +
                    "caller's list where the match changes a copy: change the field itself, or copy it first " +
                    `(const mine = [...${place.getText()}])`);
            }
        }
        // What it's done to: the list itself, or its field in an Edit of another entity's component
        const n = ++this.temps;
        const list = target.kind === "plain" ? target.code : `purrEdit${n}.${target.field}`;
        const lines: string[] = [];
        const at = (e: ts.Expression) => {
            const index = this.index(e);
            // TypeScript's place under 0 counts from the end
            return /^\d+$/.test(index) ? index : `(${index} < 0 ? Math.Max(${list}.count + ${index}, 0) : ${index})`;
        };
        const args = node?.arguments ?? [];
        switch (name) {
        case "push":
            if (!args.length) throw this.refuse("PTS0002", node!, "push adds the values it's given: give it one");
            for (const a of args) {
                if (ts.isSpreadElement(a)) throw this.refuse("PTS0002", a, "push(...items) isn't built: a for ... of that pushes each");
                lines.push(`${list}.Add(${this.coerce(this.expression(a, of), of, a)});`);
            }
            break;
        case "pop":
            this.args(node!, 0);
            if (into) lines.push(`${into} = ${list}[${list}.count - 1];`);
            lines.push(`${list}.RemoveAt(${list}.count - 1);`);
            break;
        case "shift":
            this.args(node!, 0);
            if (into) lines.push(`${into} = ${list}[0];`);
            lines.push(`${list}.RemoveAt(0);`);
            break;
        case "splice": {
            const count = args[1] ? this.expression(args[1], INT) : null;
            if (args.length === 2 && count?.whole === 1) {
                lines.push(`${list}.RemoveAt(${at(args[0]!)});`);
            } else if (args.length === 3 && count?.whole === 0) {
                lines.push(`${list}.Insert(${at(args[0]!)}, ${this.coerce(this.expression(args[2]!, of), of, args[2]!)});`);
            } else {
                throw this.refuse("PTS0002", node!, "splice takes one element out (items.splice(i, 1)) or puts one in " +
                    "(items.splice(i, 0, x)) in simulated code");
            }
            break;
        }
        case "sort": {
            const by = args[0];
            if (args.length === 0 && of.k === "text") {
                lines.push(`${list}.Sort(purrA, purrB) { return purrA.CompareTo(purrB) < 0; }`);
                break;
            }
            if (args.length !== 1 || !by || !ts.isArrowFunction(by) || by.parameters.length !== 2
                || !by.parameters.every(p => ts.isIdentifier(p.name))) {
                throw this.refuse("PTS0002", node!, "sort says how two elements go, as a number under 0 where the first " +
                    "goes first: items.sort((a, b) => a - b) (string[] also takes sort() with no arguments for ordinal order)");
            }
            const body = ts.isBlock(by.body) && by.body.statements.length === 1 && ts.isReturnStatement(by.body.statements[0]!)
                ? by.body.statements[0].expression : ts.isBlock(by.body) ? undefined : by.body;
            if (!body) throw this.refuse("PTS0002", by.body, "sort's function gives one value: (a, b) => a.hp - b.hp");
            let order = "";
            const [a, b] = by.parameters.map(p => (p.name as ts.Identifier).text) as [string, string];
            this.scoped(() => {
                const pa = this.declare(a, of, by.parameters[0]!.name, false, true);
                const pb = this.declare(b, of, by.parameters[1]!.name, false, true);
                const value = this.expression(body);
                if (!isNumber(value.type)) throw this.refuse("PTS0002", body, "sort's function gives a number: under 0 where a goes first");
                order = `${list}.Sort(${pa}, ${pb}) { return ${this.operand(value, FLOAT, body)} < 0; }`;
            });
            lines.push(order);
            break;
        }
        case "clear":
            lines.push(`${list}.Clear();`);
            break;
        default:
            throw this.refuse("PTS0002", node?.expression ?? place, `a list's ${name} isn't built in simulated code`);
        }
        if (target.kind === "plain") {
            for (const line of lines) this.out.line(indent, line, statement);
            return;
        }
        this.out.line(indent, `purrWorld.Edit<${target.component}>(${target.entity}, purrEdit${n})`, statement);
        this.out.line(indent, "{", null);
        for (const line of lines) this.out.line(indent + 1, line, statement);
        this.out.line(indent, "}", null);
    }

    /** A Map's methods read in expression position: `has(k)`, `get(k)`, and `delete(k)` on a plain map. */
    private mapMethod(map: Value, name: string, node: ts.CallExpression, place: ts.Expression): Value {
        const type = map.type as { k: "map"; key: PType; value: PType };
        switch (name) {
        case "has": {
            const [keyExpr] = this.args(node, 1);
            const key = this.coerce(this.expression(keyExpr!, type.key), type.key, keyExpr!);
            return { code: `${map.code}.Has(${key})`, type: BOOL };
        }
        case "get": {
            const [keyExpr] = this.args(node, 1);
            const key = this.coerce(this.expression(keyExpr!, type.key), type.key, keyExpr!);
            return { code: `${map.code}.Get(${key})`, type: type.value, optional: true };
        }
        case "delete": {
            const target = this.target(place);
            if (target.kind !== "plain") {
                throw this.refuse("PTS0002", node, "delete on another entity's Map is a statement of its own (other.scores.delete(k);)");
            }
            const local = ts.isIdentifier(skipOuter(place)) ? this.find((skipOuter(place) as ts.Identifier).text) : undefined;
            if (local?.given) {
                throw this.refuse("PTS0002", place, `${place.getText()} was handed in, and TypeScript would change the ` +
                    `caller's map where the match changes a copy: change the field itself, or copy it first (const mine = new Map(${place.getText()}))`);
            }
            const [keyExpr] = this.args(node, 1);
            const key = this.coerce(this.expression(keyExpr!, type.key), type.key, keyExpr!);
            return { code: `${target.code}.Remove(${key})`, type: BOOL };
        }
        case "set": case "clear":
            throw this.refuse("PTS0002", node, `${name} changes the Map, so it's a statement of its own (${node.getText()};)`);
        case "entries": case "keys": case "values":
            throw this.refuse("PTS0002", node, `iterate a Map's ${name}() with for ... of (for (const [k, v] of map))`);
        }
        throw this.refuse("PTS0002", node.expression, `a Map's ${name} isn't built in simulated code: it has size, ` +
            "get, set, has, delete, clear, and for ... of");
    }

    /** A Set's methods read in expression position: `has(k)`, and `delete(k)` on a plain set. */
    private setMethod(set: Value, name: string, node: ts.CallExpression, place: ts.Expression): Value {
        const type = set.type as { k: "set"; of: PType };
        switch (name) {
        case "has": {
            const [keyExpr] = this.args(node, 1);
            const key = this.coerce(this.expression(keyExpr!, type.of), type.of, keyExpr!);
            return { code: `${set.code}.Has(${key})`, type: BOOL };
        }
        case "delete": {
            const target = this.target(place);
            if (target.kind !== "plain") {
                throw this.refuse("PTS0002", node, "delete on another entity's Set is a statement of its own (other.opened.delete(k);)");
            }
            const local = ts.isIdentifier(skipOuter(place)) ? this.find((skipOuter(place) as ts.Identifier).text) : undefined;
            if (local?.given) {
                throw this.refuse("PTS0002", place, `${place.getText()} was handed in, and TypeScript would change the ` +
                    `caller's set where the match changes a copy: change the field itself, or copy it first (const mine = new Set(${place.getText()}))`);
            }
            const [keyExpr] = this.args(node, 1);
            const key = this.coerce(this.expression(keyExpr!, type.of), type.of, keyExpr!);
            return { code: `${target.code}.Remove(${key})`, type: BOOL };
        }
        case "add": case "clear":
            throw this.refuse("PTS0002", node, `${name} changes the Set, so it's a statement of its own (${node.getText()};)`);
        case "keys": case "values":
            throw this.refuse("PTS0002", node, `iterate a Set with for ... of (for (const k of set))`);
        }
        throw this.refuse("PTS0002", node.expression, `a Set's ${name} isn't built in simulated code: it has size, ` +
            "add, has, delete, clear, and for ... of");
    }

    /** A statement that changes a Map in place: `set(k, v)`, `delete(k)`, `clear()`. */
    private mapChange(node: ts.CallExpression, place: ts.Expression, name: string, statement: ts.Node, indent: number): void {
        const target = this.target(place);
        if (target.type.k !== "map") throw this.refuse("PTS0002", place, `${spoken(target.type)} isn't a Map`);
        if (target.kind === "plain") {
            const local = ts.isIdentifier(skipOuter(place)) ? this.find((skipOuter(place) as ts.Identifier).text) : undefined;
            if (local?.given) {
                throw this.refuse("PTS0002", place, `${place.getText()} was handed in, and TypeScript would change the ` +
                    `caller's map where the match changes a copy: change the field itself, or copy it first (const mine = new Map(${place.getText()}))`);
            }
        }
        const n = ++this.temps;
        const map = target.kind === "plain" ? target.code : `purrEdit${n}.${target.field}`;
        let line: string;
        if (name === "set") {
            const [keyExpr, valExpr] = this.args(node, 2);
            const key = this.coerce(this.expression(keyExpr!, target.type.key), target.type.key, keyExpr!);
            const valVal = this.expression(valExpr!, target.type.value);
            this.notShared(valExpr!, valVal);
            const val = this.coerce(valVal, target.type.value, valExpr!);
            line = `${map}[${key}] = ${val};`;
        } else if (name === "delete") {
            const [keyExpr] = this.args(node, 1);
            const key = this.coerce(this.expression(keyExpr!, target.type.key), target.type.key, keyExpr!);
            line = `${map}.Remove(${key});`;
        } else {
            this.args(node, 0);
            line = `${map}.Clear();`;
        }
        if (target.kind === "plain") {
            this.out.line(indent, line, statement);
            return;
        }
        this.out.line(indent, `purrWorld.Edit<${target.component}>(${target.entity}, purrEdit${n})`, statement);
        this.out.line(indent, "{", null);
        this.out.line(indent + 1, line, statement);
        this.out.line(indent, "}", null);
    }

    /** A statement that changes a Set in place: `add(k)`, `delete(k)`, `clear()`. */
    private setChange(node: ts.CallExpression, place: ts.Expression, name: string, statement: ts.Node, indent: number): void {
        const target = this.target(place);
        if (target.type.k !== "set") throw this.refuse("PTS0002", place, `${spoken(target.type)} isn't a Set`);
        if (target.kind === "plain") {
            const local = ts.isIdentifier(skipOuter(place)) ? this.find((skipOuter(place) as ts.Identifier).text) : undefined;
            if (local?.given) {
                throw this.refuse("PTS0002", place, `${place.getText()} was handed in, and TypeScript would change the ` +
                    `caller's set where the match changes a copy: change the field itself, or copy it first (const mine = new Set(${place.getText()}))`);
            }
        }
        const n = ++this.temps;
        const set = target.kind === "plain" ? target.code : `purrEdit${n}.${target.field}`;
        let line: string;
        if (name === "add") {
            const [keyExpr] = this.args(node, 1);
            const key = this.coerce(this.expression(keyExpr!, target.type.of), target.type.of, keyExpr!);
            line = `${set}.Add(${key});`;
        } else if (name === "delete") {
            const [keyExpr] = this.args(node, 1);
            const key = this.coerce(this.expression(keyExpr!, target.type.of), target.type.of, keyExpr!);
            line = `${set}.Remove(${key});`;
        } else {
            this.args(node, 0);
            line = `${set}.Clear();`;
        }
        if (target.kind === "plain") {
            this.out.line(indent, line, statement);
            return;
        }
        this.out.line(indent, `purrWorld.Edit<${target.component}>(${target.entity}, purrEdit${n})`, statement);
        this.out.line(indent, "{", null);
        this.out.line(indent + 1, line, statement);
        this.out.line(indent, "}", null);
    }

    /**
     * A list, Map or Set put whole in a place (a variable, a field, a return): TypeScript would share it, where the
     * match puts a copy, so it's a new container or a copy written as one (`[...items]`, `new Map(m)`, `new Set(s)`).
     */
    private notShared(node: ts.Expression, value: Value): void {
        if (value.type.k !== "list" && value.type.k !== "map" && value.type.k !== "set") return;
        const e = skipOuter(node);
        if (ts.isConditionalExpression(e)) {
            this.notShared(e.whenTrue, value);
            this.notShared(e.whenFalse, value);
            return;
        }
        if (ts.isArrayLiteralExpression(e) || ts.isCallExpression(e) || ts.isNewExpression(e)) return;
        const copyHint = value.type.k === "list" ? `[...${e.getText()}]`
            : value.type.k === "map" ? `new Map(${e.getText()})` : `new Set(${e.getText()})`;
        throw this.refuse("PTS0002", node, `TypeScript would share this ${value.type.k} where the match keeps a copy: ` +
            `write ${copyHint} for a copy of it, or use ${e.getText()} where it is`);
    }

    private number(text: string, node: ts.Node, want?: PType): Value {
        const value = Number(text.replace(/_/g, ""));
        if (!Number.isFinite(Math.fround(value))) throw this.refuse("PTS0002", node, "this number is too big for the match's f32");
        if (Number.isInteger(value) && value >= -2147483648 && value <= 2147483647) {
            if (want?.k === "int") return { code: intText(value), type: INT, whole: value };
            return { code: floatText(value), type: FLOAT, whole: value };
        }
        return { code: floatText(value), type: FLOAT };
    }

    private identifier(node: ts.Identifier, want?: PType): Value {
        const local = this.find(node.text);
        if (local) {
            if (local.optional) {
                const narrowed = this.checker.getTypeAtLocation(node);
                const maybeUndef = (narrowed.flags & ts.TypeFlags.Undefined) !== 0
                    || (narrowed.isUnion() && narrowed.types.some(t => (t.flags & ts.TypeFlags.Undefined) !== 0));
                if (!maybeUndef) return { code: `${local.purr}!`, type: local.type };
                return { code: local.purr, type: local.type, optional: true };
            }
            return { code: local.purr, type: local.type, ...(local.row ? { row: local.row } : {}),
                     ...(local.rounded ? { rounded: true } : {}) };
        }
        const symbol = this.checker.getSymbolAtLocation(node);
        const own = ownName(this.checker, symbol);
        if (own === "noPlayer") return { code: "default", type: PLAYER };
        if (own === "Session") {
            throw this.refuse("PTS0003", node, "Session is this machine's, outside the match: call Session.open(), " +
                "Session.join(code), etc. from page code, View(() => ...), an @on(T) @local method, or a @view method");
        }
        if (node.text === "undefined") {
            throw this.refuse("PTS0002", node, "undefined isn't a value of the match: a reference that's none is null, " +
                "and a player that's none noPlayer (a command's sender is always given)");
        }
        if (node.text === "Infinity" || node.text === "NaN") {
            throw this.refuse("PTS0002", node, `${node.text} isn't a value the match keeps: it's the same on every ` +
                "machine only as a number it can hold");
        }
        if (this.classes.classOf(symbol)) {
            throw this.refuse("PTS0002", node, `${node.text} is a class: simulated code reads its statics ` +
                `(${node.text}.count) and its entities (${node.text}.findAll())`);
        }
        const resolved = symbol && (symbol.flags & ts.SymbolFlags.Alias) ? this.checker.getAliasedSymbol(symbol) : symbol;
        const declared = resolved?.declarations?.[0];
        if (declared
            && (ts.isVariableDeclaration(declared) && (ts.getCombinedNodeFlags(declared) & ts.NodeFlags.Const) !== 0)
            && declared.initializer && this.isConstant(declared.initializer)) {
            // A constant literal or compile-time constant expression (const SPEED = 5, const LAYER = 1 << 1): inlined where read
            const declaredType = !want && declared.type ? this.classes.typeOfNode(declared.type, declared.name) : null;
            const inlined = this.expression(declared.initializer, want ?? (declaredType?.k === "int" ? INT : undefined));
            const inner = skipOuter(declared.initializer);
            return ts.isBinaryExpression(inner) ? { ...inlined, code: `(${inlined.code})` } : inlined;
        }
        throw this.refuse("PTS0003", node, `${node.text} is the page's, outside the match: simulated code reaches its ` +
            "own variables and fields, the match's entities and @purrnet/simulation. Put what only this machine reads " +
            "or shows in View(() => ...), an @on(T) @local method, or a @view method; a constant literal " +
            "(const SPEED = 5, local or imported) is fine");
    }

    private isConstant(node: ts.Expression): boolean {
        node = skipOuter(node);
        if (ts.isAsExpression(node)) return this.isConstant(node.expression);
        if (this.classes.enumMember(node)) return true;
        if (ts.isNumericLiteral(node) || node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword
            || textOf(node) !== null) {
            return true;
        }
        if (ts.isPrefixUnaryExpression(node) && (node.operator === ts.SyntaxKind.MinusToken || node.operator === ts.SyntaxKind.TildeToken)) {
            return this.isConstant(node.operand);
        }
        if (ts.isBinaryExpression(node)) {
            const op = node.operatorToken.kind;
            if (op === ts.SyntaxKind.LessThanLessThanToken || op === ts.SyntaxKind.GreaterThanGreaterThanToken
                || op === ts.SyntaxKind.BarToken || op === ts.SyntaxKind.AmpersandToken
                || op === ts.SyntaxKind.CaretToken || op === ts.SyntaxKind.PlusToken
                || op === ts.SyntaxKind.MinusToken || op === ts.SyntaxKind.AsteriskToken) {
                return this.isConstant(node.left) && this.isConstant(node.right);
            }
        }
        return false;
    }

    private property(node: ts.PropertyAccessExpression): Value {
        const member = this.classes.enumMember(node);
        if (member) return member;
        const name = node.name.text;
        const object = skipOuter(node.expression);
        const shared = this.classes.shared;
        if (shared.enums.size) {
            const owner = shared.name(this.checker, this.checker.getSymbolAtLocation(object));
            if (shared.enums.has(owner)) return { code: owner + "." + name, type: shared.types.get(owner)! };
        }
        // @purrnet/simulation's names: Match.*, Vec3.zero, and Math's constants
        const ownObject = ts.isIdentifier(object) ? ownName(this.checker, this.checker.getSymbolAtLocation(object)) : undefined;
        if (ownObject === "Match") {
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
            if (name === "deltaTime") {
                if (this.classes.timeScaled && !this.fixedSide) {
                    this.needs.matchTime = Math.max(this.needs.matchTime, 1) as Access;
                    return { code: "purrMatchTime.deltaTime", type: FLOAT };
                }
                this.needs.time = true;
                return { code: "purrTime.dt", type: FLOAT };
            }
            if (name === "fixedDeltaTime" || name === "dt") {
                this.needs.time = true;
                return { code: "purrTime.dt", type: FLOAT };
            }
            if (name === "time") {
                if (this.classes.timeScaled) {
                    this.needs.matchTime = Math.max(this.needs.matchTime, 1) as Access;
                    return { code: this.fixedSide ? "purrMatchTime.fixedTime" : "purrMatchTime.time", type: FLOAT };
                }
                this.needs.time = true;
                return { code: "purrTime.t", type: FLOAT };
            }
            if (name === "fixedTime") {
                if (this.classes.timeScaled) {
                    this.needs.matchTime = Math.max(this.needs.matchTime, 1) as Access;
                    return { code: "purrMatchTime.fixedTime", type: FLOAT };
                }
                this.needs.time = true;
                return { code: "purrTime.t", type: FLOAT };
            }
            if (name === "t") {
                this.needs.time = true;
                return { code: "purrTime.t", type: FLOAT };
            }
            if (name === "unscaledDeltaTime") {
                if (!this.classes.timeScaled) {
                    throw this.refuse("PTS0002", node,
                        "Match.unscaledDeltaTime only differs from Match.deltaTime in a match that sets Match.timeScale: " +
                        "write Match.deltaTime (the same every tick, on every machine)");
                }
                this.needs.time = true;
                return { code: "purrTime.dt", type: FLOAT };
            }
            if (name === "unscaledTime") {
                if (!this.classes.timeScaled) {
                    throw this.refuse("PTS0002", node,
                        "Match.unscaledTime only differs from Match.time in a match that sets Match.timeScale: " +
                        "write Match.time (the same every tick, on every machine)");
                }
                this.needs.time = true;
                return { code: "purrTime.t", type: FLOAT };
            }
            if (name === "tick") {
                this.needs.time = true;
                return { code: "purrTime.tick", type: INT };
            }
            if (name === "timeScale") {
                if (!this.classes.timeScaled) return { code: "1.0", type: FLOAT };
                this.needs.matchTime = Math.max(this.needs.matchTime, 1) as Access;
                return { code: "purrMatchTime.timeScale", type: FLOAT };
            }
            throw this.refuse("PTS0002", node.name,
                "Match has deltaTime, fixedDeltaTime, time, fixedTime, unscaledDeltaTime, unscaledTime, timeScale, tick, dt, t, send, wait and nextTick");
        }
        if (ownObject === "Session") {
            throw this.refuse("PTS0003", node, `Session.${name} is this machine's, outside the match: use Session ` +
                "in page code, View(() => ...), an @on(T) @local method, or a @view method");
        }
        if (ownObject === "Audience") {
            if (name === "all") return { code: "Audience.All", type: AUDIENCE };
            if (name === "none") return { code: "Audience.None", type: AUDIENCE };
            throw this.refuse("PTS0002", node.name, `Audience has all and none constants, not ${name}`);
        }
        if (ownObject === "VisibilityGroup") {
            if (name === "none") return { code: "default", type: VISIBILITY_GROUP };
            throw this.refuse("PTS0002", node.name, `VisibilityGroup has none constant, not ${name}`);
        }
        if (ownObject === "Chunks" && (name === "size" || name === "linger")) {
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
            this.classes.usesChunks = true;
            this.needs.chunksStreaming = Math.max(this.needs.chunksStreaming, 1) as Access;
            return { code: `purrChunksStreaming.${name}`, type: name === "size" ? FLOAT : INT };
        }
        if (ownObject === "Int3" && name === "zero") {
            return { code: "int3(0, 0, 0)", type: INT3 };
        }
        if (ownObject === "BehaviorStatus" && (name === "Running" || name === "Success" || name === "Failure")) {
            this.classes.usesBehaviorTrees = true;
            return { code: `BehaviorTrees.Status.${name}`, type: BEHAVIOR_STATUS };
        }
        const ownObjectPath = ts.isPropertyAccessExpression(object)
            ? ownName(this.checker, this.checker.getSymbolAtLocation(object)) : undefined;
        if ((ownObject === "PathStatus" || ownObject === "NavPathStatus" || ownObjectPath === "Navigation.PathStatus" || ownObjectPath === "NavPathStatus")
            && (name === "Complete" || name === "Partial" || name === "Invalid")) {
            this.classes.usesNavigation = true;
            return { code: `Navigation.PathStatus.${name}`, type: NAV_PATH_STATUS };
        }
        if (ownObject === "Physics3D" || ownObject === "Physics2D") {
            const dim: PhysicsDim = ownObject === "Physics3D" ? 3 : 2;
            const settingType = PHYSICS_WORLD_SETTINGS[dim][name];
            if (!settingType) {
                throw this.refuse("PTS0002", node.name, `${ownObject}.${name} isn't a readable world setting ` +
                    `(available: ${Object.keys(PHYSICS_WORLD_SETTINGS[dim]).join(", ")})`);
            }
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
            this.needs.physics = Math.max(this.needs.physics, 1) as Access;
            return { code: `purrPhysics.${name}`, type: settingType };
        }
        if (ownObject === "Vec2" || ownObject === "Vec3" || ownObject === "Quat") {
            const constant = VECTOR_CONSTANTS[`${ownObject}.${name}`];
            if (!constant) throw this.refuse("PTS0002", node.name, `${ownObject}.${name} isn't a value: call it`);
            return { code: constant, type: ownObject === "Vec2" ? VEC2 : ownObject === "Vec3" ? VEC3 : QUAT };
        }
        if (ts.isIdentifier(object) && object.text === "Math" && !this.find("Math")) {
            if (name === "PI") return { code: "Math.PI", type: FLOAT };
            if (name === "E") return { code: "Math.E", type: FLOAT };
            throw this.refuse("PTS0002", node, `Math.${name} isn't built in simulated code`);
        }
        const statics = this.staticsAt(object);
        if (statics) {
            const found = this.tree.staticField(name, statics);
            if (!found) {
                throw this.refuse("PTS0002", node.name, `${statics.name} has no static field ${name} of the match's` +
                    (this.tree.method(name, statics, true) ? ": call its method" : ""));
            }
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
            this.needs.static(found.owner, 1);
            return { code: `purr${found.owner.name}Statics.${found.field.purr}`, type: found.field.type };
        }
        if ((name === "parent" || localPose(name)) && this.ownReceiver(object)) {
            return this.hierarchyRead({ code: this.self(), type: { k: "entity", of: this.owner } }, name, object, true);
        }
        // Component parameter read: body.position, crate.hp, box.sensor
        if (ts.isIdentifier(object)) {
            const local = this.find(object.text);
            if (local?.componentParam) {
                if (local.componentParam.kind === "animator") {
                    this.classes.usesAnimator = true;
                    this.needs.param(local.componentParam.tsName, 1);
                    if (name === "speed") return { code: `${local.purr}.speed`, type: FLOAT };
                    if (name === "applyRootMotion") return { code: `${local.purr}.applyRootMotion`, type: BOOL };
                    if (name === "layerCount") return { code: `${local.purr}.controller.layers.count`, type: INT };
                    if (name === "parameterCount") return { code: `${local.purr}.controller.parameters.count`, type: INT };
                    if (name === "isInitialized") return { code: "true", type: BOOL };
                    throw this.refuse("PTS0002", node.name, `PurrAnimator has no property ${name} in simulated code`);
                }
                if (local.componentParam.kind === "physics" && local.type.k === "physicsComp") {
                    if (local.type.name === "CharacterController" && name === "isGrounded") {
                        this.needs.param(local.componentParam.tsName, 1);
                        return { code: `((${local.purr}.collisionFlags & 4) != 0)`, type: BOOL };
                    }
                    const spec = physicsComponentSpec(local.type.dim, local.type.name);
                    const field = spec?.fields[name];
                    if (!field) {
                        throw this.refuse("PTS0002", node.name,
                            `Physics${local.type.dim}D.${local.type.name} has no field ${name}`);
                    }
                    if (field.target === "self") {
                        this.needs.param(local.componentParam.tsName, 1);
                        return { code: `${local.purr}.${field.purr}`, type: field.type };
                    }
                    if (field.target === "capsule") {
                        if (this.capsuleParamName) {
                            this.needs.param(this.capsuleParamName, 1);
                            return { code: `${this.purrName(this.capsuleParamName)}.${field.purr}`, type: field.type };
                        }
                        this.needs.capsule = Math.max(this.needs.capsule, 1) as Access;
                        return { code: `purrCapsule.${field.purr}`, type: field.type };
                    }
                    this.needs.world = Math.max(this.needs.world, 1) as Access;
                    const comp = field.target === "filter" ? "CollisionFilter" : "BodySettings";
                    const expr = `purrWorld.Get<${comp}>(${this.self()}).${field.purr}`;
                    return { code: field.asLong ? `int(${expr})` : expr, type: field.type };
                }
                if (local.componentParam.kind === "simulated" && local.type.k === "entity" && local.type.of) {
                    const cls = local.type.of;
                    if (name === "position" || name === "rotation") return this.selfPoseRead(name);
                    if (name === "owner") {
                        this.needs.world = Math.max(this.needs.world, 1) as Access;
                        return { code: `purrWorld.Get<Owner>(${this.self()}).player`, type: PLAYER };
                    }
                    const { field, owner } = this.readableField(cls, name, node);
                    if (owner === cls) {
                        this.needs.param(local.componentParam.tsName, 1);
                        return { code: `${local.purr}.${field.purr}`, type: field.type };
                    }
                    this.needs.world = Math.max(this.needs.world, 1) as Access;
                    return { code: `purrWorld.Get<${owner.name}>(${this.self()}).${field.purr}`, type: field.type };
                }
            }
        }
        if (object.kind === ts.SyntaxKind.ThisKeyword && !this.method.isStatic) {
            const cls = this.method.owner;
            if (this.isInput) {
                const field = cls.fields.find(f => f.name === name);
                if (!field) throw this.refuse("PTS0002", node.name, `${cls.name} has no field ${name}`);
                return { code: field.purr, type: field.type };
            }
            if (name === "position" || name === "rotation") {
                return this.selfPoseRead(name);
            }
            if (name === "owner") {
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                return { code: `purrWorld.Get<Owner>(${this.self()}).player`, type: PLAYER };
            }
            const { field, owner } = this.readableField(cls, name, node);
            this.need(owner, 1);
            return { code: `${this.componentName(owner)}.${field.purr}`, type: field.type };
        }
        const value = this.expression(object);
        if ((name === "parent" || localPose(name)) && (value.type.k === "entity" || value.type.k === "defined")) {
            return this.hierarchyRead(value, name, object, false);
        }
        switch (value.type.k) {
        case "text":
            if (name === "length") return { code: `${value.code}.length`, type: INT };
            break;
        case "list":
            if (name === "length") return { code: `${value.code}.count`, type: INT };
            break;
        case "map": case "set":
            if (name === "size") return { code: `${value.code}.count`, type: INT };
            break;
        case "vec2": case "vec3":
            if (["x", "y", "z"].includes(name)) return { code: `${value.code}.${name}`, type: FLOAT };
            break;
        case "quat":
            if (["x", "y", "z", "w"].includes(name)) return { code: `${value.code}.value.${name}`, type: FLOAT };
            break;
        case "event": {
            const of = value.type.of;
            if (of) {
                const field = of.fields.find(f => f.name === name);
                if (field) return { code: `${value.code}.${field.purr}`, type: field.type };
            } else if (value.type.physics) {
                const fields = physicsEventFields(value.type.physics, value.type.name);
                const fieldSpec = fields?.[name];
                if (fieldSpec) return { code: `${value.code}.${fieldSpec.purr}`, type: fieldSpec.type };
            } else if (name === "player") return { code: `${value.code}.player`, type: PLAYER };
            break;
        }
        case "rayHit": {
            const dim = value.type.dim;
            if (name === "entity" || name === "part") return { code: `${value.code}.${name}`, type: { k: "entity", of: null } };
            if (name === "point" || name === "normal") return { code: `${value.code}.${name}`, type: dim === 3 ? VEC3 : VEC2 };
            if (name === "fraction") return { code: `${value.code}.fraction`, type: FLOAT };
            break;
        }
        case "physicsComp": {
            if (value.type.name === "CharacterController" && name === "isGrounded") {
                return { code: `((${value.code}.collisionFlags & 4) != 0)`, type: BOOL };
            }
            const spec = physicsComponentSpec(value.type.dim, value.type.name);
            const field = spec?.fields[name];
            if (!field) break;
            if (field.target === "self") return { code: `${value.code}.${field.purr}`, type: field.type };
            if (value.ownerEntity) {
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                const comp = field.target === "capsule" ? "Capsule"
                    : field.target === "filter" ? "CollisionFilter" : "BodySettings";
                const expr = `purrWorld.Get<${comp}>(${value.ownerEntity}).${field.purr}`;
                return { code: field.asLong ? `int(${expr})` : expr, type: field.type };
            }
            break;
        }
        case "defined": {
            const ent = value.type.of;
            const slot = ent.slots.find(s => s.key === name);
            if (slot) {
                if (slot.kind === "simulated") {
                    return { code: `Entity<${slot.cls.name}>(${value.code})`, type: { k: "entity", of: slot.cls } };
                }
                if (slot.kind === "animator") {
                    this.classes.usesAnimator = true;
                    this.needs.world = Math.max(this.needs.world, 1) as Access;
                    return { code: `purrWorld.Get<Animator.Animated>(${value.code})`, type: ANIMATOR, ownerEntity: value.code };
                }
                if (slot.tsName !== "TilemapCollider") {
                    this.needs.world = Math.max(this.needs.world, 1) as Access;
                    return {
                        code: `purrWorld.Get<${slot.purr}>(${value.code})`,
                        type: { k: "physicsComp", dim: slot.dim, name: slot.tsName, purr: slot.purr },
                        ownerEntity: value.code,
                    };
                }
            }
            if (name === "position" || name === "rotation") {
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                if (ent.hasBody && ent.physics === 3) {
                    return { code: `purrWorld.Get<Body>(${value.code}).${name}`, type: name === "position" ? VEC3 : QUAT };
                }
                if (ent.hasBody && ent.physics === 2 && name === "position") {
                    return { code: `float3(purrWorld.Get<Body>(${value.code}).position.x, purrWorld.Get<Body>(${value.code}).position.y, 0.0)`, type: VEC3 };
                }
                return this.otherPose(value.code, name);
            }
            if (name === "owner") {
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                return { code: `purrWorld.Get<Owner>(${value.code}).player`, type: PLAYER };
            }
            if (name === "alive") {
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                return { code: `purrWorld.Has<${ent.name}>(${value.code})`, type: BOOL };
            }
            break;
        }
        case "input": {
            const field = value.type.of.fields.find(f => f.name === name);
            if (field) return { code: `${value.code}.${field.purr}`, type: field.type };
            break;
        }
        case "devices": {
            // The devices are Purr's own, member for member: their type is TypeScript's
            const type = this.checker.getTypeAtLocation(node);
            const leaf = type.flags & (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral) ? BOOL
                : type.flags & ts.TypeFlags.Number ? FLOAT
                : ownName(this.checker, type.getSymbol()) === "Vec2" ? VEC2 : { k: "devices" } as PType;
            return { code: `${value.code}.${name}`, type: leaf };
        }
        case "int3":
            if (name === "x" || name === "y" || name === "z") return { code: `${value.code}.${name}`, type: INT };
            break;
        case "shared": {
            const field = this.classes.shared.fields.get(value.type.name + "." + name);
            if (field) return { code: value.code + "." + name, type: field };
            break;
        }
        case "geoMesh":
            this.classes.usesGeometry = true;
            if (name === "vertices") return { code: `${value.code}.vertices`, type: { k: "list", of: VEC3 } };
            if (name === "normals") return { code: `${value.code}.normals`, type: { k: "list", of: VEC3 } };
            if (name === "uvs") return { code: `${value.code}.uvs`, type: { k: "list", of: VEC2 } };
            if (name === "indices") return { code: `${value.code}.indices`, type: { k: "list", of: INT } };
            break;
        case "geoBounds":
            this.classes.usesGeometry = true;
            if (name === "min" || name === "max") return { code: `${value.code}.${name}`, type: VEC3 };
            if (name === "empty") return { code: `${value.code}.empty`, type: BOOL };
            break;
        case "navMesh":
            this.classes.usesNavigation = true;
            if (name === "vertices") return { code: `${value.code}.vertices`, type: { k: "list", of: VEC3 } };
            if (name === "indices") return { code: `${value.code}.indices`, type: { k: "list", of: INT } };
            if (name === "areas") return { code: `${value.code}.areas`, type: { k: "list", of: INT } };
            if (name === "costs") return { code: `${value.code}.costs`, type: { k: "list", of: FLOAT } };
            if (name === "built") return { code: `${value.code}.built`, type: BOOL };
            break;
        case "navPath":
            this.classes.usesNavigation = true;
            if (name === "status") return { code: `${value.code}.status`, type: NAV_PATH_STATUS };
            if (name === "corners") return { code: `${value.code}.corners`, type: { k: "list", of: VEC3 } };
            break;
        case "navHit":
            this.classes.usesNavigation = true;
            if (name === "hit") return { code: `${value.code}.hit`, type: BOOL };
            if (name === "point") return { code: `${value.code}.point`, type: VEC3 };
            break;
        case "navNearest":
            this.classes.usesNavigation = true;
            if (name === "found") return { code: `${value.code}.found`, type: BOOL };
            if (name === "triangle") return { code: `${value.code}.triangle`, type: INT };
            if (name === "point") return { code: `${value.code}.point`, type: VEC3 };
            break;
        case "animator":
            this.classes.usesAnimator = true;
            if (name === "speed") return { code: `${value.code}.speed`, type: FLOAT };
            if (name === "applyRootMotion") return { code: `${value.code}.applyRootMotion`, type: BOOL };
            if (name === "layerCount") return { code: `${value.code}.controller.layers.count`, type: INT };
            if (name === "parameterCount") return { code: `${value.code}.controller.parameters.count`, type: INT };
            if (name === "isInitialized") return { code: "true", type: BOOL };
            break;
        case "animStateInfo":
            this.classes.usesAnimator = true;
            if (name === "fullPathHash" || name === "shortNameHash" || name === "tagHash") return { code: `${value.code}.${name}`, type: INT };
            if (name === "normalizedTime" || name === "length" || name === "speed" || name === "speedMultiplier") return { code: `${value.code}.${name}`, type: FLOAT };
            if (name === "loop") return { code: `${value.code}.loop`, type: BOOL };
            break;
        case "animTransitionInfo":
            this.classes.usesAnimator = true;
            if (name === "userNameHash") return { code: `${value.code}.nameHash`, type: INT };
            if (name === "normalizedTime") return { code: `${value.code}.normalizedTime`, type: FLOAT };
            if (name === "anyState") return { code: `${value.code}.anyState`, type: BOOL };
            break;
        case "chunk":
            this.classes.usesChunks = true;
            if (name === "at") return { code: `${value.code}.at`, type: INT3 };
            if (name === "dimension") return { code: `${value.code}.dimension`, type: INT };
            if (name === "group") return { code: `${value.code}.group`, type: VISIBILITY_GROUP };
            if (name === "audience") return { code: `${value.code}.audience`, type: AUDIENCE };
            if (name === "seen") return { code: `${value.code}.seen`, type: INT };
            if (name === "unloading") return { code: `${value.code}.unloading`, type: BOOL };
            if (name === "center") {
                this.needs.chunksStreaming = Math.max(this.needs.chunksStreaming, 1) as Access;
                return { code: `((float3(${value.code}.at) + float3(0.5)) * purrChunksStreaming.size)`, type: VEC3 };
            }
            if (name === "key") {
                this.ctx.support.add("purrChunkKey");
                return { code: `purrChunkKey(${value.code})`, type: TEXT };
            }
            break;
        case "entity": {
            const cls = value.type.of ?? this.narrowedAny(object);
            if (!cls) {
                if (name === "alive") {
                    throw this.refuse("PTS0002", node.name, "alive requires a typed Simulated or defineEntity reference in simulated code " +
                        "(narrow with `x instanceof MyClass`, or for a joint track state in a field or `@on(Physics3D.JointBroke)`)");
                }
                break;
            }
            if (name === "position" || name === "rotation") {
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                if (this.classes.bodyDimFor(cls) === 3) {
                    return { code: `purrWorld.Get<Body>(${value.code}).${name}`, type: name === "position" ? VEC3 : QUAT };
                }
                return this.otherPose(value.code, name);
            }
            if (name === "owner") {
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                return { code: `purrWorld.Get<Owner>(${value.code}).player`, type: PLAYER };
            }
            if (name === "alive") {
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                return { code: `purrWorld.Has<${cls.name}>(${value.code})`, type: BOOL };
            }
            // Where TypeScript knows it's a class under the reference's (x instanceof Harvester), that class's
            const { field, owner } = this.readableField(this.narrowed(object, cls), name, node);
            if (value.row) {
                const rowClass = value.row.cls;
                if (owner === rowClass) {
                    // A loop's entity: read from its row
                    this.needs.queries.set(rowClass, true);
                    return { code: `${value.row.name}.purr${rowClass.name}.${field.purr}`, type: field.type };
                }
                if (this.tree.isUnder(rowClass, owner)) {
                    throw this.refuse("PTS0002", node, `${name} is ${owner.name}'s, a class above ${rowClass.name}, and a ` +
                        `loop over ${rowClass.name}.findAll() reads ${rowClass.name}'s own fields: loop over ` +
                        `${owner.name}.findAll(), which goes through every ${rowClass.name} too (instanceof ` +
                        `${rowClass.name} says which)`);
                }
            }
            this.needs.world = Math.max(this.needs.world, 1) as Access;
            const casted = value.type.of ? this.cast(value.code, value.type.of, owner) : `Entity<${owner.name}>(${value.code})`;
            return { code: `purrWorld.Get<${owner.name}>(${casted}).${field.purr}`, type: field.type };
        }
        default: break;
        }
        throw this.refuse("PTS0002", node.name, `${spoken(value.type)} has no ${name} in simulated code`);
    }

    private readableField(cls: SimClass, name: string, node: ts.Node) {
        const found = this.tree.field(name, cls);
        if (found) return found;
        if (this.tree.isLocal(name, cls)) {
            throw this.refuse("PTS0002", node, `${cls.name}'s ${name} is @local, this machine's, which the match ` +
                "never sees: read it in a @view method");
        }
        if (name === "isOwner") {
            throw this.refuse("PTS0002", node, "isOwner is the page's (is this machine's player the owner): the match " +
                "compares owners (this.owner === sender)");
        }
        throw this.refuse("PTS0002", node, `${cls.name} has no field ${name} of the match's` +
            (this.tree.method(name, cls) ? ": call its method" : ""));
    }

    /** The class whose statics `node` reaches: `Runner`, or `this` in a static method. */
    private staticsAt(node: ts.Expression): SimClass | undefined {
        if (node.kind === ts.SyntaxKind.ThisKeyword) return this.method.isStatic ? this.method.owner : undefined;
        if (!ts.isIdentifier(node) || this.find(node.text)) return undefined;
        return this.classAt(node);
    }

    private classAt(node: ts.Expression): SimClass | undefined {
        if (node.kind === ts.SyntaxKind.ThisKeyword) return this.method.isStatic ? this.method.owner : undefined;
        if (!ts.isIdentifier(node) || this.find(node.text)) return undefined;
        const cls = this.classes.classOf(this.checker.getSymbolAtLocation(node));
        return cls?.kind === "simulated" ? cls : undefined;
    }

    private entityAt(node: ts.Expression): SimEntity | undefined {
        if (!ts.isIdentifier(node) || this.find(node.text)) return undefined;
        return this.classes.entityOf(this.checker.getSymbolAtLocation(node));
    }

    private call(node: ts.CallExpression): Value {
        const callee = node.expression;
        const shared = this.classes.shared;
        if (shared.helpers.size) {
            const helper = shared.helpers.get(shared.name(this.checker, this.checker.getSymbolAtLocation(callee)));
            if (helper) {
                const args = this.args(node, [helper.required, helper.params.length]);
                const values = args.map((a, i) => this.typed(a, helper.params[i]!));
                return { code: helper.name + "(" + values.join(", ") + ")", type: helper.result };
            }
        }
        if (ts.isPropertyAccessExpression(callee)) {
            const name = callee.name.text;
            const object = skipOuter(callee.expression);
            if (ts.isIdentifier(object) && object.text === "Math" && !this.find("Math")) return this.math(name, node);
            const own = ts.isIdentifier(object) ? ownName(this.checker, this.checker.getSymbolAtLocation(object)) : undefined;
            if (own === "Quat") return this.quatStatic(name, node);
            if (own === "Match") {
                if (name === "send") return this.sendEvent(node, null);
                if (name === "wait" || name === "nextTick") {
                    throw this.refuse("PTS0002", node, `Match.${name}(...) is awaited in an async method: await Match.${name}(${name === "wait" ? "seconds" : ""})`);
                }
                throw this.refuse("PTS0002", callee.name, `Match has no method ${name}: use Match.send, Match.wait or Match.nextTick`);
            }
            if (own === "Session") {
                throw this.refuse("PTS0003", node, `Session.${name}(...) is this machine's, outside the match: call ` +
                    "Session from page code, View(() => ...), an @on(T) @local method, or a @view method");
            }
            if (own === "Physics3D" || own === "Physics2D") {
                const dim: PhysicsDim = own === "Physics3D" ? 3 : 2;
                if (jointSpec(dim, name)) return this.physicsJoint(dim, name, node);
                return this.physicsQuery(dim, name, node);
            }
            if (own === "PurrMeshCollider") return this.meshColliderCall(name, node);
            if (own === "Chunks") return this.chunksCall(name, node);
            if (own === "Audience") return this.audienceStaticCall(name, node);
            if (own === "Visibility") return this.visibilityCall(name, node);
            if (ts.isPropertyAccessExpression(object) && name === "fromMesh"
                && ownName(this.checker, this.checker.getSymbolAtLocation(object)) === "Navigation.NavMesh") {
                if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
                const [meshArg] = this.args(node, 1);
                this.classes.usesNavigation = true;
                this.classes.usesGeometry = true;
                this.support.add("purrNavFromMesh");
                return { code: `purrNavFromMesh(${this.typed(meshArg!, GEO_MESH)})`, type: NAV_MESH };
            }
            if (own === "PurrAnimator") {
                if (name === "stringToHash") {
                    const [arg] = this.args(node, 1);
                    const literal = textOf(arg!);
                    if (literal === null) {
                        throw this.refuse("PTS0002", arg!, "PurrAnimator.stringToHash takes a string literal (PurrAnimator.stringToHash(\"Punch\"))");
                    }
                    this.classes.usesAnimator = true;
                    return { code: intText(animatorHash(literal)), type: INT };
                }
                throw this.refuse("PTS0002", callee.name, `PurrAnimator has static method stringToHash, not ${name}`);
            }
            if (ts.isPropertyAccessExpression(object) && (name === "run" || name === "reset")) {
                const btCls = this.staticsAt(object.expression);
                const bt = btCls?.behaviorTrees.find(b => b.name === object.name.text);
                if (bt) return this.behaviorTreeCall(bt, name, node);
            }
            const event = this.eventAt(object);
            if (event) {
                throw this.refuse("PTS0002", node, `send a match event with Match.send: Match.send(${event.name}, { ... })`);
            }
            const definedEnt = this.entityAt(object);
            if (definedEnt) {
                if (name === "spawn") return this.spawnEntity(definedEnt, node);
                if (name === "findAll") {
                    throw this.refuse("PTS0002", node, `${definedEnt.name}.findAll() is gone through by a for ... of ` +
                        `(for (const one of ${definedEnt.name}.findAll())); keeping it isn't built yet`);
                }
                throw this.refuse("PTS0002", callee.name, `${definedEnt.name} is a defined entity: call ${definedEnt.name}.spawn(...) or ${definedEnt.name}.findAll()`);
            }
            const cls = this.classAt(object);
            if (cls) {
                if (name === "spawn") return this.spawn(cls, node);
                if (name === "findAll") {
                    throw this.refuse("PTS0002", node, `${cls.name}.findAll() is gone through by a for ... of ` +
                        `(for (const one of ${cls.name}.findAll())); keeping it isn't built yet`);
                }
                // A static is its declaring class's: Harvester.make(), where Unit declares it, is Unit's
                const method = this.tree.method(name, cls, true);
                if (method) return this.helperCall(this.tree.variant(method, method.owner, "function"), node, "static");
                throw this.refuse("PTS0002", callee.name, `${cls.name} has no static method ${name} simulated code calls`);
            }
            // Component parameter methods: crate.destroy(), controller.move(...), controller.simpleMove(...), anim.setTrigger(...)
            if (ts.isIdentifier(object)) {
                const local = this.find(object.text);
                if (local?.componentParam?.kind === "animator") {
                    return this.animatorMethod(local.purr, local.componentParam.tsName, name, node);
                }
                if (local?.componentParam?.kind === "physics" && local.type.k === "physicsComp" && local.type.name === "CharacterController") {
                    if (name === "move" || name === "simpleMove") {
                        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
                        const [vecExpr] = this.args(node, 1);
                        const vec = this.typed(vecExpr!, VEC3);
                        this.needs.physics = Math.max(this.needs.physics, 1) as Access;
                        this.needs.time = true;
                        this.needs.param(local.componentParam.tsName, 2);
                        let bodyCode: string;
                        if (this.bodyParamName) {
                            this.needs.param(this.bodyParamName, 2);
                            bodyCode = this.purrName(this.bodyParamName);
                        } else {
                            this.needs.body = 2;
                            bodyCode = "purrBody";
                        }
                        let capCode: string;
                        if (this.capsuleParamName) {
                            this.needs.param(this.capsuleParamName, 1);
                            capCode = this.purrName(this.capsuleParamName);
                        } else {
                            this.needs.capsule = Math.max(this.needs.capsule, 1) as Access;
                            capCode = "purrCapsule";
                        }
                        const fn = name === "move" ? "purrMoveCharacter" : "purrSimpleMoveCharacter";
                        this.support.add(fn);
                        return {
                            code: `${fn}(purrPhysics, ${bodyCode}, ${local.purr}, ${capCode}, ${vec}, purrTime.dt)`,
                            type: name === "move" ? INT : BOOL,
                        };
                    }
                    throw this.refuse("PTS0002", callee.name,
                        `Physics3D.CharacterController has move(motion) and simpleMove(speed), not ${name}`);
                }
                if (local?.componentParam?.kind === "simulated") {
                    if (name === "destroy") {
                        this.args(node, 0);
                        return { code: `${this.self()}.Destroy()`, type: VOID };
                    }
                    if (name === "snap") {
                        this.args(node, 0);
                        return { code: `${this.self()}.Snap()`, type: VOID };
                    }
                    if (name === "send") return this.sendEvent(node, this.self());
                    if (name === "giveOwnership") return this.ownershipCall(this.self(), node, true);
                    if (name === "removeOwnership") return this.ownershipCall(this.self(), node, false);
                }
            }
            if (name === "setParent" && !this.isInput) {
                const child = this.ownReceiver(object)
                    ? { code: this.self(), type: { k: "entity" as const, of: this.owner } }
                    : this.expression(object);
                this.requireTransform(child.type, object);
                const [parent, stays] = this.args(node, [1, 2]);
                const up = this.parentArgument(parent!);
                const keep = stays ? this.typed(stays, BOOL) : "true";
                if (keep === "true") this.checkLocalWrites(node, object, parent!);
                return { code: `${child.code}.SetParent(${up}${keep === "true" ? "" : ", " + keep})`, type: VOID };
            }
            if (object.kind === ts.SyntaxKind.SuperKeyword && !this.isInput) return this.superCall(name, node);
            if (object.kind === ts.SyntaxKind.ThisKeyword && !this.method.isStatic && !this.isInput) {
                if (name === "destroy") {
                    this.args(node, 0);
                    return { code: `${this.self()}.Destroy()`, type: VOID };
                }
                if (name === "snap") {
                    this.args(node, 0);
                    return { code: `${this.self()}.Snap()`, type: VOID };
                }
                if (name === "send") return this.sendEvent(node, this.self());
                if (name === "giveOwnership") return this.ownershipCall(this.self(), node, true);
                if (name === "removeOwnership") return this.ownershipCall(this.self(), node, false);
                // The body the class it's compiled for runs: its own override, or the nearest above it
                const method = this.tree.method(name, this.runsFor);
                if (method) return this.helperCall(this.tree.variant(method, this.runsFor, "function"), node, "this");
            }
            const value = this.expression(object);
            if (isVector(value.type) || value.type.k === "quat") return this.vectorMethod(value, name, node);
            if (value.type.k === "text") return this.textMethod(value, name, node);
            if (value.type.k === "geoMesh") return this.geoMeshMethod(value, name, node);
            if (value.type.k === "geoBounds") return this.geoBoundsMethod(value, name, node);
            if (value.type.k === "navMesh") return this.navMeshMethod(value, name, node);
            if (value.type.k === "audience") return this.audienceMethod(value, name, node);
            if (value.type.k === "animStateInfo") return this.animStateMethod(value, name, node);
            if (value.type.k === "animTransitionInfo") return this.animTransitionMethod(value, name, node);
            if (value.type.k === "list") return this.listMethod(value, name, node);
            if (value.type.k === "map") return this.mapMethod(value, name, node, object);
            if (value.type.k === "set") return this.setMethod(value, name, node, object);
            if (isNumber(value.type) && name === "toFixed") {
                this.args(node, 1);
                const digits = node.arguments[0]!;
                const n = ts.isNumericLiteral(digits) ? Number(digits.text) : NaN;
                if (!Number.isInteger(n) || n < 0 || n > 9) {
                    throw this.refuse("PTS0002", digits, "toFixed takes how many decimals as a number written there, 0 to 9");
                }
                return { code: `$"{(${this.operand(value, FLOAT, object)}):F${n}}"`, type: TEXT };
            }
            if ((isNumber(value.type) || value.type.k === "bool") && name === "toString") {
                this.args(node, 0);
                return { code: `("" + (${this.operand(value, value.type, object)}))`, type: TEXT };
            }
            if (value.type.k === "defined") {
                if (name === "destroy") {
                    this.args(node, 0);
                    return { code: `${value.code}.Destroy()`, type: VOID };
                }
                if (name === "snap") {
                    this.args(node, 0);
                    return { code: `${value.code}.Snap()`, type: VOID };
                }
                if (name === "send") return this.sendEvent(node, value.code);
                if (name === "giveOwnership") return this.ownershipCall(value.code, node, true);
                if (name === "removeOwnership") return this.ownershipCall(value.code, node, false);
                throw this.refuse("PTS0002", callee.name, `${value.type.of.name} has destroy, snap, send, giveOwnership and removeOwnership; call component methods on its slot (e.g. item.crate.method())`);
            }
            if (value.type.k === "entity") {
                if (name === "destroy") {
                    this.args(node, 0);
                    return { code: `${value.code}.Destroy()`, type: VOID };
                }
                if (name === "snap") {
                    this.args(node, 0);
                    return { code: `${value.code}.Snap()`, type: VOID };
                }
                if (name === "send") return this.sendEvent(node, value.code);
                if (name === "giveOwnership") return this.ownershipCall(value.code, node, true);
                if (name === "removeOwnership") return this.ownershipCall(value.code, node, false);
                const of = value.type.of ?? this.narrowedAny(object);
                const cls = of ? this.narrowed(object, of) : null;
                if (cls && this.tree.method(name, cls)) {
                    const typedEntity: Value = value.type.of ? value : { ...value, code: `Entity<${cls.name}>(${value.code})`, type: { k: "entity", of: cls } };
                    return this.otherCall(cls, name, node, typedEntity, object);
                }
                throw this.refuse("PTS0002", callee.name, cls
                    ? `${cls.name} has no method ${name} simulated code calls`
                    : `${object.getText()} is an entity of any class, which has destroy, send, giveOwnership and ` +
                      "removeOwnership alone: give it a class (Ball | null) to call that class's methods");
            }
        }
        if (ts.isIdentifier(callee) && callee.text === "String" && !this.find("String")) {
            this.args(node, 1);
            return { code: `("" + (${this.asText(node.arguments[0]!)}))`, type: TEXT };
        }
        const symbol = this.checker.getSymbolAtLocation(callee);
        const declared = symbol?.declarations?.[0]?.getSourceFile().fileName ?? "";
        const where = /[\\/]node_modules[\\/]typescript|[\\/]lib\.[\w.]*d\.ts$/.test(declared) ? "the browser's or JavaScript's"
            : /[\\/]three[\\/]/.test(declared) ? "Three.js's" : "the page's";
        throw this.refuse("PTS0003", node, `${callee.getText()} is ${where}, outside the match: simulated code calls ` +
            "its class's methods, Math's, Vec2's, Vec3's and Quat's, spawn, findAll and destroy. Put what only this " +
            "machine shows in View(() => ...), an @on(T) @local method, or a @view method");
    }

    /** `target.giveOwnership(player)` -> `target.Add(Owner { player = p })`; `target.removeOwnership()` -> `target.Remove(Owner)`. */
    private ownershipCall(target: string, node: ts.CallExpression, give: boolean): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        if (give) {
            const [player] = this.args(node, 1);
            return { code: `${target}.Add(Owner { player = ${this.typed(player!, PLAYER)} })`, type: VOID };
        }
        this.args(node, 0);
        return { code: `${target}.Remove(Owner)`, type: VOID };
    }

    /** The event class `node` names, or undefined. */
    private eventAt(node: ts.Expression): SimClass | undefined {
        if (!ts.isIdentifier(node) || this.find(node.text)) return undefined;
        const cls = this.classes.classOf(this.checker.getSymbolAtLocation(node));
        return cls?.kind === "event" ? cls : undefined;
    }

    /** `Match.send(Hit, { ... })` to the whole match (target null), `target.send(Hit, { ... })` to an entity. */
    private sendEvent(node: ts.CallExpression, target: string | null): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        const args = this.args(node, [1, 2]);
        const named = this.eventAt(args[0]!);
        if (!named) {
            throw this.refuse("PTS0002", args[0] ?? node, target === null
                ? "Match.send takes the event's class first: Match.send(Round, { number: 2 })"
                : "send takes the event's class first: target.send(Hit, { damage: 2 })");
        }
        const given = args[1];
        const fields: string[] = [];
        if (given) {
            if (!ts.isObjectLiteralExpression(given)) {
                throw this.refuse("PTS0002", given, `an event is sent with its fields as an object written there ` +
                    `({ ${named.fields[0]?.name ?? "damage"}: 2 })`);
            }
            for (const p of given.properties) {
                if ((!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) || !ts.isIdentifier(p.name)) {
                    throw this.refuse("PTS0002", p, "an event's object names each field (damage: 2)");
                }
                const field = named.fields.find(f => f.name === (p.name as ts.Identifier).text);
                if (!field) throw this.refuse("PTS0002", p.name, `${named.name} has no field ${p.name.text}`);
                fields.push(`${field.purr} = ${this.typed(ts.isPropertyAssignment(p) ? p.initializer : p.name, field.type)}`);
            }
        }
        const value = fields.length ? `${named.name} { ${fields.join(", ")} }` : `${named.name} { }`;
        return { code: target === null ? `Send(${value})` : `${target}.Send(${value})`, type: VOID };
    }

    private args(node: ts.CallExpression | ts.NewExpression, count: number | [number, number]): readonly ts.Expression[] {
        const given = node.arguments ?? ts.factory.createNodeArray<ts.Expression>();
        const [least, most] = typeof count === "number" ? [count, count] : count;
        if (given.length < least || given.length > most) {
            throw this.refuse("PTS0002", node, `${node.expression.getText()} takes ${least === most ? least : `${least} to ${most}`} ` +
                `value${most === 1 ? "" : "s"}`);
        }
        for (const a of given) {
            if (ts.isSpreadElement(a)) throw this.refuse("PTS0002", a, "a spread isn't built in simulated code");
        }
        return given;
    }

    private math(name: string, node: ts.CallExpression): Value {
        if (name === "round") {
            // JavaScript's round goes up at a half, where Purr's goes to even: floor(x + 0.5) is JavaScript's
            const [a] = this.args(node, 1);
            const x = this.numeric(a!, FLOAT);
            return { code: `Math.Floor(${this.operand(x, FLOAT, a!)} + 0.5)`, type: FLOAT, rounded: true };
        }
        if (name === "random") {
            // The match's own: the same on every machine, from the match's seed, the tick, the entity and the method
            this.args(node, 0);
            return { code: "Random.NextFloat()", type: FLOAT };
        }
        const fn = MATH[name];
        if (!fn) throw this.refuse("PTS0002", node, `Math.${name} isn't built in simulated code`);
        const args = this.args(node, fn.args).map(a => this.numeric(a));
        const allInt = args.every(a => a.type.k === "int");
        const intable = ["abs", "min", "max", "sign"].includes(name);
        const type = allInt && intable ? INT : FLOAT;
        const code = `${fn.purr}(${args.map((a, i) => this.operand(a, type, node.arguments[i]!)).join(", ")})`;
        // Of whole numbers, min, max, abs and sign are whole: an i32 takes them as int(...)
        const whole = intable && args.every(a => a.rounded || a.whole !== undefined || a.type.k === "int");
        if (fn.whole || whole) return { code, type, rounded: type.k === "float" };
        return { code, type };
    }

    private numeric(node: ts.Expression, want?: PType): Value {
        const value = this.expression(node, want);
        if (!isNumber(value.type)) throw this.refuse("PTS0002", node, `this is ${spoken(value.type)}, where a number is`);
        return value;
    }

    private quatStatic(name: string, node: ts.CallExpression): Value {
        switch (name) {
        case "axisAngle": {
            const [axis, angle] = this.args(node, 2);
            return { code: `quaternion.AxisAngle(${this.typed(axis!, VEC3)}, ${this.typed(angle!, FLOAT)})`, type: QUAT };
        }
        case "euler": {
            const [x, y, z] = this.args(node, 3);
            return { code: `quaternion.Euler(${this.typed(x!, FLOAT)}, ${this.typed(y!, FLOAT)}, ${this.typed(z!, FLOAT)})`,
                     type: QUAT };
        }
        case "lookRotation": {
            const [forward, up] = this.args(node, [1, 2]);
            return { code: `quaternion.LookRotation(${this.typed(forward!, VEC3)}, ${up ? this.typed(up, VEC3) : "float3(0, 1, 0)"})`,
                     type: QUAT };
        }
        }
        throw this.refuse("PTS0002", node, `Quat.${name} isn't built in simulated code`);
    }

    private typed(node: ts.Expression, type: PType): string {
        return this.coerce(this.expression(node, type), type, node);
    }

    private vectorMethod(value: Value, name: string, node: ts.CallExpression): Value {
        const type = value.type;
        const v = value.code;
        const one = (t: PType) => this.typed(this.args(node, 1)[0]!, t);
        const oneOp = (t: PType) => {
            const arg = this.args(node, 1)[0]!;
            const s = this.typed(arg, t);
            return ts.isBinaryExpression(arg) || ts.isConditionalExpression(arg) ? `(${s})` : s;
        };
        if (type.k === "quat") {
            switch (name) {
            case "mul": return { code: `(${v} * ${oneOp(QUAT)})`, type: QUAT };
            case "rotate": return { code: `(${v} * ${oneOp(VEC3)})`, type: VEC3 };
            case "inverse": this.args(node, 0); return { code: `Math.Inverse(${v})`, type: QUAT };
            case "forward": this.args(node, 0); return { code: `Math.Forward(${v})`, type: VEC3 };
            case "equals": return { code: `(${v}.value == ${oneOp(QUAT)}.value)`, type: BOOL };
            }
            throw this.refuse("PTS0002", node.expression, `a Quat's ${name} isn't built in simulated code`);
        }
        switch (name) {
        case "add": return { code: `(${v} + ${oneOp(type)})`, type };
        case "sub": return { code: `(${v} - ${oneOp(type)})`, type };
        case "mul": return { code: `(${v} * ${oneOp(type)})`, type };
        case "scale": return { code: `(${v} * ${oneOp(FLOAT)})`, type };
        case "div": return { code: `(${v} / ${oneOp(FLOAT)})`, type };
        case "neg": this.args(node, 0); return { code: `(-${v})`, type };
        case "dot": return { code: `Math.Dot(${v}, ${one(type)})`, type: FLOAT };
        case "length": this.args(node, 0); return { code: `Math.Length(${v})`, type: FLOAT };
        case "lengthSq": this.args(node, 0); return { code: `Math.LengthSq(${v})`, type: FLOAT };
        case "distance": return { code: `Math.Distance(${v}, ${one(type)})`, type: FLOAT };
        case "normalized": this.args(node, 0); return { code: `Math.Normalize(${v})`, type };
        case "equals": return { code: `(${v} == ${oneOp(type)})`, type: BOOL };
        case "lerp": {
            const [to, t] = this.args(node, 2);
            return { code: `Math.Lerp(${v}, ${this.typed(to!, type)}, ${this.typed(t!, FLOAT)})`, type };
        }
        }
        if (type.k === "vec3") {
            if (name === "cross") return { code: `Math.Cross(${v}, ${one(VEC3)})`, type: VEC3 };
            if (name === "moveTowards") {
                const [to, step] = this.args(node, 2);
                return { code: `Math.MoveTowards(${v}, ${this.typed(to!, VEC3)}, ${this.typed(step!, FLOAT)})`, type: VEC3 };
            }
        }
        throw this.refuse("PTS0002", node.expression, `${spoken(type)}'s ${name} isn't built in simulated code`);
    }

    private construct(node: ts.NewExpression, want?: PType): Value {
        const shared = this.classes.shared;
        if (shared.types.size) {
            const name = shared.name(this.checker, this.checker.getSymbolAtLocation(node.expression));
            const type = shared.types.get(name);
            if (type && !shared.enums.has(name)) {
                this.args(node, 0);
                return { code: name + " { }", type };
            }
        }
        if (ts.isIdentifier(node.expression) && !this.find(node.expression.text)) {
            if (node.expression.text === "Map") {
                const args = this.args(node, [0, 1]);
                const fromAst = this.classes.containerFromInit(node, node, false);
                if (fromAst === null) throw new Refused();
                if (args.length === 1) {
                    const copied = this.expression(args[0]!, fromAst ?? want);
                    if (copied.type.k !== "map") {
                        throw this.refuse("PTS0002", args[0]!, `new Map(...) copies a Map, or starts empty with no arguments; add entries with .set(k, v)`);
                    }
                    if (fromAst && !sameType(fromAst, copied.type)) {
                        throw this.refuse("PTS0001", args[0]!, `this is ${spoken(copied.type)}, where ${spoken(fromAst)} is`);
                    }
                    return { code: copied.code, type: fromAst ?? copied.type };
                }
                const type = fromAst ?? (want?.k === "map" ? want : null);
                if (!type || type.k !== "map") {
                    throw this.refuse("PTS0001", node, "say what this Map holds: write new Map<PlayerID, i32>() or give its variable a type");
                }
                return { code: "default", type };
            }
            if (node.expression.text === "Set") {
                const args = this.args(node, [0, 1]);
                const fromAst = this.classes.containerFromInit(node, node, false);
                if (fromAst === null) throw new Refused();
                const type = fromAst?.k === "set" ? fromAst : want?.k === "set" ? want : null;
                if (args.length === 1) {
                    const arg = skipOuter(args[0]!);
                    if (ts.isArrayLiteralExpression(arg)) {
                        if (!type) {
                            throw this.refuse("PTS0001", node, "say what this Set holds: write new Set<i32>([1, 2]) or give its variable a type");
                        }
                        const items = arg.elements.map(e => {
                            if (ts.isSpreadElement(e) || ts.isOmittedExpression(e)) {
                                throw this.refuse("PTS0002", e, "new Set([...]) names each element: add the rest with .add(k)");
                            }
                            return this.coerce(this.expression(e, type.of), type.of, e);
                        });
                        return { code: items.length ? `[${items.join(", ")}]` : "default", type };
                    }
                    const copied = this.expression(args[0]!, type ?? undefined);
                    if (copied.type.k !== "set") {
                        throw this.refuse("PTS0002", args[0]!, "new Set(...) takes an array literal ([1, 2]), another Set to copy, or nothing");
                    }
                    if (type && !sameType(type, copied.type)) {
                        throw this.refuse("PTS0001", args[0]!, `this is ${spoken(copied.type)}, where ${spoken(type)} is`);
                    }
                    return { code: copied.code, type: type ?? copied.type };
                }
                if (!type) {
                    throw this.refuse("PTS0001", node, "say what this Set holds: write new Set<i32>() or give its variable a type");
                }
                return { code: "default", type };
            }
        }
        const ownProp = ts.isPropertyAccessExpression(node.expression)
            ? ownName(this.checker, this.checker.getSymbolAtLocation(node.expression)) : undefined;
        if (ownProp === "Geometry.Mesh") {
            this.args(node, 0);
            this.classes.usesGeometry = true;
            return { code: "Geometry.Mesh { }", type: GEO_MESH };
        }
        if (ownProp === "Geometry.Bounds") {
            this.args(node, 0);
            this.classes.usesGeometry = true;
            return { code: "Geometry.Bounds { }", type: GEO_BOUNDS };
        }
        if (ownProp === "Navigation.NavMesh") {
            this.args(node, 0);
            this.classes.usesNavigation = true;
            return { code: "Navigation.NavMesh { }", type: NAV_MESH };
        }
        const physSpec = physicsComponentFromOwn(ownProp);
        if (physSpec && physSpec.isCollider && physSpec.purr !== "Tilemap") {
            const opts = new Map<string, ts.Expression>();
            const args = node.arguments ?? [];
            if (args.length > 1) throw this.refuse("PTS0002", node, `new Physics${physSpec.dim}D.${physSpec.tsName} takes at most one options object`);
            if (args.length === 1) {
                const obj = skipOuter(args[0]!);
                if (!ts.isObjectLiteralExpression(obj)) throw this.refuse("PTS0002", obj, "collider options must be an object literal");
                for (const p of obj.properties) {
                    if ((!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) || !ts.isIdentifier(p.name)) {
                        throw this.refuse("PTS0002", p, "collider options must be named properties");
                    }
                    opts.set(p.name.text, ts.isPropertyAssignment(p) ? p.initializer : p.name);
                }
            }
            const rendered = this.renderPhysicsComponent(physSpec.dim, physSpec.tsName, physSpec.purr, opts);
            const code = rendered.includes("{") ? rendered : `${rendered} { }`;
            return { code, type: { k: "physicsComp", dim: physSpec.dim, name: physSpec.tsName, purr: physSpec.purr } };
        }
        const own = ts.isIdentifier(node.expression)
            ? ownName(this.checker, this.checker.getSymbolAtLocation(node.expression)) : undefined;
        if (own === "Int3") {
            const args = this.args(node, [0, 3]);
            const values = args.map(a => this.typed(a, INT));
            while (values.length < 3) values.push("0");
            return { code: `int3(${values.join(", ")})`, type: INT3 };
        }
        const parts = own === "Vec2" ? 2 : own === "Vec3" ? 3 : own === "Quat" ? 4 : 0;
        if (!parts) {
            const cls = this.classes.classOf(this.checker.getSymbolAtLocation(node.expression));
            throw this.refuse("PTS0002", node, cls ? `the match makes ${cls.name}'s entities: ${cls.name}.spawn({ ... })`
                : `${node.expression.getText()} is made outside the match: simulated code makes Vec2, Vec3, Quat, Map and Set`);
        }
        const args = this.args(node, [0, parts]);
        if (own === "Quat" && args.length !== 4 && args.length !== 0) {
            throw this.refuse("PTS0002", node, "new Quat takes x, y, z and w, or nothing (Quat.identity)");
        }
        const values = args.map(a => this.typed(a, FLOAT));
        while (values.length < parts) values.push(own === "Quat" && values.length === 3 ? "1" : "0");
        return own === "Quat"
            ? { code: `quaternion(${values.join(", ")})`, type: QUAT }
            : { code: `float${parts}(${values.join(", ")})`, type: parts === 2 ? VEC2 : VEC3 };
    }

    private spawnPose(given: ts.Expression | undefined, physics: boolean) {
        const pose = new Map<string, ts.Expression>();
        if (given && ts.isObjectLiteralExpression(given)) for (const p of given.properties) {
            if ((!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) || !ts.isIdentifier(p.name)) continue;
            const key = p.name.text;
            if (key !== "parent" && !localPose(key) && key !== "position" && key !== "rotation") continue;
            if (physics && (key === "parent" || localPose(key))) {
                throw this.refuse("PTS0012", p, "spawn an entity with a Transform for parenting or local coordinates. A physics Body owns its pose");
            }
            pose.set(key, ts.isPropertyAssignment(p) ? p.initializer : p.name);
        }
        const target = pose.get("parent");
        const parent = target && skipOuter(target).kind !== ts.SyntaxKind.NullKeyword ? target : undefined;
        const world = pose.has("position") || pose.has("rotation");
        if (given && (parent && world && [...pose.keys()].some(localPose)
            || pose.has("position") && pose.has("localPosition") || pose.has("rotation") && pose.has("localRotation"))) {
            throw this.refuse("PTS0002", given, "choose one space for spawn: position and rotation in the world, or localPosition, localRotation and localScale under the parent");
        }
        return { parent, world, position: pose.get("position") ?? pose.get("localPosition"),
            rotation: pose.get("rotation") ?? pose.get("localRotation"), scale: pose.get("localScale") };
    }

    private parentSpawn(spawn: Value, parent: ts.Expression | undefined, world: boolean): Value {
        if (!parent) return spawn;
        const up = this.parentArgument(parent);
        const type = purrType(spawn.type);
        if ((spawn.type.k !== "entity" && spawn.type.k !== "defined") || !spawn.type.of) throw new Error("untyped spawn");
        const fn = "purrParentSpawn_" + spawn.type.of.name;
        this.customSupport.set(fn, [
            `${type} ${fn}(${type} made, Entity parent, bool stays)`,
            "{",
            "    made.SetParent(parent, stays);",
            "    return made;",
            "}",
        ]);
        return { code: `${fn}(${spawn.code}, ${up}, ${world})`, type: spawn.type };
    }

    private spawn(cls: SimClass, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        if (cls.isAbstract) {
            const under = this.tree.subtree(cls).filter(c => !c.isAbstract).map(c => `${c.name}.spawn({ ... })`);
            throw this.refuse("PTS0002", node, `${cls.name} is abstract, so it's never spawned: spawn a class under it` +
                (under.length ? ` (${under.join(", ")})` : " (class Harvester extends " + cls.name + ")"));
        }
        const [given] = this.args(node, [0, 1]);
        // Each field to the class that declares it: Elite { rank = 2 }, Harvester, Unit { hp = 40 }
        const fields = new Map<SimClass, string[]>();
        const { parent, world, position, rotation, scale } = this.spawnPose(given, false);
        let owner: string | null = null;
        let inChunk: string | null = null;
        if (given) {
            if (!ts.isObjectLiteralExpression(given)) {
                throw this.refuse("PTS0002", given, `${cls.name}.spawn takes its fields as an object written there ` +
                    `(${cls.name}.spawn({ speed: 2, position: at }))`);
            }
            for (const p of given.properties) {
                if (!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) {
                    throw this.refuse("PTS0002", p, "spawn's object names each field (speed: 2)");
                }
                if (!ts.isIdentifier(p.name)) throw this.refuse("PTS0002", p.name, "spawn's object names each field");
                const name = p.name.text;
                const value = ts.isPropertyAssignment(p) ? p.initializer : p.name;
                if (name === "position" || name === "rotation" || name === "parent" || localPose(name)) continue;
                if (name === "owner") owner = this.typed(value, PLAYER);
                else if (name === "inChunk") {
                    this.classes.usesChunks = true;
                    inChunk = this.typed(value, CHUNK);
                } else {
                    const found = this.tree.field(name, cls);
                    if (!found) {
                        throw this.refuse("PTS0002", p.name, this.tree.isLocal(name, cls)
                            ? `${name} is @local, this machine's: the match doesn't set it`
                            : `${cls.name} has no field ${name}; spawn sets its fields, position, rotation and owner`);
                    }
                    const list = fields.get(found.owner) ?? [];
                    list.push(`${found.field.purr} = ${this.typed(value, found.field.type)}`);
                    fields.set(found.owner, list);
                }
            }
        }
        const parts: string[] = [];
        for (let at: SimClass | null = cls; at; at = at.base) {
            const list = fields.get(at);
            parts.push(list?.length ? `${at.name} { ${list.join(", ")} }` : at.name);
        }
        const place = [position && `localPosition = ${this.typed(position, VEC3)}`, rotation && `localRotation = ${this.typed(rotation, QUAT)}`,
            scale && `localScale = ${this.typed(scale, VEC3)}`].filter(Boolean);
        parts.push(place.length ? `Transform { ${place.join(", ")} }` : "Transform");
        if (owner && owner !== "default") parts.push(`Owner { player = ${owner} }`);
        if (this.classes.behaviorAgentClasses.has(cls)) parts.push("BehaviorTrees.Agent");
        if (inChunk) parts.push(`Visibility { group = ${inChunk}.group }`);
        return this.parentSpawn({ code: `Spawn(${parts.join(", ")})`, type: { k: "entity", of: cls } }, parent, world);
    }

    // ----------------------------------------------------------------------------------------- defineEntity & physics

    /** `Crate.spawn({ position: ..., crate: { hp: 50 } })` -> `Spawn(...)` (wrapped in `purrAttachParts_Crate` if compound). */
    private spawnEntity(ent: SimEntity, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        const [given] = this.args(node, [0, 1]);
        const { parent, world, position: positionExpr, rotation: rotationExpr, scale } = this.spawnPose(given, ent.hasBody);
        let angleExpr: ts.Expression | null = null;
        let ownerExpr: ts.Expression | null = null;
        let inChunkExpr: ts.Expression | null = null;
        const slotOverrides = new Map<string, Map<string, ts.Expression>>();
        if (given) {
            if (!ts.isObjectLiteralExpression(given)) {
                throw this.refuse("PTS0002", given, `${ent.name}.spawn takes an object literal of overrides`);
            }
            for (const p of given.properties) {
                if ((!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) || !ts.isIdentifier(p.name)) {
                    throw this.refuse("PTS0002", p, `${ent.name}.spawn's overrides must be named properties`);
                }
                const key = p.name.text;
                const val = ts.isPropertyAssignment(p) ? p.initializer : p.name;
                if (key === "position" || key === "rotation" || key === "parent" || localPose(key)) continue;
                if (key === "angle") angleExpr = val;
                else if (key === "owner") ownerExpr = val;
                else if (key === "inChunk") inChunkExpr = val;
                else {
                    const slot = ent.slots.find(s => s.key === key);
                    if (!slot) {
                        throw this.refuse("PTS0002", p.name, `${ent.name} has no slot ${key}; valid slots: ` +
                            `${ent.slots.map(s => s.key).join(", ") || "(none)"}, plus position, rotation, angle, owner, inChunk`);
                    }
                    const obj = skipOuter(val);
                    if (!ts.isObjectLiteralExpression(obj)) {
                        throw this.refuse("PTS0002", val, `${ent.name}.spawn({ ${key}: { ... } }) takes an object literal of field overrides`);
                    }
                    const map = new Map<string, ts.Expression>();
                    for (const sp of obj.properties) {
                        if ((!ts.isPropertyAssignment(sp) && !ts.isShorthandPropertyAssignment(sp)) || !ts.isIdentifier(sp.name)) {
                            throw this.refuse("PTS0002", sp, `overrides for ${key} must be named properties`);
                        }
                        map.set(sp.name.text, ts.isPropertyAssignment(sp) ? sp.initializer : sp.name);
                    }
                    slotOverrides.set(key, map);
                }
            }
        }
        const parts: string[] = [ent.name];
        // 1. Simulated component slots (including their inheritance chains)
        const emittedSim = new Set<SimClass>();
        for (const slot of ent.slots) {
            if (slot.kind !== "simulated") continue;
            const overrides = slotOverrides.get(slot.key);
            const fields = new Map<SimClass, string[]>();
            if (overrides) {
                for (const [fName, fVal] of overrides) {
                    const found = this.tree.field(fName, slot.cls);
                    if (!found) {
                        throw this.refuse("PTS0002", fVal, `${slot.cls.name} has no field ${fName}`);
                    }
                    const list = fields.get(found.owner) ?? [];
                    list.push(`${found.field.purr} = ${this.typed(fVal, found.field.type)}`);
                    fields.set(found.owner, list);
                }
            }
            for (let at: SimClass | null = slot.cls; at; at = at.base) {
                if (emittedSim.has(at)) continue;
                emittedSim.add(at);
                const list = fields.get(at);
                parts.push(list?.length ? `${at.name} { ${list.join(", ")} }` : at.name);
            }
        }
        if ([...emittedSim].some(c => this.classes.behaviorAgentClasses.has(c))) {
            parts.push("BehaviorTrees.Agent");
        }
        // 2. Pose & Body (Body + CollisionFilter + BodySettings, CharacterController + kinematic Body + Capsule, OR Transform)
        const bodySlot = ent.slots.find((s): s is Extract<SimEntitySlot, { kind: "physics" }> => s.kind === "physics" && s.tsName === "Body");
        const controllerSlot = ent.slots.find((s): s is Extract<SimEntitySlot, { kind: "physics" }> => s.kind === "physics" && s.tsName === "CharacterController");
        const attached = new Set<string>();
        if (bodySlot) {
            const merged = new Map<string, ts.Expression>(bodySlot.options);
            const ov = slotOverrides.get(bodySlot.key);
            if (ov) for (const [k, v] of ov) merged.set(k, v);
            const spec = physicsComponentSpec(bodySlot.dim, "Body")!;
            const bodyFields: string[] = [];
            const filterFields: string[] = [];
            const settingsFields: string[] = [];
            // Top-level position / rotation / angle overrides take precedence over Body options
            if (positionExpr) {
                if (bodySlot.dim === 3) {
                    bodyFields.push(`position = ${this.typed(positionExpr, VEC3)}`);
                } else {
                    const pv = this.expression(positionExpr, VEC2);
                    if (pv.type.k === "vec2") bodyFields.push(`position = ${pv.code}`);
                    else if (pv.type.k === "vec3") bodyFields.push(`position = float2(${pv.code}.x, ${pv.code}.y)`);
                    else throw this.refuse("PTS0001", positionExpr, `2D position expects a Vec2 (or Vec3), and was ${spoken(pv.type)}`);
                }
                merged.delete("position");
            }
            if (rotationExpr && bodySlot.dim === 3) {
                bodyFields.push(`rotation = ${this.typed(rotationExpr, QUAT)}`);
                merged.delete("rotation");
            }
            if (angleExpr && bodySlot.dim === 2) {
                bodyFields.push(`angle = ${this.typed(angleExpr, FLOAT)}`);
                merged.delete("angle");
            }
            for (const [k, expr] of merged) {
                const f = spec.fields[k];
                if (!f) throw this.refuse("PTS0002", expr, `Physics${bodySlot.dim}D.Body has no option ${k}`);
                const rendered = this.renderPhysicsOption(expr, f.type, f.asLong);
                if (f.target === "self") bodyFields.push(`${f.purr} = ${rendered}`);
                else if (f.target === "filter") filterFields.push(`${f.purr} = ${rendered}`);
                else settingsFields.push(`${f.purr} = ${rendered}`);
            }
            parts.push(bodyFields.length ? `Body { ${bodyFields.join(", ")} }` : "Body");
            if (filterFields.length) parts.push(`CollisionFilter { ${filterFields.join(", ")} }`);
            if (settingsFields.length) parts.push(`BodySettings { ${settingsFields.join(", ")} }`);
        } else if (controllerSlot) {
            const bodyFields: string[] = ["type = BodyType.Kinematic"];
            if (positionExpr) bodyFields.push(`position = ${this.typed(positionExpr, VEC3)}`);
            if (rotationExpr) bodyFields.push(`rotation = ${this.typed(rotationExpr, QUAT)}`);
            parts.push(`Body { ${bodyFields.join(", ")} }`);
            const merged = new Map<string, ts.Expression>(controllerSlot.options);
            const ov = slotOverrides.get(controllerSlot.key);
            if (ov) for (const [k, v] of ov) merged.set(k, v);
            const spec = physicsComponentSpec(3, "CharacterController")!;
            const capsuleFields: string[] = [];
            const ctrlFields: string[] = [];
            for (const [k, expr] of merged) {
                const f = spec.fields[k];
                if (!f) throw this.refuse("PTS0002", expr, `Physics3D.CharacterController has no option ${k}`);
                const rendered = this.renderPhysicsOption(expr, f.type, f.asLong);
                if (f.target === "capsule") capsuleFields.push(`${f.purr} = ${rendered}`);
                else ctrlFields.push(`${f.purr} = ${rendered}`);
            }
            attached.add("Capsule");
            parts.push(capsuleFields.length ? `Capsule { ${capsuleFields.join(", ")} }` : "Capsule");
            parts.push(ctrlFields.length ? `CharacterController { ${ctrlFields.join(", ")} }` : "CharacterController");
        } else {
            const place = [
                positionExpr && `localPosition = ${this.typed(positionExpr, VEC3)}`,
                rotationExpr && `localRotation = ${this.typed(rotationExpr, QUAT)}`,
                scale && `localScale = ${this.typed(scale, VEC3)}`,
            ].filter(Boolean);
            parts.push(place.length ? `Transform { ${place.join(", ")} }` : "Transform");
        }
        // 3. Colliders: first of each Purr shape kind goes on Spawn(...); any extras go into purrAttachParts_<Name>
        let hasExtraParts = false;
        for (const slot of ent.slots) {
            if (slot.kind !== "physics" || slot.tsName === "Body" || slot.tsName === "CharacterController") continue;
            if (slot.tsName === "TilemapCollider") {
                const boxes = this.tilemapBoxes(slot);
                for (const box of boxes) {
                    if (!attached.has("Box")) {
                        attached.add("Box");
                        parts.push(box);
                    } else {
                        hasExtraParts = true;
                    }
                }
                continue;
            }
            if (!attached.has(slot.purr)) {
                attached.add(slot.purr);
                const merged = new Map<string, ts.Expression>(slot.options);
                const ov = slotOverrides.get(slot.key);
                if (ov) for (const [k, v] of ov) merged.set(k, v);
                parts.push(this.renderPhysicsComponent(slot.dim, slot.tsName, slot.purr, merged));
            } else {
                if (slotOverrides.has(slot.key)) {
                    throw this.refuse("PTS0002", node,
                        `${ent.name}.${slot.key} is a compound collider part (Box${slot.dim}D.Part) and does not take dynamic spawn overrides`);
                }
                hasExtraParts = true;
            }
        }
        // 3b. PurrAnimator slots
        for (const slot of ent.slots) {
            if (slot.kind !== "animator") continue;
            this.classes.usesAnimator = true;
            const merged = new Map<string, ts.Expression>(slot.options);
            const ov = slotOverrides.get(slot.key);
            if (ov) for (const [k, v] of ov) merged.set(k, v);
            const animFields: string[] = [];
            for (const [k, expr] of merged) {
                if (k === "applyRootMotion") animFields.push(`applyRootMotion = ${this.typed(expr, BOOL)}`);
                else if (k === "speed") animFields.push(`speed = ${this.typed(expr, FLOAT)}`);
                else if (k === "controller") {
                    let target = expr;
                    while (ts.isParenthesizedExpression(target)) target = target.expression;
                    const ctrl = this.classes.animatorControllerOf(this.checker.getSymbolAtLocation(target));
                    if (!ctrl) {
                        throw this.refuse("PTS0002", expr, "PurrAnimator `controller` must reference a top-level `const Rig = AnimatorController.define({ ... })`");
                    }
                    animFields.push(`controller = Animator.Controller.${ctrl.purrName}`);
                }
                else throw this.refuse("PTS0002", expr, `PurrAnimator has no option ${k}`);
            }
            parts.push(animFields.length ? `Animator.Animated { ${animFields.join(", ")} }` : "Animator.Animated");
        }
        if (ownerExpr) {
            const ownerVal = this.typed(ownerExpr, PLAYER);
            if (ownerVal !== "default") parts.push(`Owner { player = ${ownerVal} }`);
        }
        if (inChunkExpr) {
            this.classes.usesChunks = true;
            parts.push(`Visibility { group = ${this.typed(inChunkExpr, CHUNK)}.group }`);
        }
        let spawned = `Spawn(${parts.join(", ")})`;
        if (hasExtraParts) {
            this.needs.attachParts.add(ent);
            spawned = `purrAttachParts_${ent.name}(${spawned})`;
        }
        return this.parentSpawn({ code: spawned, type: { k: "defined", of: ent } }, parent, world);
    }

    /** Renders a physics option value (used in `defineEntity`, `spawn`, and query shape literals). */
    private renderPhysicsOption(expr: ts.Expression, type: PType, asLong?: boolean): string {
        const val = this.expression(expr, type);
        const code = this.coerce(val, type, expr);
        return asLong && !/^-?\d+$/.test(code) ? `long(${code})` : code;
    }

    private renderPhysicsComponent(dim: PhysicsDim, tsName: string, purrName: string, options: ReadonlyMap<string, ts.Expression>): string {
        const spec = physicsComponentSpec(dim, tsName)!;
        const fields: string[] = [];
        for (const [k, expr] of options) {
            const f = spec.fields[k];
            if (!f) throw this.refuse("PTS0002", expr, `Physics${dim}D.${tsName} has no option ${k}`);
            if (f.target === "self") fields.push(`${f.purr} = ${this.renderPhysicsOption(expr, f.type, f.asLong)}`);
        }
        return fields.length ? `${purrName} { ${fields.join(", ")} }` : purrName;
    }

    /** Evaluates a compile-time constant TilemapCollider into greedy-merged `Box { ... }` Purr strings. */
    private tilemapBoxes(slot: Extract<SimEntitySlot, { kind: "physics" }>): string[] {
        const colsExpr = slot.options.get("columns");
        const rowsExpr = slot.options.get("rows");
        const tileSizeExpr = slot.options.get("tileSize");
        const solidExpr = slot.options.get("solid");
        if (!colsExpr || !rowsExpr || !tileSizeExpr || !solidExpr) {
            throw this.refuse("PTS0002", slot.node, "Physics2D.TilemapCollider requires columns, rows, tileSize and solid");
        }
        const columns = this.constNumber(colsExpr);
        const rows = this.constNumber(rowsExpr);
        const tileSize = this.constVec2(tileSizeExpr);
        const offsetExpr = slot.options.get("offset");
        const offset = offsetExpr ? this.constVec2(offsetExpr) : [0, 0] as const;
        if (columns === null || !Number.isInteger(columns) || columns <= 0
            || rows === null || !Number.isInteger(rows) || rows <= 0 || !tileSize || !offset) {
            throw this.refuse("PTS0002", slot.node,
                "Physics2D.TilemapCollider's columns, rows, tileSize and offset must be compile-time constants");
        }
        const solid = this.constBoolArray(solidExpr);
        if (!solid || solid.length < columns * rows) {
            throw this.refuse("PTS0002", solidExpr,
                `Physics2D.TilemapCollider's solid must be a compile-time array of at least ${columns * rows} booleans or 0/1 numbers`);
        }
        const extraFields: string[] = [];
        for (const key of ["friction", "bounce", "trigger"] as const) {
            const e = slot.options.get(key);
            if (!e) continue;
            const purrKey = key === "trigger" ? "sensor" : key;
            extraFields.push(`${purrKey} = ${this.typed(e, key === "trigger" ? BOOL : FLOAT)}`);
        }
        const rects = mergeTilemapCells(columns, rows, solid);
        return rects.map(r => {
            const sx = r.w * tileSize[0];
            const sy = r.h * tileSize[1];
            const ox = offset[0] + (r.col + r.w * 0.5) * tileSize[0];
            const oy = offset[1] + (r.row + r.h * 0.5) * tileSize[1];
            const fields = [
                `size = float2(${floatText(sx)}, ${floatText(sy)})`,
                `offset = float2(${floatText(ox)}, ${floatText(oy)})`,
                ...extraFields,
            ];
            return `Box { ${fields.join(", ")} }`;
        });
    }

    private unwrapConst(expr: ts.Expression): ts.Expression {
        let e = skipOuter(expr);
        if (ts.isIdentifier(e)) {
            const decl = this.checker.getSymbolAtLocation(e)?.valueDeclaration;
            if (decl && ts.isVariableDeclaration(decl) && decl.initializer
                && (ts.getCombinedNodeFlags(decl) & ts.NodeFlags.Const) !== 0) {
                return this.unwrapConst(decl.initializer);
            }
        }
        return e;
    }

    private constNumber(expr: ts.Expression): number | null {
        const e = this.unwrapConst(expr);
        if (ts.isNumericLiteral(e)) return Number(e.text.replace(/_/g, ""));
        if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken) {
            const n = this.constNumber(e.operand);
            return n === null ? null : -n;
        }
        return null;
    }

    private constVec2(expr: ts.Expression): readonly [number, number] | null {
        const e = this.unwrapConst(expr);
        const text = e.getText().replace(/\s+/g, "");
        if (text === "Vec2.zero") return [0, 0];
        if (text === "Vec2.one") return [1, 1];
        if (ts.isNewExpression(e) && ts.isIdentifier(e.expression)
            && ownName(this.checker, this.checker.getSymbolAtLocation(e.expression)) === "Vec2") {
            const args = e.arguments ?? [];
            const x = args[0] ? this.constNumber(args[0]) : 0;
            const y = args[1] ? this.constNumber(args[1]) : 0;
            if (x !== null && y !== null) return [x, y];
        }
        return null;
    }

    private constBoolArray(expr: ts.Expression): boolean[] | null {
        const e = this.unwrapConst(expr);
        if (!ts.isArrayLiteralExpression(e)) return null;
        const out: boolean[] = [];
        for (const el of e.elements) {
            if (ts.isSpreadElement(el) || ts.isOmittedExpression(el)) return null;
            const u = this.unwrapConst(el);
            if (u.kind === ts.SyntaxKind.TrueKeyword) out.push(true);
            else if (u.kind === ts.SyntaxKind.FalseKeyword) out.push(false);
            else {
                const n = this.constNumber(u);
                if (n === null) return null;
                out.push(n !== 0);
            }
        }
        return out;
    }

    /** Resolves an `EntityTarget` expression (`this`, `crate`, `body`, `floor`, `e.other`) to a Purr `Entity` expression. */
    private entityTargetCode(expr: ts.Expression): string {
        const clean = skipOuter(expr);
        if (clean.kind === ts.SyntaxKind.ThisKeyword) return this.self();
        if (ts.isIdentifier(clean)) {
            const local = this.find(clean.text);
            if (local?.componentParam) return this.self();
        }
        const v = this.expression(expr);
        if (v.type.k === "entity" || v.type.k === "defined") return v.code;
        throw this.refuse("PTS0001", expr, `expected an entity (this, a spawned entity, or a component parameter), and was ${spoken(v.type)}`);
    }

    /** Resolves `options.ignore` to a Purr `Body` value (`body`, `purrWorld.Get<Body>(...)`, or `default`). */
    private ignoreBodyCode(expr: ts.Expression | undefined): string {
        if (!expr) return "default";
        const clean = skipOuter(expr);
        if (clean.kind === ts.SyntaxKind.NullKeyword) return "default";
        if (ts.isIdentifier(clean)) {
            const local = this.find(clean.text);
            if (local?.componentParam) {
                if (local.componentParam.kind === "physics" && local.type.k === "physicsComp" && local.type.name === "Body") {
                    this.needs.param(local.componentParam.tsName, 1);
                    return local.purr;
                }
                if (this.bodyParamName) {
                    this.needs.param(this.bodyParamName, 1);
                    return this.purrName(this.bodyParamName);
                }
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                return `purrWorld.Get<Body>(${this.self()})`;
            }
        }
        if (clean.kind === ts.SyntaxKind.ThisKeyword) {
            if (this.bodyParamName) {
                this.needs.param(this.bodyParamName, 1);
                return this.purrName(this.bodyParamName);
            }
            if (this.classes.bodyDimFor(this.owner) !== null) {
                this.needs.body = Math.max(this.needs.body, 1) as Access;
                return "purrBody";
            }
            this.needs.world = Math.max(this.needs.world, 1) as Access;
            return `purrWorld.Get<Body>(${this.self()})`;
        }
        const v = this.expression(expr);
        if (v.code === "default") return "default";
        if (v.type.k === "physicsComp" && v.type.name === "Body") return v.code;
        if (v.type.k === "entity" || v.type.k === "defined") {
            this.needs.world = Math.max(this.needs.world, 1) as Access;
            return `purrWorld.Get<Body>(${v.code})`;
        }
        throw this.refuse("PTS0001", expr, `ignore expects an entity or physics Body, and was ${spoken(v.type)}`);
    }

    /** Parses a shape expression (`new Physics3D.SphereCollider({ radius: 2 })` or a collider component parameter). */
    private physicsShapeArg(dim: PhysicsDim, expr: ts.Expression, allowed: readonly string[]): { readonly purrType: string; readonly code: string } {
        const clean = skipOuter(expr);
        if (ts.isNewExpression(clean)) {
            const own = ownName(this.checker, this.checker.getSymbolAtLocation(clean.expression));
            const spec = physicsComponentFromOwn(own);
            if (!spec || spec.dim !== dim || !allowed.includes(spec.purr)) {
                throw this.refuse("PTS0002", expr, `expected one of ${allowed.join(", ")} for Physics${dim}D query`);
            }
            const opts = new Map<string, ts.Expression>();
            const args = clean.arguments ?? [];
            if (args.length > 1) throw this.refuse("PTS0002", clean, `new Physics${dim}D.${spec.tsName} takes at most one options object`);
            if (args.length === 1) {
                const obj = skipOuter(args[0]!);
                if (!ts.isObjectLiteralExpression(obj)) throw this.refuse("PTS0002", obj, "collider options must be an object literal");
                for (const p of obj.properties) {
                    if ((!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) || !ts.isIdentifier(p.name)) {
                        throw this.refuse("PTS0002", p, "collider options must be named properties");
                    }
                    opts.set(p.name.text, ts.isPropertyAssignment(p) ? p.initializer : p.name);
                }
            }
            return { purrType: spec.purr, code: this.renderPhysicsComponent(dim, spec.tsName, spec.purr, opts) };
        }
        const v = this.expression(expr);
        if (v.type.k === "physicsComp" && v.type.dim === dim && allowed.includes(v.type.purr)) {
            return { purrType: v.type.purr, code: v.code };
        }
        throw this.refuse("PTS0002", expr, `expected a Physics${dim}D collider (${allowed.join(", ")})`);
    }

    private parseOptionsMap(expr: ts.Expression | undefined, who: string): Map<string, ts.Expression> {
        const map = new Map<string, ts.Expression>();
        if (!expr) return map;
        const obj = skipOuter(expr);
        if (!ts.isObjectLiteralExpression(obj)) {
            throw this.refuse("PTS0002", expr, `${who}'s options must be an object literal`);
        }
        for (const p of obj.properties) {
            if ((!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) || !ts.isIdentifier(p.name)) {
                throw this.refuse("PTS0002", p, `${who}'s options must be named properties`);
            }
            map.set(p.name.text, ts.isPropertyAssignment(p) ? p.initializer : p.name);
        }
        return map;
    }

    private queryFilterCode(opts: Map<string, ts.Expression>): string {
        const cat = opts.get("category");
        const mask = opts.get("mask");
        if (!cat && !mask) return "default";
        const parts: string[] = [];
        if (cat) parts.push(`category = ${this.renderPhysicsOption(cat, INT, true)}`);
        if (mask) parts.push(`mask = ${this.renderPhysicsOption(mask, INT, true)}`);
        return `QueryFilter { ${parts.join(", ")} }`;
    }

    private queryRewind(opts: Map<string, ts.Expression>): boolean {
        const rw = opts.get("rewind");
        if (!rw) return false;
        const inner = skipOuter(rw);
        if (inner.kind === ts.SyntaxKind.TrueKeyword) {
            this.needs.viewTime = true;
            return true;
        }
        if (inner.kind === ts.SyntaxKind.FalseKeyword) return false;
        throw this.refuse("PTS0002", rw, "query option `rewind` must be a boolean literal (`true` or `false`)");
    }

    /** `Physics3D.raycast / raycastAll / cast / castAll / overlap / inside` & `Physics2D.*` equivalents. */
    private physicsQuery(dim: PhysicsDim, name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        this.needs.physics = Math.max(this.needs.physics, 1) as Access;
        const vecType = dim === 3 ? VEC3 : VEC2;
        const suffix = `${dim}D`;
        switch (name) {
        case "raycast":
        case "raycastAll": {
            const [from, to, optExpr] = this.args(node, [2, 3]);
            const opts = this.parseOptionsMap(optExpr, `Physics${suffix}.${name}`);
            const rewind = this.queryRewind(opts);
            const ignore = this.ignoreBodyCode(opts.get("ignore"));
            const includeSensors = opts.has("includeSensors") ? this.typed(opts.get("includeSensors")!, BOOL) : "false";
            const filter = this.queryFilterCode(opts);
            const fn = `${rewind ? "purrRewind" : "purr"}${name === "raycast" ? "Raycast" : "RaycastAll"}${suffix}`;
            this.support.add(fn);
            const head = rewind ? "purrPhysics, purrViewTime" : "purrPhysics";
            return {
                code: `${fn}(${head}, ${this.typed(from!, vecType)}, ${this.typed(to!, vecType)}, ${ignore}, ${includeSensors}, ${filter})`,
                type: name === "raycast" ? { k: "rayHit", dim } : { k: "list", of: { k: "rayHit", dim } },
            };
        }
        case "cast":
        case "castAll": {
            const [shapeExpr, from, to, optExpr] = this.args(node, [3, 4]);
            const allowed = dim === 3 ? ["Box", "Sphere", "Capsule"] : ["Box", "Circle", "Capsule", "Polygon", "Segment"];
            const shape = this.physicsShapeArg(dim, shapeExpr!, allowed);
            const opts = this.parseOptionsMap(optExpr, `Physics${suffix}.${name}`);
            const rewind = this.queryRewind(opts);
            const ignore = this.ignoreBodyCode(opts.get("ignore"));
            const includeSensors = opts.has("includeSensors") ? this.typed(opts.get("includeSensors")!, BOOL) : "false";
            const filter = this.queryFilterCode(opts);
            const fn = `${rewind ? "purrRewind" : "purr"}${name === "cast" ? "Cast" : "CastAll"}${shape.purrType}${suffix}`;
            this.support.add(fn);
            const head = rewind ? "purrPhysics, purrViewTime" : "purrPhysics";
            if (dim === 3) {
                const rot = opts.has("rotation") ? this.typed(opts.get("rotation")!, QUAT) : "quaternion.identity";
                if (name === "cast") {
                    const includeStart = opts.has("includeStart") ? this.typed(opts.get("includeStart")!, BOOL) : "true";
                    return {
                        code: `${fn}(${head}, ${shape.code}, ${this.typed(from!, VEC3)}, ${rot}, ${this.typed(to!, VEC3)}, ${ignore}, ${includeSensors}, ${includeStart}, ${filter})`,
                        type: { k: "rayHit", dim: 3 },
                    };
                }
                return {
                    code: `${fn}(${head}, ${shape.code}, ${this.typed(from!, VEC3)}, ${rot}, ${this.typed(to!, VEC3)}, ${ignore}, ${includeSensors}, ${filter})`,
                    type: { k: "list", of: { k: "rayHit", dim: 3 } },
                };
            }
            const angle = opts.has("angle") ? this.typed(opts.get("angle")!, FLOAT) : "0.0";
            const skin = opts.has("skin") ? this.typed(opts.get("skin")!, FLOAT) : "0.0";
            return {
                code: `${fn}(${head}, ${shape.code}, ${this.typed(from!, VEC2)}, ${angle}, ${this.typed(to!, VEC2)}, ${ignore}, ${includeSensors}, ${filter}, ${skin})`,
                type: name === "cast" ? { k: "rayHit", dim: 2 } : { k: "list", of: { k: "rayHit", dim: 2 } },
            };
        }
        case "overlap": {
            const [shapeExpr, at, optExpr] = this.args(node, [2, 3]);
            const allowed = dim === 3 ? ["Box", "Sphere", "Capsule"] : ["Box", "Circle", "Capsule", "Polygon"];
            const shape = this.physicsShapeArg(dim, shapeExpr!, allowed);
            const opts = this.parseOptionsMap(optExpr, `Physics${suffix}.overlap`);
            const rewind = this.queryRewind(opts);
            const includeSensors = opts.has("includeSensors") ? this.typed(opts.get("includeSensors")!, BOOL) : "false";
            const filter = this.queryFilterCode(opts);
            const fn = `${rewind ? "purrRewindOverlap" : "purrOverlap"}${shape.purrType}${suffix}`;
            this.support.add(fn);
            const head = rewind ? "purrPhysics, purrViewTime" : "purrPhysics";
            const orient = dim === 3
                ? (opts.has("rotation") ? this.typed(opts.get("rotation")!, QUAT) : "quaternion.identity")
                : (opts.has("angle") ? this.typed(opts.get("angle")!, FLOAT) : "0.0");
            return {
                code: `${fn}(${head}, ${shape.code}, ${this.typed(at!, vecType)}, ${orient}, ${includeSensors}, ${filter})`,
                type: { k: "list", of: { k: "entity", of: null } },
            };
        }
        case "overlapPoint": {
            if (dim !== 2) throw this.refuse("PTS0002", node, "overlapPoint is on Physics2D");
            const [at, optExpr] = this.args(node, [1, 2]);
            const opts = this.parseOptionsMap(optExpr, "Physics2D.overlapPoint");
            const rewind = this.queryRewind(opts);
            const includeSensors = opts.has("includeSensors") ? this.typed(opts.get("includeSensors")!, BOOL) : "false";
            const filter = this.queryFilterCode(opts);
            const fn = rewind ? "purrRewindOverlapPoint2D" : "purrOverlapPoint2D";
            this.support.add(fn);
            const head = rewind ? "purrPhysics, purrViewTime" : "purrPhysics";
            return {
                code: `${fn}(${head}, ${this.typed(at!, VEC2)}, ${includeSensors}, ${filter})`,
                type: { k: "list", of: { k: "entity", of: null } },
            };
        }
        case "inside": {
            const [sensor] = this.args(node, 1);
            this.support.add("purrInside");
            return {
                code: `purrInside(purrPhysics, ${this.entityTargetCode(sensor!)})`,
                type: { k: "list", of: { k: "entity", of: null } },
            };
        }
        default:
            throw this.refuse("PTS0002", node, `Physics${suffix}.${name} isn't built in simulated code`);
        }
    }

    /** `Physics3D.distanceJoint(a, b, opts?)` -> `Spawn(Joint { a = ..., b = ..., ... }, DistanceJoint { ... })`. */
    private physicsJoint(dim: PhysicsDim, name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        const spec = jointSpec(dim, name)!;
        const common = jointCommonFields(dim);
        const [aExpr, bExpr, optExpr] = this.args(node, [2, 3]);
        const jointFields = [`a = ${this.entityTargetCode(aExpr!)}`, `b = ${this.entityTargetCode(bExpr!)}`];
        const specificFields: string[] = [];
        const measuredFields: string[] = [];
        const opts = this.parseOptionsMap(optExpr, `Physics${dim}D.${name}`);
        for (const [k, expr] of opts) {
            if (k in common) {
                jointFields.push(`${k} = ${this.typed(expr, common[k]!)}`);
            } else if (k in spec.fields) {
                specificFields.push(`${k} = ${this.typed(expr, spec.fields[k]!)}`);
            } else if (dim === 3 && (k === "breakForce" || k === "breakTorque")) {
                measuredFields.push(`${k} = ${this.typed(expr, FLOAT)}`);
            } else {
                throw this.refuse("PTS0002", expr, `Physics${dim}D.${name} has no option ${k}`);
            }
        }
        if (opts.has("hertz") && "enableSpring" in spec.fields && !opts.has("enableSpring")) {
            specificFields.push("enableSpring = true");
        }
        const specific = specificFields.length ? `${spec.purr} { ${specificFields.join(", ")} }` : spec.purr;
        const measured = measuredFields.length ? `, Measured { ${measuredFields.join(", ")} }` : "";
        return { code: `Spawn(Joint { ${jointFields.join(", ")} }, ${specific}${measured})`, type: { k: "entity", of: null } };
    }

    /** Compiles the extra compound / tilemap `Part` spawns for a `defineEntity`, used by `Writer.attachPartsFunction`. */
    compileEntityParts(ent: SimEntity): string[] {
        const bodySlot = ent.slots.find((s): s is Extract<SimEntitySlot, { kind: "physics" }> => s.kind === "physics" && s.tsName === "Body");
        let filterStr = "";
        if (bodySlot) {
            const spec = physicsComponentSpec(bodySlot.dim, "Body")!;
            const filterFields: string[] = [];
            for (const [k, expr] of bodySlot.options) {
                const f = spec.fields[k];
                if (f?.target === "filter") filterFields.push(`${f.purr} = ${this.renderPhysicsOption(expr, f.type, f.asLong)}`);
            }
            if (filterFields.length) filterStr = `, CollisionFilter { ${filterFields.join(", ")} }`;
        }
        const attached = new Set<string>();
        if (ent.slots.some(s => s.kind === "physics" && s.tsName === "CharacterController")) attached.add("Capsule");
        const lines: string[] = [];
        for (const slot of ent.slots) {
            if (slot.kind !== "physics" || slot.tsName === "Body" || slot.tsName === "CharacterController") continue;
            if (slot.tsName === "TilemapCollider") {
                const boxes = this.tilemapBoxes(slot);
                for (const box of boxes) {
                    if (!attached.has("Box")) attached.add("Box");
                    else lines.push(`Spawn(Part { of = owner }, ${box}${filterStr});`);
                }
                continue;
            }
            if (!attached.has(slot.purr)) {
                attached.add(slot.purr);
            } else {
                const comp = this.renderPhysicsComponent(slot.dim, slot.tsName, slot.purr, slot.options);
                lines.push(`Spawn(Part { of = owner }, ${comp}${filterStr});`);
            }
        }
        return lines;
    }

    /**
     * A call of a function: a method on this entity (the body the class the code is compiled for runs), through
     * `super`, or a static one. Handed what it reaches, as this code names it.
     */
    private helperCall(variant: Variant, node: ts.CallExpression, how: "this" | "super" | "static", awaited = false): Value {
        const method = variant.method;
        if (how !== "super" || (method.kind !== "simulate" && method.kind !== "on")) this.unmarked(method, node);
        if (method.isAsync && !awaited && this.statementCall !== node) {
            throw this.refuse("PTS0002", node, `${method.name} is async: await it in an async method (await ${node.getText()}), ` +
                `or call it on a line of its own (${node.getText()};) to start it in the background`);
        }
        if (method.isAbstract) {
            throw this.refuse("PTS0002", node, this.runsFor.isAbstract
                ? `${method.name} is abstract in ${method.owner.name}, and nothing this code runs for gives it a body: ` +
                  `${this.method.name} is one body for every class under ${this.runsFor.name}, so it can't pick each ` +
                  `one's ${method.name}. Call ${method.name} from a @simulate or @on(...) method, which runs for each ` +
                  "class under it with its own body"
                : `${method.name} is abstract in ${method.owner.name}, and ${this.runsFor.name}, which this code runs ` +
                  `for, doesn't override it: give ${method.name} a body in ${this.runsFor.name}`);
        }
        const args = this.args(node, method.params.length).map((a, i) => this.typed(a, method.params[i]!.type));
        const needs = this.helperNeeds.get(variant.key) ?? new Needs();
        this.ctx.use(variant);
        return { code: `${variant.purr}(${[...this.handed(needs, method.owner), ...args].join(", ")})`, type: method.returns };
    }

    /** `super.tick()`: the body above, compiled for the class this code runs for (`Unit_tick_Harvester_base`). */
    private superCall(name: string, node: ts.CallExpression, awaited = false): Value {
        const above = this.owner.base;
        const target = above ? this.tree.method(name, above, this.method.isStatic) : undefined;
        if (!target) {
            throw this.refuse("PTS0002", node, `super.${name}() calls a method of the simulated class ${this.owner.name} ` +
                `extends, and ${above ? `${above.name} has no ${name}` : `${this.owner.name} extends Simulated itself`}`);
        }
        if (target.isStatic) return this.helperCall(this.tree.variant(target, target.owner, "function"), node, "static", awaited);
        const form = target.kind === "simulate" || target.kind === "on" ? "base" : "function";
        return this.helperCall(this.tree.variant(target, this.runsFor, form), node, "super", awaited);
    }

    /** What a function of `owner`'s is handed from this code: its needs become this code's, as this code names them. */
    private handed(needs: Needs, owner: SimClass): string[] {
        const passed: string[] = [];
        for (const [cls, access] of componentsOf(needs, owner)) {
            this.need(cls, access);
            passed.push(this.componentName(cls));
        }
        if (needs.transform) {
            this.needs.transform = Math.max(this.needs.transform, needs.transform) as Access;
            passed.push("purrTransform");
        }
        if (needs.body) {
            if (this.bodyParamName) {
                this.needs.param(this.bodyParamName, needs.body);
                passed.push(this.purrName(this.bodyParamName));
            } else {
                this.needs.body = Math.max(this.needs.body, needs.body) as Access;
                passed.push("purrBody");
            }
        }
        if (needs.capsule) {
            if (this.capsuleParamName) {
                this.needs.param(this.capsuleParamName, needs.capsule);
                passed.push(this.purrName(this.capsuleParamName));
            } else {
                this.needs.capsule = Math.max(this.needs.capsule, needs.capsule) as Access;
                passed.push("purrCapsule");
            }
        }
        if (needs.entity) passed.push(this.entityAs(owner));
        if (needs.time) {
            this.needs.time = true;
            passed.push("purrTime");
        }
        if (needs.viewTime) {
            this.needs.viewTime = true;
            passed.push("purrViewTime");
        }
        if (needs.matchTime) {
            this.needs.matchTime = Math.max(this.needs.matchTime, needs.matchTime) as Access;
            passed.push("purrMatchTime");
        }
        if (needs.chunksStreaming) {
            this.needs.chunksStreaming = Math.max(this.needs.chunksStreaming, needs.chunksStreaming) as Access;
            passed.push("purrChunksStreaming");
        }
        if (needs.behaviorAgent) {
            this.needs.behaviorAgent = 2;
            passed.push("purrAgent");
        }
        for (const bt of [...needs.behaviorTrees].sort((a, b) => a.holder < b.holder ? -1 : 1)) {
            this.needs.behaviorTrees.add(bt);
            passed.push(bt.param);
        }
        if (needs.physics) {
            this.needs.physics = Math.max(this.needs.physics, needs.physics) as Access;
            passed.push("purrPhysics");
        }
        for (const cls of sortedStatics(needs)) {
            this.needs.static(cls, needs.statics.get(cls)!);
            passed.push(`purr${cls.name}Statics`);
        }
        if (needs.world) {
            this.needs.world = Math.max(this.needs.world, needs.world) as Access;
            passed.push("purrWorld");
        }
        return passed;
    }

    private meshColliderCall(name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        this.classes.usePhysics(3, node);
        if (name === "set") {
            const args = this.args(node, [2, 3]);
            const target = this.entityExpr(args[0]!);
            if (args.length === 2) {
                this.classes.usesGeometry = true;
                const mesh = this.typed(args[1]!, GEO_MESH);
                return { code: `${target}.Add(Box3D.MeshCollider { vertices = ${mesh}.vertices, indices = ${mesh}.indices })`, type: VOID };
            }
            const verts = this.typed(args[1]!, { k: "list", of: VEC3 });
            const indices = this.typed(args[2]!, { k: "list", of: INT });
            return { code: `${target}.Add(Box3D.MeshCollider { vertices = ${verts}, indices = ${indices} })`, type: VOID };
        }
        if (name === "clear") {
            const [arg] = this.args(node, 1);
            return { code: `${this.entityExpr(arg!)}.Remove(Box3D.MeshCollider)`, type: VOID };
        }
        throw this.refuse("PTS0002", node, `PurrMeshCollider has set(...) and clear(...), not ${name}`);
    }

    private chunksCall(name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        this.classes.usesChunks = true;
        if (name === "chunkAt") {
            const [pos, size] = this.args(node, 2);
            return { code: `Chunks.ChunkAt(${this.typed(pos!, VEC3)}, ${this.typed(size!, FLOAT)})`, type: INT3 };
        }
        if (name === "setViewer") {
            const args = this.args(node, [2, 4]);
            const target = this.entityExpr(args[0]!);
            const parts = [`player = ${this.typed(args[1]!, PLAYER)}`];
            if (args.length >= 3) parts.push(`radius = ${this.typed(args[2]!, INT3)}`);
            if (args.length >= 4) parts.push(`dimension = ${this.typed(args[3]!, INT)}`);
            return { code: `${target}.Add(Chunks.Viewer { ${parts.join(", ")} })`, type: VOID };
        }
        if (name === "removeViewer") {
            const [arg] = this.args(node, 1);
            return { code: `${this.entityExpr(arg!)}.Remove(Chunks.Viewer)`, type: VOID };
        }
        if (name === "attach") {
            const [target, chunk] = this.args(node, 2);
            return { code: `${this.entityExpr(target!)}.Add(Visibility { group = ${this.typed(chunk!, CHUNK)}.group })`, type: VOID };
        }
        throw this.refuse("PTS0002", node, `Chunks has chunkAt, setViewer, removeViewer and attach, not ${name}`);
    }

    private audienceStaticCall(name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        if (name === "only") {
            const [player] = this.args(node, 1);
            return { code: `Audience.Only(${this.typed(player!, PLAYER)})`, type: AUDIENCE };
        }
        if (name === "from") {
            const [players] = this.args(node, 1);
            return { code: `Audience.From(${this.typed(players!, { k: "list", of: PLAYER })})`, type: AUDIENCE };
        }
        throw this.refuse("PTS0002", node, `Audience has static methods only(player) and from(players), not ${name}`);
    }

    private audienceMethod(value: Value, name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        const [player] = this.args(node, 1);
        const p = this.typed(player!, PLAYER);
        if (name === "add") return { code: `${value.code}.Add(${p})`, type: VOID };
        if (name === "remove") return { code: `${value.code}.Remove(${p})`, type: VOID };
        if (name === "contains") return { code: `${value.code}.Contains(${p})`, type: BOOL };
        throw this.refuse("PTS0002", node, `Audience has add, remove and contains, not ${name}`);
    }

    private visibilityCall(name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        if (name === "createGroup") {
            const [aud] = this.args(node, 1);
            return { code: `Visibility.CreateGroup(${this.typed(aud!, AUDIENCE)})`, type: VISIBILITY_GROUP };
        }
        if (name === "set") {
            const [group, aud] = this.args(node, 2);
            return { code: `Visibility.Set(${this.typed(group!, VISIBILITY_GROUP)}, ${this.typed(aud!, AUDIENCE)})`, type: VOID };
        }
        if (name === "destroyGroup") {
            const [group] = this.args(node, 1);
            return { code: `Visibility.DestroyGroup(${this.typed(group!, VISIBILITY_GROUP)})`, type: VOID };
        }
        if (name === "setGroup") {
            const [target, group] = this.args(node, 2);
            this.needs.world = 2;
            this.support.add("purrVisSetGroup");
            return { code: `purrVisSetGroup(purrWorld, ${this.entityExpr(target!)}, ${this.typed(group!, VISIBILITY_GROUP)})`, type: VOID };
        }
        if (name === "setComponent") {
            const [target, compArg, audOrGroup] = this.args(node, 3);
            const cls = this.classAt(skipOuter(compArg!));
            if (!cls) {
                throw this.refuse("PTS0002", compArg!, "Visibility.setComponent's second argument must be a Simulated class (e.g. Visibility.setComponent(this, SecretState, Audience.only(this.ownerId)))");
            }
            const val = this.expression(audOrGroup!);
            if (val.type.k !== "audience" && val.type.k !== "visibilityGroup") {
                throw this.refuse("PTS0001", audOrGroup!, `Visibility.setComponent expects an Audience or VisibilityGroup, and was ${spoken(val.type)}`);
            }
            const purrArgType = val.type.k === "audience" ? "Audience" : "VisibilityGroup";
            const suffix = val.type.k === "audience" ? "Aud" : "Grp";
            const fn = `purrVisSetComp_${cls.name}_${suffix}`;
            this.needs.world = 2;
            if (!this.customSupport.has(fn)) {
                this.customSupport.set(fn, [
                    `void ${fn}(mut World world, Entity e, ${purrArgType} val)`,
                    "{",
                    "    if (world.Has<Visibility>(e))",
                    "    {",
                    `        world.Edit<Visibility>(e, v) { v.Set<${cls.name}>(val); }`,
                    "    }",
                    "    else",
                    "    {",
                    "        mut Visibility v = default;",
                    `        v.Set<${cls.name}>(val);`,
                    "        e.Add(v);",
                    "    }",
                    "}",
                ]);
            }
            return { code: `${fn}(purrWorld, ${this.entityExpr(target!)}, ${val.code})`, type: VOID };
        }
        if (name === "resetComponent") {
            const [target, compArg] = this.args(node, 2);
            const cls = this.classAt(skipOuter(compArg!));
            if (!cls) {
                throw this.refuse("PTS0002", compArg!, "Visibility.resetComponent's second argument must be a Simulated class (e.g. Visibility.resetComponent(this, SecretState))");
            }
            const fn = `purrVisResetComp_${cls.name}`;
            this.needs.world = 2;
            if (!this.customSupport.has(fn)) {
                this.customSupport.set(fn, [
                    `void ${fn}(mut World world, Entity e)`,
                    "{",
                    "    if (world.Has<Visibility>(e))",
                    "    {",
                    `        world.Edit<Visibility>(e, v) { v.Reset<${cls.name}>(); }`,
                    "    }",
                    "}",
                ]);
            }
            return { code: `${fn}(purrWorld, ${this.entityExpr(target!)})`, type: VOID };
        }
        throw this.refuse("PTS0002", node, `Visibility has createGroup, set, destroyGroup, setGroup, setComponent and resetComponent, not ${name}`);
    }

    private navMeshMethod(value: Value, name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        this.classes.usesNavigation = true;
        const r = value.code;
        switch (name) {
        case "triangleCount":
            this.args(node, 0);
            return { code: `${r}.TriangleCount()`, type: INT };
        case "build":
            this.args(node, 0);
            return { code: `${r}.Build()`, type: BOOL };
        case "nearest": {
            const args = this.args(node, [1, 2]);
            const pt = this.typed(args[0]!, VEC3);
            const mask = args.length === 2 ? this.typed(args[1]!, INT) : "-1";
            this.support.add("purrNavNearest");
            return { code: `purrNavNearest(${r}, ${pt}, ${mask})`, type: NAV_NEAREST };
        }
        case "findPath": {
            const args = this.args(node, [2, 3]);
            const from = this.typed(args[0]!, VEC3);
            const to = this.typed(args[1]!, VEC3);
            const mask = args.length === 3 ? this.typed(args[2]!, INT) : "-1";
            this.support.add("purrNavFindPath");
            return { code: `purrNavFindPath(${r}, ${from}, ${to}, ${mask})`, type: NAV_PATH };
        }
        case "raycast": {
            const args = this.args(node, [2, 3]);
            const from = this.typed(args[0]!, VEC3);
            const to = this.typed(args[1]!, VEC3);
            const mask = args.length === 3 ? this.typed(args[2]!, INT) : "-1";
            this.support.add("purrNavRaycast");
            return { code: `purrNavRaycast(${r}, ${from}, ${to}, ${mask})`, type: NAV_HIT };
        }
        }
        throw this.refuse("PTS0002", node, `Navigation.NavMesh has triangleCount, build, nearest, findPath and raycast, not ${name}`);
    }

    private animParamCode(a: string, expr: ts.Expression): string {
        const lit = textOf(expr);
        if (lit !== null) return `Animator.ParameterOfHash(${a}.controller, ${intText(animatorHash(lit))})`;
        const v = this.expression(expr);
        if (v.type.k === "int") return `Animator.ParameterOfHash(${a}.controller, ${v.code})`;
        if (v.type.k === "text") return `Animator.ParameterIndex(${a}.controller, ${v.code})`;
        throw this.refuse("PTS0001", expr, `PurrAnimator parameter expects a string or i32 hash, and was ${spoken(v.type)}`);
    }

    private animStateCode(a: string, expr: ts.Expression, layerCode: string): string {
        const lit = textOf(expr);
        if (lit !== null) return `Animator.StateOfHash(${a}.controller, ${intText(animatorHash(lit))}, ${layerCode})`;
        const v = this.expression(expr);
        if (v.type.k === "int") return `Animator.StateOfHash(${a}.controller, ${v.code}, ${layerCode})`;
        if (v.type.k === "text") return `Animator.StateIndex(${a}.controller, ${v.code}, ${layerCode})`;
        throw this.refuse("PTS0001", expr, `PurrAnimator state expects a string or i32 hash, and was ${spoken(v.type)}`);
    }

    private animatorMethod(a: string, tsName: string, name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        this.classes.usesAnimator = true;
        switch (name) {
        case "setTrigger": {
            const [p] = this.args(node, 1);
            this.needs.param(tsName, 2);
            return { code: `Animator.SetValue(${a}, ${this.animParamCode(a, p!)}, 1.0)`, type: VOID };
        }
        case "resetTrigger": {
            const [p] = this.args(node, 1);
            this.needs.param(tsName, 2);
            return { code: `Animator.SetValue(${a}, ${this.animParamCode(a, p!)}, 0.0)`, type: VOID };
        }
        case "setFloat": {
            const args = this.args(node, [2, 4]);
            if (args.length === 3) throw this.refuse("PTS0002", node, "PurrAnimator.setFloat takes (param, value) or (param, value, dampTime, deltaTime)");
            this.needs.param(tsName, 2);
            const p = this.animParamCode(a, args[0]!);
            const v = this.typed(args[1]!, FLOAT);
            if (args.length === 4) {
                return { code: `Animator.SetValue(${a}, ${p}, ${v}, ${this.typed(args[2]!, FLOAT)}, ${this.typed(args[3]!, FLOAT)})`, type: VOID };
            }
            return { code: `Animator.SetValue(${a}, ${p}, ${v})`, type: VOID };
        }
        case "setBool": {
            const [p, v] = this.args(node, 2);
            this.needs.param(tsName, 2);
            return { code: `Animator.SetValue(${a}, ${this.animParamCode(a, p!)}, (${this.typed(v!, BOOL)}) ? 1.0 : 0.0)`, type: VOID };
        }
        case "setInteger": {
            const [p, v] = this.args(node, 2);
            this.needs.param(tsName, 2);
            return { code: `Animator.SetValue(${a}, ${this.animParamCode(a, p!)}, float(${this.typed(v!, INT)}))`, type: VOID };
        }
        case "getFloat": {
            const [p] = this.args(node, 1);
            this.needs.param(tsName, 1);
            return { code: `Animator.Value(${a}, ${this.animParamCode(a, p!)})`, type: FLOAT };
        }
        case "getBool": {
            const [p] = this.args(node, 1);
            this.needs.param(tsName, 1);
            return { code: `(Animator.Value(${a}, ${this.animParamCode(a, p!)}) != 0.0)`, type: BOOL };
        }
        case "getInteger": {
            const [p] = this.args(node, 1);
            this.needs.param(tsName, 1);
            return { code: `int(Animator.Value(${a}, ${this.animParamCode(a, p!)}))`, type: INT };
        }
        case "getCurrentStateInfo":
        case "getNextStateInfo": {
            const [layer] = this.args(node, [0, 1]);
            this.needs.param(tsName, 1);
            return { code: `Animator.Info(${a}, ${layer ? this.typed(layer, INT) : "0"}, ${name === "getNextStateInfo"})`, type: ANIM_STATE_INFO };
        }
        case "getTransitionInfo": {
            const [layer] = this.args(node, [0, 1]);
            this.needs.param(tsName, 1);
            return { code: `Animator.Transitioning(${a}, ${layer ? this.typed(layer, INT) : "0"})`, type: ANIM_TRANSITION_INFO };
        }
        case "isInTransition": {
            const [layer] = this.args(node, [0, 1]);
            this.needs.param(tsName, 1);
            return { code: `Animator.InTransition(${a}, ${layer ? this.typed(layer, INT) : "0"})`, type: BOOL };
        }
        case "getLayerWeight": {
            const [layer] = this.args(node, 1);
            this.needs.param(tsName, 1);
            return { code: `Animator.LayerWeight(${a}, ${this.typed(layer!, INT)})`, type: FLOAT };
        }
        case "setLayerWeight": {
            const [layer, weight] = this.args(node, 2);
            this.needs.param(tsName, 2);
            return { code: `Animator.SetLayerWeight(${a}, ${this.typed(layer!, INT)}, ${this.typed(weight!, FLOAT)})`, type: VOID };
        }
        case "getLayerIndex": {
            const [layerName] = this.args(node, 1);
            this.needs.param(tsName, 1);
            return { code: `Animator.LayerIndex(${a}.controller, ${this.typed(layerName!, TEXT)})`, type: INT };
        }
        case "hasState": {
            const [layer, st] = this.args(node, 2);
            this.needs.param(tsName, 1);
            const lCode = this.typed(layer!, INT);
            return { code: `(${this.animStateCode(a, st!, lCode)} >= 0)`, type: BOOL };
        }
        case "play": {
            const [st, layer, nt] = this.args(node, [1, 3]);
            this.needs.param(tsName, 2);
            const lCode = layer ? this.typed(layer, INT) : "-1";
            const ntCode = nt ? this.typed(nt, FLOAT) : "(0.0 / 0.0)";
            return { code: `Animator.Play(${a}, ${this.animStateCode(a, st!, lCode)}, ${lCode}, ${ntCode})`, type: VOID };
        }
        case "crossFade":
        case "crossFadeInFixedTime": {
            const [st, dur, layer, off] = this.args(node, [2, 4]);
            this.needs.param(tsName, 2);
            const lCode = layer ? this.typed(layer, INT) : "-1";
            const offCode = off ? this.typed(off, FLOAT) : "(0.0 / 0.0)";
            return {
                code: `Animator.CrossFade(${a}, ${this.animStateCode(a, st!, lCode)}, ${this.typed(dur!, FLOAT)}, ${name === "crossFadeInFixedTime"}, ${lCode}, ${offCode})`,
                type: VOID,
            };
        }
        case "rebind": {
            this.args(node, 0);
            this.needs.param(tsName, 2);
            return { code: `Animator.Rebind(${a})`, type: VOID };
        }
        default:
            throw this.refuse("PTS0002", node, `PurrAnimator has no method ${name} in simulated code`);
        }
    }

    private animStateMethod(value: Value, name: string, node: ts.CallExpression): Value {
        this.classes.usesAnimator = true;
        if (name === "isName" || name === "isTag") {
            const [arg] = this.args(node, 1);
            const lit = textOf(arg!);
            if (lit === null) {
                throw this.refuse("PTS0002", arg!, `AnimatorStateInfo.${name} takes a string literal (${name}("Jab"))`);
            }
            const h = intText(animatorHash(lit));
            if (name === "isName") {
                return { code: `(${value.code}.shortNameHash == ${h} || ${value.code}.fullPathHash == ${h})`, type: BOOL };
            }
            return { code: `(${value.code}.tagHash == ${h})`, type: BOOL };
        }
        throw this.refuse("PTS0002", node, `AnimatorStateInfo has isName and isTag, not ${name}`);
    }

    private animTransitionMethod(value: Value, name: string, node: ts.CallExpression): Value {
        this.classes.usesAnimator = true;
        if (name === "isUserName") {
            const [arg] = this.args(node, 1);
            const lit = textOf(arg!);
            if (lit === null) {
                throw this.refuse("PTS0002", arg!, "AnimatorTransitionInfo.isUserName takes a string literal (isUserName(\"Dodge\"))");
            }
            return { code: `(${value.code}.nameHash == ${intText(animatorHash(lit))})`, type: BOOL };
        }
        throw this.refuse("PTS0002", node, `AnimatorTransitionInfo has isUserName, not ${name}`);
    }

    private entityExpr(node: ts.Expression): string {
        if (node.kind === ts.SyntaxKind.ThisKeyword && !this.method.isStatic) return this.self();
        const v = this.expression(node);
        if (v.type.k === "entity" || v.type.k === "defined") return v.code;
        throw this.refuse("PTS0001", node, `expected an entity, got ${spoken(v.type)}`);
    }

    private geoMeshMethod(value: Value, name: string, node: ts.CallExpression): Value {
        this.classes.usesGeometry = true;
        const r = value.code;
        switch (name) {
        case "clear": this.args(node, 0); return { code: `${r}.Clear()`, type: VOID };
        case "addBox": {
            const [c, s] = this.args(node, 2);
            return { code: `${r}.AddBox(${this.typed(c!, VEC3)}, ${this.typed(s!, VEC3)})`, type: VOID };
        }
        case "addGrid": {
            const args = this.args(node, [3, 5]);
            const first = this.expression(args[0]!);
            if (first.type.k === "vec3") {
                if (args.length < 4) throw this.refuse("PTS0002", node, "addGrid(center, size, cellsX, cellsZ[, heights]) takes 4 or 5 arguments");
                const sz = this.typed(args[1]!, VEC2);
                const cx = this.typed(args[2]!, INT), cz = this.typed(args[3]!, INT);
                const h = args.length === 5 && args[4]!.kind !== ts.SyntaxKind.NullKeyword
                    ? this.typed(args[4]!, { k: "list", of: FLOAT }) : "default";
                return { code: `${r}.AddGrid(${first.code}, ${sz}, int2(${cx}, ${cz}), ${h})`, type: VOID };
            }
            const cx = this.coerce(first, INT, args[0]!), cz = this.typed(args[1]!, INT), sz = this.typed(args[2]!, VEC2);
            const h = args.length === 4 && args[3]!.kind !== ts.SyntaxKind.NullKeyword
                ? this.typed(args[3]!, { k: "list", of: FLOAT }) : "default";
            return { code: `${r}.AddGrid(float3(0.0, 0.0, 0.0), ${sz}, int2(${cx}, ${cz}), ${h})`, type: VOID };
        }
        case "addSphere": {
            const [c, rad, rings, segs] = this.args(node, 4);
            return { code: `${r}.AddSphere(${this.typed(c!, VEC3)}, ${this.typed(rad!, FLOAT)}, ${this.typed(rings!, INT)}, ${this.typed(segs!, INT)})`, type: VOID };
        }
        case "addCylinder": {
            const [c, rad, h, segs] = this.args(node, 4);
            return { code: `${r}.AddCylinder(${this.typed(c!, VEC3)}, ${this.typed(rad!, FLOAT)}, ${this.typed(h!, FLOAT)}, ${this.typed(segs!, INT)})`, type: VOID };
        }
        case "append": {
            const [other] = this.args(node, 1);
            return { code: `${r}.Append(${this.typed(other!, GEO_MESH)})`, type: VOID };
        }
        case "weld": {
            const args = this.args(node, [0, 1]);
            const tol = args.length === 1 ? this.typed(args[0]!, FLOAT) : "0.0";
            return { code: `${r}.Weld(${tol})`, type: VOID };
        }
        case "recalculateNormals": this.args(node, 0); return { code: `${r}.RecalculateNormals()`, type: VOID };
        case "recalculateTangents": this.args(node, 0); return { code: `${r}.RecalculateTangents()`, type: VOID };
        case "transform": {
            const [off, rot, sc] = this.args(node, 3);
            return { code: `${r}.Transform(${this.typed(off!, VEC3)}, ${this.typed(rot!, QUAT)}, ${this.typed(sc!, VEC3)})`, type: VOID };
        }
        case "flipWinding": this.args(node, 0); return { code: `${r}.FlipWinding()`, type: VOID };
        case "triangleCount": this.args(node, 0); return { code: `${r}.TriangleCount()`, type: INT };
        case "getBounds": this.args(node, 0); return { code: `${r}.GetBounds()`, type: GEO_BOUNDS };
        case "valid": this.args(node, 0); return { code: `${r}.Valid()`, type: BOOL };
        }
        throw this.refuse("PTS0002", node, `Geometry.Mesh has no method ${name}`);
    }

    private geoBoundsMethod(value: Value, name: string, node: ts.CallExpression): Value {
        this.classes.usesGeometry = true;
        this.args(node, 0);
        if (name === "center") return { code: `${value.code}.Center()`, type: VEC3 };
        if (name === "extents") return { code: `${value.code}.Extents()`, type: VEC3 };
        throw this.refuse("PTS0002", node, `Geometry.Bounds has center() and extents(), not ${name}`);
    }

    private behaviorTreeCall(bt: SimBehaviorTree, name: string, node: ts.CallExpression): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        const [arg] = this.args(node, 1);
        if (arg!.kind !== ts.SyntaxKind.ThisKeyword || this.method.isStatic || this.runsFor !== bt.owner) {
            throw this.refuse("PTS0002", arg!, `${bt.owner.name}.${bt.name}.${name}(this) runs on \`this\` inside ${bt.owner.name}`);
        }
        this.classes.usesBehaviorTrees = true;
        bt.used = true;
        if (name === "reset") {
            this.needs.behaviorAgent = 2;
            return { code: "purrAgent.Reset()", type: VOID };
        }
        this.needs.behaviorAgent = 2;
        this.needs.time = true;
        this.needs.behaviorTrees.add(bt);
        const u = new Needs();
        for (const leaf of bt.leaves) {
            const v = this.tree.variant(leaf, bt.owner, "function");
            this.ctx.use(v);
            const ln = this.helperNeeds.get(v.key);
            if (ln) mergeNeeds(u, ln);
        }
        u.time = false;
        const passed = ["purrAgent", bt.param, "purrTime", ...this.handed(u, bt.owner)];
        return { code: `${bt.run}(${passed.join(", ")})`, type: BEHAVIOR_STATUS };
    }

    /** A method the match's code may call: one with no mark. */
    private unmarked(method: SimMethod, node: ts.CallExpression): void {
        if (method.kind === "helper") return;
        const how = method.kind === "view" ? "a @view is this machine's, which the match never calls"
            : method.kind === "command" ? "a command is the page's to send (runner.goTo(at)); share its code " +
                "through a method both call"
            : "the match calls it itself; share its code through a method both call";
        throw this.refuse("PTS0007", node, `${method.name} is marked: ${how}`);
    }

    /**
     * A method called on another entity of `cls` (target.damage(2)): handed that entity's components, read through the
     * World, or, where it changes them, the names of the Edits its statement is wrapped in. Where classes under `cls`
     * run another body for it, a function that tests the entity's class does (`Unit_takeDamage_any`).
     */
    private otherCall(cls: SimClass, name: string, node: ts.CallExpression, entity: Value, object: ts.Expression): Value {
        const targetMethod = this.tree.method(name, cls)!;
        this.unmarked(targetMethod, node);
        if (targetMethod.isAsync) {
            throw this.refuse("PTS0002", node, `calling an async method on another entity (${object.getText()}.${name}()) ` +
                `isn't built: send an event (${object.getText()}.send(Evt, { ... })) and hear it in an async @on(Evt) method on ${cls.name}`);
        }
        const from = (entity.type as { of: SimClass }).of;
        const text = object.getText();
        const picked = this.tree.dispatch(cls, name);
        if ("any" in picked) return this.anyCall(picked.any, node, entity, from, text);
        const variant = picked.direct;
        const method = variant.method;
        if (method.isAbstract) {
            throw this.refuse("PTS0002", node, `${name} is abstract in ${method.owner.name}, and no class under ` +
                `${cls.name} that can be spawned gives it a body`);
        }
        const needs = this.helperNeeds.get(variant.key) ?? new Needs();
        const owner = method.owner;
        const components = componentsOf(needs, owner);
        const writes = components.some(([, a]) => a === 2) || needs.transform === 2 || needs.body === 2 || needs.capsule === 2;
        if (writes && this.statementCall !== node) {
            throw this.refuse("PTS0002", node, `${method.name} changes ${text}, so it's called on a line of its own ` +
                `(${node.getText()};); a value it gives back while it changes another entity isn't kept yet`);
        }
        const handed = components.length + (needs.transform ? 1 : 0) + (needs.body ? 1 : 0) + (needs.capsule ? 1 : 0) + (needs.entity ? 1 : 0);
        if ((handed > 1 || writes) && !/^[\w.]+$/.test(entity.code)) {
            throw this.refuse("PTS0002", object, `keep ${text} in a const first (const target = ${text};), then ` +
                `call target.${method.name}(...): the call is handed that entity's parts, each named by it`);
        }
        const args = this.args(node, method.params.length).map((a, i) => this.typed(a, method.params[i]!.type));
        this.ctx.use(variant);
        this.needs.time ||= needs.time;
        this.needs.matchTime = Math.max(this.needs.matchTime, needs.matchTime) as Access;
        this.needs.physics = Math.max(this.needs.physics, needs.physics) as Access;
        for (const [statics, access] of needs.statics) this.needs.static(statics, access);
        let world: Access = needs.world;
        const passed: string[] = [];
        const component = (name: string, access: Access, cast: string): string => {
            const row = entity.row;
            if (access === 1 && row && name === row.cls.name) {
                // A loop's entity: its row has it
                this.needs.queries.set(row.cls, true);
                return `${row.name}.purr${name}`;
            }
            world = Math.max(world, access) as Access;
            if (access === 1) return `purrWorld.Get<${name}>(${cast})`;
            const edit = `purrEdit${++this.temps}`;
            this.edits.push(`purrWorld.Edit<${name}>(${cast}, ${edit})`);
            return edit;
        };
        for (const [c, access] of components) passed.push(component(c.name, access, this.cast(entity.code, from, c)));
        if (needs.transform) passed.push(component("Transform", needs.transform, entity.code));
        if (needs.body) passed.push(component("Body", needs.body, entity.code));
        if (needs.capsule) passed.push(component("Capsule", needs.capsule, entity.code));
        if (needs.entity) passed.push(this.cast(entity.code, from, owner));
        if (needs.time) passed.push("purrTime");
        if (needs.matchTime) passed.push("purrMatchTime");
        if (needs.physics) passed.push("purrPhysics");
        for (const statics of sortedStatics(needs)) passed.push(`purr${statics.name}Statics`);
        if (needs.world) passed.push("purrWorld");
        this.needs.world = Math.max(this.needs.world, world) as Access;
        return { code: `${variant.purr}(${[...passed, ...args].join(", ")})`, type: method.returns };
    }

    /** A call through a reference whose classes under it run other bodies: the function that tests which. */
    private anyCall(dispatch: Dispatch, node: ts.CallExpression, entity: Value, from: SimClass, text: string): Value {
        const method = this.tree.method(dispatch.name, dispatch.on)!;
        const { needs, writes } = anyNeeds(dispatch, this.helperNeeds);
        if (writes && this.statementCall !== node) {
            throw this.refuse("PTS0002", node, `${method.name} changes ${text}, so it's called on a line of its own ` +
                `(${node.getText()};); a value it gives back while it changes another entity isn't kept yet`);
        }
        const args = this.args(node, method.params.length).map((a, i) => this.typed(a, method.params[i]!.type));
        this.ctx.useAny(dispatch);
        this.needs.time ||= needs.time;
        this.needs.matchTime = Math.max(this.needs.matchTime, needs.matchTime) as Access;
        this.needs.physics = Math.max(this.needs.physics, needs.physics) as Access;
        for (const [statics, access] of needs.statics) this.needs.static(statics, access);
        this.needs.world = Math.max(this.needs.world, needs.world) as Access;
        const passed = [this.cast(entity.code, from, dispatch.on)];
        if (needs.time) passed.push("purrTime");
        if (needs.matchTime) passed.push("purrMatchTime");
        if (needs.physics) passed.push("purrPhysics");
        for (const statics of sortedStatics(needs)) passed.push(`purr${statics.name}Statics`);
        passed.push("purrWorld");
        return { code: `${dispatch.purr}(${[...passed, ...args].join(", ")})`, type: method.returns };
    }

    /**
     * `x instanceof Harvester`: whether the World's entity has Harvester's component (a class under the reference's),
     * or isn't null (a class at or above it).
     */
    private instanceOf(node: ts.BinaryExpression): Value {
        const cls = this.classAt(node.right);
        if (!cls) {
            throw this.refuse("PTS0002", node.right, "instanceof in simulated code asks whether an entity is of a " +
                "simulated class: x instanceof Harvester");
        }
        if (skipOuter(node.left).kind === ts.SyntaxKind.ThisKeyword) {
            throw this.refuse("PTS0002", node, `this instanceof ${cls.name} asks what the class's own code knows: what ` +
                `differs for a ${cls.name} goes in a method ${cls.name} overrides`);
        }
        const value = this.expression(node.left);
        if (value.type.k === "entity" && !value.type.of) {
            this.needs.world = Math.max(this.needs.world, 1) as Access;
            return { code: `purrWorld.Has<${cls.name}>(${value.code})`, type: BOOL };
        }
        if (value.type.k !== "entity" || !value.type.of) {
            throw this.refuse("PTS0002", node.left, `instanceof asks about a reference to an entity of a simulated class ` +
                `(Unit | null), and this is ${spoken(value.type)}`);
        }
        const of = this.narrowed(node.left, value.type.of);
        if (this.tree.isUnder(of, cls)) return { code: `${value.code} != default`, type: BOOL };
        if (!this.tree.isUnder(cls, of)) {
            throw this.refuse("PTS0002", node, `${node.left.getText()} is a ${of.name}, which is never a ${cls.name}: ` +
                `instanceof asks about a class under ${of.name}`);
        }
        this.needs.world = Math.max(this.needs.world, 1) as Access;
        return { code: `purrWorld.Has<${cls.name}>(${value.code})`, type: BOOL };
    }

    private binary(node: ts.BinaryExpression, want?: PType): Value {
        const op = node.operatorToken.kind;
        const text = node.operatorToken.getText();
        if (isAssignment(op)) throw this.refuse("PTS0002", node, "an assignment is a statement of its own in simulated code");
        if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.BarBarToken) {
            return { code: `${this.condition(node.left)} ${text} ${this.condition(node.right)}`, type: BOOL };
        }
        if (op === ts.SyntaxKind.InstanceOfKeyword) return this.instanceOf(node);
        if (op === ts.SyntaxKind.QuestionQuestionToken) {
            const left = this.expression(node.left, want);
            if (!left.optional) {
                throw this.refuse("PTS0002", node.operatorToken, "?? unwraps a Map.get(key) lookup (map.get(key) ?? fallback)");
            }
            const right = this.expression(node.right, left.type);
            return { code: `(${left.code} ?? ${this.coerce(right, left.type, node.right)})`, type: left.type };
        }
        if (op === ts.SyntaxKind.CommaToken || op === ts.SyntaxKind.InKeyword
            || op === ts.SyntaxKind.AsteriskAsteriskToken) {
            throw this.refuse("PTS0002", node.operatorToken, `${text} isn't built in simulated code` +
                (op === ts.SyntaxKind.AsteriskAsteriskToken ? ": write Math.pow(a, b)" : ""));
        }
        const equality = op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsEqualsToken
            || op === ts.SyntaxKind.EqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsToken;
        if (equality) {
            const isUndef = (e: ts.Expression) => {
                const c = skipOuter(e);
                return ts.isIdentifier(c) && c.text === "undefined" && !this.find("undefined");
            };
            const equal = op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken;
            if (isUndef(node.right)) {
                const l = this.expression(node.left);
                if (l.optional) return { code: `${l.code} ${equal ? "==" : "!="} null`, type: BOOL };
            } else if (isUndef(node.left)) {
                const r = this.expression(node.right);
                if (r.optional) return { code: `${r.code} ${equal ? "==" : "!="} null`, type: BOOL };
            }
        }
        const left = this.expression(node.left, want && isNumber(want) ? undefined : undefined);
        const right = this.expression(node.right, isNumber(left.type) ? undefined : left.type);
        if (equality && (left.type.k === "bodyType" || right.type.k === "bodyType")) {
            const purr = op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken ? "==" : "!=";
            const lCode = left.type.k === "bodyType" ? left.code : this.coerce(left, BODY_TYPE, node.left);
            const rCode = right.type.k === "bodyType" ? right.code : this.coerce(right, BODY_TYPE, node.right);
            return { code: `${lCode} ${purr} ${rCode}`, type: BOOL };
        }
        if (equality && (left.type.k === "rayHit" || right.type.k === "rayHit")) {
            const purr = op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken ? "==" : "!=";
            if (left.type.k === "rayHit" && right.code === "default") return { code: `${left.code}.entity ${purr} default`, type: BOOL };
            if (right.type.k === "rayHit" && left.code === "default") return { code: `${right.code}.entity ${purr} default`, type: BOOL };
        }
        if (left.type.k === "text" || right.type.k === "text") {
            if (op === ts.SyntaxKind.PlusToken) {
                // Text joined with what it shows: text, a number, a boolean
                return { code: `${this.asText(node.left)} + ${this.asText(node.right)}`, type: TEXT };
            }
            if (equality) {
                if (left.type.k !== right.type.k) {
                    throw this.refuse("PTS0002", node, `${spoken(left.type)} and ${spoken(right.type)} aren't compared in ` +
                        "simulated code: String(n) makes a number text");
                }
                const equal = op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken;
                return { code: `${left.code} ${equal ? "==" : "!="} ${right.code}`, type: BOOL };
            }
            const textComparison = op === ts.SyntaxKind.LessThanToken || op === ts.SyntaxKind.LessThanEqualsToken
                || op === ts.SyntaxKind.GreaterThanToken || op === ts.SyntaxKind.GreaterThanEqualsToken;
            if (textComparison && left.type.k === "text" && right.type.k === "text") {
                return { code: `${left.code}.CompareTo(${right.code}) ${text} 0`, type: BOOL };
            }
            throw this.refuse("PTS0002", node.operatorToken, `${text} isn't one of text's in simulated code: text is ` +
                "joined with + and compared with ===, !==, <, <=, >, >=");
        }
        if (left.type.k === "list" || right.type.k === "list"
            || left.type.k === "map" || right.type.k === "map"
            || left.type.k === "set" || right.type.k === "set") {
            const kind = left.type.k === "list" || right.type.k === "list" ? "lists"
                : left.type.k === "map" || right.type.k === "map" ? "Maps" : "Sets";
            throw this.refuse("PTS0002", node, `${text} on ${kind} isn't built in simulated code` +
                (text.startsWith("=") || text.startsWith("!") ? `: TypeScript asks if they're the same object, which the ` +
                    "match doesn't keep (each is a value); compare their sizes and entries" : ""));
        }
        const leftValue = left.whole !== undefined && right.type.k === "int" ? this.expression(node.left, INT) : left;
        const rightValue = right.whole !== undefined && leftValue.type.k === "int" ? this.expression(node.right, INT) : right;
        if (equality) {
            const purr = op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken ? "==" : "!=";
            if (isVector(leftValue.type) || leftValue.type.k === "quat") {
                throw this.refuse("PTS0002", node, `${text} on two ${leftValue.type.k === "quat" ? "Quat" : "Vec"}s asks if ` +
                    `they're the same object, which the match doesn't keep: compare their values, a.equals(b)`);
            }
            if (isNumber(leftValue.type) && isNumber(rightValue.type)) {
                const type = this.arith(leftValue, rightValue);
                return { code: `${this.operand(leftValue, type, node.left)} ${purr} ${this.operand(rightValue, type, node.right)}`,
                         type: BOOL };
            }
            const isEntLike = (t: PType) => t.k === "entity" || t.k === "defined";
            const same = (leftValue.type.k === "enum" ? sameType(leftValue.type, rightValue.type) : leftValue.type.k === rightValue.type.k)
                || (isEntLike(leftValue.type) && (isEntLike(rightValue.type) || rightValue.code === "default"))
                || (isEntLike(rightValue.type) && (isEntLike(leftValue.type) || leftValue.code === "default"));
            if (!same) {
                throw this.refuse("PTS0002", node, `${spoken(leftValue.type)} and ${spoken(rightValue.type)} aren't ` +
                    "compared in simulated code");
            }
            return { code: `${leftValue.code} ${purr} ${rightValue.code}`, type: BOOL };
        }
        const comparison = op === ts.SyntaxKind.LessThanToken || op === ts.SyntaxKind.LessThanEqualsToken
            || op === ts.SyntaxKind.GreaterThanToken || op === ts.SyntaxKind.GreaterThanEqualsToken;
        if (comparison && leftValue.type.k === "enum" && sameType(leftValue.type, rightValue.type)) {
            return { code: `${leftValue.code} ${text} ${rightValue.code}`, type: BOOL };
        }
        if (!isNumber(leftValue.type) || !isNumber(rightValue.type)) {
            const vectors = isVector(leftValue.type) || isVector(rightValue.type);
            throw this.refuse("PTS0002", node, vectors ? `${text} isn't a Vec's: write a.${opMethod(op)}(b)`
                : `${text} works on numbers, and this is ${spoken(isNumber(leftValue.type) ? rightValue.type : leftValue.type)}`);
        }
        const type = this.arith(leftValue, rightValue);
        if (comparison) {
            return { code: `${this.operand(leftValue, type, node.left)} ${text} ${this.operand(rightValue, type, node.right)}`,
                     type: BOOL };
        }
        const bitwise = op === ts.SyntaxKind.AmpersandToken || op === ts.SyntaxKind.BarToken
            || op === ts.SyntaxKind.CaretToken || op === ts.SyntaxKind.LessThanLessThanToken
            || op === ts.SyntaxKind.GreaterThanGreaterThanToken;
        if (bitwise) {
            const bwLeft = left.whole !== undefined ? this.expression(node.left, INT) : leftValue;
            const bwRight = right.whole !== undefined ? this.expression(node.right, INT) : rightValue;
            if (bwLeft.type.k !== "int" || bwRight.type.k !== "int") {
                throw this.refuse("PTS0002", node, `${text} is of whole numbers: the match's are i32s (hp: i32)`);
            }
            return { code: `${bwLeft.code} ${text} ${bwRight.code}`, type: INT };
        }
        if (op === ts.SyntaxKind.SlashToken && type.k === "int") {
            // TypeScript's / of two whole numbers gives a fraction: so does the match's
            return { code: `float(${leftValue.code}) / ${rightValue.code}`, type: FLOAT };
        }
        if (op === ts.SyntaxKind.PercentToken && type.k !== "int") {
            throw this.refuse("PTS0002", node, "% of numbers that aren't both i32s isn't built yet: write " +
                "a - Math.trunc(a / b) * b");
        }
        if (![ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken, ts.SyntaxKind.AsteriskToken, ts.SyntaxKind.SlashToken,
              ts.SyntaxKind.PercentToken].includes(op)) {
            throw this.refuse("PTS0002", node.operatorToken, `${text} isn't built in simulated code`);
        }
        const wholeResult = op !== ts.SyntaxKind.SlashToken
            && (leftValue.type.k === "int" || leftValue.whole !== undefined || leftValue.rounded)
            && (rightValue.type.k === "int" || rightValue.whole !== undefined || rightValue.rounded);
        return {
            code: `${this.operand(leftValue, type, node.left)} ${text} ${this.operand(rightValue, type, node.right)}`,
            type,
            ...(type.k === "float" && wholeResult ? { rounded: true } : {}),
        };
    }

    private prefix(node: ts.PrefixUnaryExpression, want?: PType): Value {
        if (node.operator === ts.SyntaxKind.ExclamationToken) {
            const inner = this.expression(node.operand, BOOL);
            if (inner.type.k === "rayHit") return { code: `${inner.code}.entity == default`, type: BOOL };
            if (inner.type.k !== "bool") {
                throw this.refuse("PTS0002", node.operand, `a condition is a boolean, and this is ${spoken(inner.type)}: compare it ` +
                    "(x !== 0, other !== null)");
            }
            return { code: `!${inner.code}`, type: BOOL };
        }
        if (node.operator === ts.SyntaxKind.MinusToken) {
            if (ts.isNumericLiteral(node.operand)) return this.number(`-${node.operand.text}`, node, want);
            const value = this.expression(node.operand, want);
            if (isNumber(value.type) || isVector(value.type))
                return { code: value.code.startsWith("-") ? `-(${value.code})` : `-${value.code}`, type: value.type };
            throw this.refuse("PTS0002", node, `- works on numbers, and this is ${spoken(value.type)}`);
        }
        if (node.operator === ts.SyntaxKind.PlusToken) return this.numeric(node.operand, want);
        if (node.operator === ts.SyntaxKind.TildeToken) {
            const value = this.expression(node.operand, INT);
            if (value.type.k !== "int") throw this.refuse("PTS0002", node, "~ is of whole numbers: the match's are i32s");
            return { code: `~${value.code}`, type: INT };
        }
        throw this.refuse("PTS0002", node, "++ and -- are statements of their own in simulated code");
    }

    /** The type two numbers are worked in: i32 when both are (or an i32 with an integer literal), f32 otherwise. */
    private arith(a: Value, b: Value): PType {
        if (a.type.k === "int" && (b.type.k === "int" || b.whole !== undefined)) return INT;
        if (b.type.k === "int" && (a.type.k === "int" || a.whole !== undefined)) return INT;
        return FLOAT;
    }

    private common(a: Value, b: Value, node: ts.Node): PType {
        if (isNumber(a.type) && isNumber(b.type)) return this.arith(a, b);
        if (a.type.k === "entity" && b.code === "default") return a.type;
        if (b.type.k === "entity" && a.code === "default") return b.type;
        if (a.type.k !== b.type.k || (a.type.k === "enum" && !sameType(a.type, b.type))) {
            throw this.refuse("PTS0002", node, `the two sides are ${spoken(a.type)} and ${spoken(b.type)}: give both one type`);
        }
        return a.type;
    }

    /** A value where a number of `type` is: an i32 in an f32's place as it is (Purr widens it). */
    private operand(value: Value, type: PType, _node: ts.Node): string {
        if (type.k === "int") {
            if (value.whole !== undefined) return intText(value.whole);
            if (value.rounded) return `int(${value.code})`;
        }
        if (type.k === "float" && value.whole !== undefined && value.type.k === "int") return floatText(value.whole);
        return value.code;
    }

    /** A value given to a place of `type` (a variable, a field, a parameter): said where it can't be. */
    private coerce(value: Value, type: PType, node: ts.Node): string {
        if (value.optional) {
            throw this.refuse("PTS0002", node, `this may be undefined: unwrap it with ?? (${node.getText()} ?? fallback) or check !== undefined`);
        }
        if (type.k === "bodyType") {
            if (value.type.k === "bodyType") return value.code;
            if (value.textLiteral !== undefined) {
                const bt = bodyTypePurr(value.textLiteral);
                if (bt) return bt;
            }
            throw this.refuse("PTS0001", node, `expected a BodyType ("static", "kinematic" or "dynamic"), and was ${spoken(value.type)}`);
        }
        if (type.k === "rayHit" && value.code === "default") return "default";
        if (type.k === "defined" && value.code === "default") return "default";
        if (type.k === "int") {
            if (value.type.k === "int") return value.code;
            if (value.whole !== undefined) return intText(value.whole);
            if (value.rounded) return `int(${value.code})`;
            if (value.type.k === "float") {
                throw this.refuse("PTS0005", node, `this is an i32, and ${node.getText()} may be a fraction: say how ` +
                    `it's made whole, Math.trunc(${node.getText()}) (or floor, round, ceil)`);
            }
        }
        if (type.k === "float" && isNumber(value.type)) return value.whole !== undefined ? floatText(value.whole) : value.code;
        if (type.k === "entity" && value.type.k === "defined") {
            if (!type.of) return value.code;
            if (value.type.of.slots.some(s => s.kind === "simulated" && this.tree.isUnder(s.cls, type.of!))) {
                return `Entity<${type.of.name}>(${value.code})`;
            }
            throw this.refuse("PTS0001", node, `this is ${spoken(value.type)}, where ${spoken(type)} is`);
        }
        if (type.k === "entity" && value.type.k === "entity") {
            if (value.code === "default" || !type.of || value.type.of === type.of) return value.code;
            // A Harvester where a Unit is: said, as Purr asks, and nothing is checked
            if (value.type.of && this.tree.isUnder(value.type.of, type.of)) return `Entity<${type.of.name}>(${value.code})`;
            if (!value.type.of) return `Entity<${type.of.name}>(${value.code})`;
            throw this.refuse("PTS0001", node, `this is ${spoken(value.type)}, where ${spoken(type)} is`);
        }
        if ((type.k === "list" || type.k === "map" || type.k === "set" || type.k === "enum") && value.type.k === type.k && !sameType(type, value.type)) {
            throw this.refuse("PTS0001", node, `this is ${spoken(value.type)}, where ${spoken(type)} is`);
        }
        if (type.k === value.type.k) return value.code;
        throw this.refuse("PTS0001", node, `this is ${spoken(value.type)}, where ${spoken(type)} is`);
    }

    // ---------------------------------------------------------------------------------------------------- names

    private self(): string {
        if (this.inHelper) {
            this.needs.entity = true;
            return "purrEntity";
        }
        if (!this.hasMatchedEntity) {
            throw new Refused("static method without component parameters has no matched entity");
        }
        return "this";
    }

    /** This entity, where a function of `owner`'s takes it: an Entity<Unit> said so from this code's own. */
    private entityAs(owner: SimClass): string {
        const self = this.self();
        return owner === this.owner ? self : `Entity<${owner.name}>(${self})`;
    }

    /** That the code reaches this entity's component of `cls`, as it does: purrSelf for its own class. */
    private need(cls: SimClass, access: Access): void {
        if (cls === this.owner) this.needs.self = Math.max(this.needs.self, access) as Access;
        else this.needs.component(cls, access);
    }

    private componentName(cls: SimClass): string {
        return componentName(cls, this.owner);
    }

    /** A reference of `from` where one of `to` is: `Entity<Harvester>(target)`, which checks nothing. */
    private cast(code: string, from: SimClass, to: SimClass): string {
        return from === to ? code : `Entity<${to.name}>(${code})`;
    }

    /** The class TypeScript knows a reference of `of` is where it's read: a class under it after instanceof. */
    private narrowed(node: ts.Expression, of: SimClass): SimClass {
        const type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(node));
        const cls = this.classes.classOf(type.getSymbol());
        return cls && cls !== of && this.tree.isUnder(cls, of) ? cls : of;
    }

    /** The Simulated class TypeScript narrowed an untyped `Entity` (`e.other`, `hit.entity`) to after `instanceof`. */
    private narrowedAny(node: ts.Expression): SimClass | null {
        const type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(node));
        const cls = this.classes.classOf(type.getSymbol());
        return cls?.kind === "simulated" ? cls : null;
    }

    /** Whether `node` names a simulated class with a static `name`. */
    private staticAt(node: ts.Expression, name: string): boolean {
        const cls = this.classAt(node);
        return !!cls && !!this.tree.staticField(name, cls);
    }

    private find(name: string): Local | undefined {
        for (let i = this.scopes.length - 1; i >= 0; i--) {
            const local = this.scopes[i]!.get(name);
            if (local) return local;
        }
        return undefined;
    }

    private checkName(name: string, at: ts.Node): void {
        if (/^purr[A-Z0-9_]/.test(name)) {
            throw this.refuse("PTS0006", at, `${name}: names that start with purr and a capital are the lowering's own; ` +
                "rename it");
        }
        if (this.find(name)) {
            throw this.refuse("PTS0002", at, `${name} is declared again inside the scope of another ${name}, which ` +
                "simulated code doesn't: rename one");
        }
    }

    private declare(name: string, type: PType, at: ts.Node, rounded = false, given = false,
                    componentParam?: { readonly tsName: string; readonly kind: "simulated" | "physics" | "animator" },
                    optional = false): string {
        this.checkName(name, at);
        const purr = purrLocal(name, this.classes.all);
        this.scopes[this.scopes.length - 1]!.set(name, {
            purr, type, ...(rounded ? { rounded } : {}), ...(given ? { given } : {}),
            ...(componentParam ? { componentParam } : {}), ...(optional ? { optional } : {}),
        });
        return purr;
    }

    private refuse(code: string, node: ts.Node, message: string): Refused {
        this.problems.push(problemAt(code, node, message));
        return new Refused(message);
    }
}

/** The statics a method reaches, in one order: its parameters' and its calls' arguments'. */
export function sortedStatics(needs: Needs): SimClass[] {
    return [...needs.statics.keys()].sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}

function isAssignment(kind: ts.SyntaxKind): boolean {
    return kind >= ts.SyntaxKind.FirstAssignment && kind <= ts.SyntaxKind.LastAssignment;
}

function isNumber(type: PType): boolean {
    return type.k === "float" || type.k === "int";
}

function isVector(type: PType): boolean {
    return type.k === "vec2" || type.k === "vec3";
}

function opMethod(op: ts.SyntaxKind): string {
    switch (op) {
    case ts.SyntaxKind.PlusToken: return "add";
    case ts.SyntaxKind.MinusToken: return "sub";
    case ts.SyntaxKind.AsteriskToken: return "scale";
    case ts.SyntaxKind.SlashToken: return "div";
    default: return "equals";
    }
}

/** A number as Purr's float literal: the same 32-bit value, with a point so it's never an int. */
export function floatText(value: number): string {
    if (Object.is(value, -0)) return "-0.0";
    let text = String(value);
    // Large integers already have an exponent. toFixed preserves it, and appending .0 would corrupt it.
    if (/e\+/i.test(text)) return text;
    if (/e/i.test(text)) {
        text = value.toFixed(Math.min(100, Math.max(0, -Math.floor(Math.log10(Math.abs(value))) + 17)));
        text = text.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, ".0");
    }
    return /[.]/.test(text) ? text : `${text}.0`;
}

/** The text a string literal or a template with no `${}` holds, or null for anything else. */
export function textOf(node: ts.Expression): string | null {
    while (ts.isParenthesizedExpression(node)) node = node.expression;
    return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? node.text : null;
}

/** Text as Purr's literal: its escapes are \", \\, \n, \r and \t; other control characters it can't write. */
export function purrText(text: string): string | null {
    let out = "";
    for (const c of text) {
        const code = c.codePointAt(0)!;
        if (c === "\"" || c === "\\") out += `\\${c}`;
        else if (c === "\n") out += "\\n";
        else if (c === "\r") out += "\\r";
        else if (c === "\t") out += "\\t";
        else if (code < 0x20 || code === 0x7f || (code >= 0xd800 && code <= 0xdfff)) return null;
        else out += c;
    }
    return `"${out}"`;
}

/** A type's zero as Purr writes it, for an element of a list written out. */
export function zeroOf(type: PType): string {
    switch (type.k) {
    case "int": return "0";
    case "float": return "0.0";
    case "bool": return "false";
    case "text": return "\"\"";
    default: return "default";
    }
}

/** Functions the lowering's code calls where TypeScript's meaning takes more than one of Purr's: written once. */
export const SUPPORT: Readonly<Record<string, readonly string[]>> = {
    purrChunkKey: [
        "/// Stable storage key for a chunk (`chunk:x,y,z:dim`).",
        "string purrChunkKey(Chunks.Chunk c)",
        "{",
        "    return \"chunk:\" + c.at.x + \",\" + c.at.y + \",\" + c.at.z + \":\" + c.dimension;",
        "}",
    ],
    purrVisSetGroup: [
        "void purrVisSetGroup(mut World world, Entity e, VisibilityGroup g)",
        "{",
        "    if (world.Has<Visibility>(e))",
        "    {",
        "        world.Edit<Visibility>(e, v) { v.group = g; }",
        "    }",
        "    else",
        "    {",
        "        e.Add(Visibility { group = g });",
        "    }",
        "}",
    ],
    purrNavFromMesh: [
        "Navigation.NavMesh purrNavFromMesh(Geometry.Mesh mesh)",
        "{",
        "    mut Navigation.NavMesh nav = default;",
        "    nav.vertices = mesh.vertices;",
        "    nav.indices = mesh.indices;",
        "    nav.Build();",
        "    return nav;",
        "}",
    ],
    purrNavNearest: [
        "struct PurrNavNearest { bool found; int triangle; float3 point; }",
        "PurrNavNearest purrNavNearest(Navigation.NavMesh nav, float3 p, int mask)",
        "{",
        "    int tri = nav.Nearest(p, mask, out var pt);",
        "    return PurrNavNearest { found = tri >= 0, triangle = tri, point = pt };",
        "}",
    ],
    purrNavFindPath: [
        "struct PurrNavPath { Navigation.PathStatus status; List<float3> corners; }",
        "PurrNavPath purrNavFindPath(Navigation.NavMesh nav, float3 from, float3 to, int mask)",
        "{",
        "    mut List<float3> corners = [];",
        "    Navigation.PathStatus st = nav.FindPath(from, to, mask, corners);",
        "    return PurrNavPath { status = st, corners = corners };",
        "}",
    ],
    purrNavRaycast: [
        "struct PurrNavHit { bool hit; float3 point; }",
        "PurrNavHit purrNavRaycast(Navigation.NavMesh nav, float3 from, float3 to, int mask)",
        "{",
        "    bool blocked = nav.Raycast(from, to, mask, out var pt);",
        "    return PurrNavHit { hit = blocked, point = pt };",
        "}",
    ],
    purrTextSlice: [
        "/// TypeScript's text.slice(start, end): a start or an end under 0 counts from the end.",
        "string purrTextSlice(string text, int start, int end)",
        "{",
        "    int count = text.length;",
        "    int from = start < 0 ? Math.Max(count + start, 0) : Math.Min(start, count);",
        "    int to = end < 0 ? Math.Max(count + end, 0) : Math.Min(end, count);",
        "    return text.Substring(from, Math.Max(to - from, 0));",
        "}",
    ],
    purrTextTrim: [
        "/// TypeScript's text.trim(): strips leading and trailing ASCII whitespace.",
        "string purrTextTrim(string text)",
        "{",
        "    int count = text.length;",
        "    mut int from = 0;",
        "    while (from < count && (text[from] == ' ' || text[from] == '\\t' || text[from] == '\\n' || text[from] == '\\r')) from++;",
        "    mut int to = count;",
        "    while (to > from && (text[to - 1] == ' ' || text[to - 1] == '\\t' || text[to - 1] == '\\n' || text[to - 1] == '\\r')) to--;",
        "    return text.Substring(from, to - from);",
        "}",
    ],
    purrInside: [
        "List<Entity> purrInside(Physics physics, Entity sensor)",
        "{",
        "    if (physics.Inside(sensor, out var found)) return found;",
        "    return [];",
        "}",
    ],
    // 3D CharacterController wrappers
    purrMoveCharacter: [
        "int purrMoveCharacter(Physics physics, mut Body body, mut CharacterController controller, Capsule capsule, float3 motion, float dt)",
        "{",
        "    body.position = physics.Move(controller, capsule, body.position, motion, dt);",
        "    return controller.collisionFlags;",
        "}",
    ],
    purrSimpleMoveCharacter: [
        "bool purrSimpleMoveCharacter(Physics physics, mut Body body, mut CharacterController controller, Capsule capsule, float3 speed, float dt)",
        "{",
        "    body.position = physics.SimpleMove(controller, capsule, body.position, speed, dt);",
        "    return (controller.collisionFlags & 4) != 0;",
        "}",
    ],
    // 3D Physics (Box3D) query wrappers
    purrRaycast3D: [
        "RayHit purrRaycast3D(Physics physics, float3 from, float3 to, Body ignore, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.Raycast(from, to, out var hit, ignore, includeSensors, filter)) return hit;",
        "    return default;",
        "}",
    ],
    purrRaycastAll3D: [
        "List<RayHit> purrRaycastAll3D(Physics physics, float3 from, float3 to, Body ignore, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.RaycastAll(from, to, out var hits, ignore, includeSensors, filter)) return hits;",
        "    return [];",
        "}",
    ],
    ...Object.fromEntries(["Box", "Sphere", "Capsule"].flatMap(shape => [
        [`purrCast${shape}3D`, [
            `RayHit purrCast${shape}3D(Physics physics, ${shape} shape, float3 from, quaternion rotation, float3 to, Body ignore, bool includeSensors, bool includeStart, QueryFilter filter)`,
            "{",
            "    if (physics.Cast(shape, from, rotation, to, out var hit, ignore, includeSensors, includeStart, filter)) return hit;",
            "    return default;",
            "}",
        ]],
        [`purrCastAll${shape}3D`, [
            `List<RayHit> purrCastAll${shape}3D(Physics physics, ${shape} shape, float3 from, quaternion rotation, float3 to, Body ignore, bool includeSensors, QueryFilter filter)`,
            "{",
            "    if (physics.CastAll(shape, from, rotation, to, out var hits, ignore, includeSensors, filter)) return hits;",
            "    return [];",
            "}",
        ]],
        [`purrOverlap${shape}3D`, [
            `List<Entity> purrOverlap${shape}3D(Physics physics, ${shape} shape, float3 at, quaternion rotation, bool includeSensors, QueryFilter filter)`,
            "{",
            "    if (physics.Overlap(shape, at, rotation, out var found, includeSensors, filter)) return found;",
            "    return [];",
            "}",
        ]],
    ])),
    // 2D Physics (Box2D) query wrappers
    purrRaycast2D: [
        "RayHit purrRaycast2D(Physics physics, float2 from, float2 to, Body ignore, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.Raycast(from, to, out var hit, ignore, includeSensors, filter)) return hit;",
        "    return default;",
        "}",
    ],
    purrRaycastAll2D: [
        "List<RayHit> purrRaycastAll2D(Physics physics, float2 from, float2 to, Body ignore, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.RaycastAll(from, to, out var hits, ignore, includeSensors, filter)) return hits;",
        "    return [];",
        "}",
    ],
    ...Object.fromEntries(["Box", "Circle", "Capsule", "Polygon", "Segment"].flatMap(shape => [
        [`purrCast${shape}2D`, [
            `RayHit purrCast${shape}2D(Physics physics, ${shape} shape, float2 from, float angle, float2 to, Body ignore, bool includeSensors, QueryFilter filter, float skin)`,
            "{",
            "    if (physics.Cast(shape, from, angle, to, out var hit, ignore, includeSensors, filter, skin)) return hit;",
            "    return default;",
            "}",
        ]],
        [`purrCastAll${shape}2D`, [
            `List<RayHit> purrCastAll${shape}2D(Physics physics, ${shape} shape, float2 from, float angle, float2 to, Body ignore, bool includeSensors, QueryFilter filter, float skin)`,
            "{",
            "    if (physics.CastAll(shape, from, angle, to, out var hits, ignore, includeSensors, filter, skin)) return hits;",
            "    return [];",
            "}",
        ]],
    ])),
    ...Object.fromEntries(["Box", "Circle", "Capsule", "Polygon"].map(shape => [
        `purrOverlap${shape}2D`, [
            `List<Entity> purrOverlap${shape}2D(Physics physics, ${shape} shape, float2 at, float angle, bool includeSensors, QueryFilter filter)`,
            "{",
            "    if (physics.Overlap(shape, at, angle, out var found, includeSensors, filter)) return found;",
            "    return [];",
            "}",
        ],
    ])),
    purrOverlapPoint2D: [
        "List<Entity> purrOverlapPoint2D(Physics physics, float2 at, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.OverlapPoint(at, out var found, includeSensors, filter)) return found;",
        "    return [];",
        "}",
    ],
    // Lag-compensated (Rewind) 3D & 2D physics query wrappers
    purrRewindRaycast3D: [
        "RayHit purrRewindRaycast3D(Physics physics, ViewTime viewTime, float3 from, float3 to, Body ignore, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.Rewind(viewTime, out var rw) && rw.Raycast(from, to, out var hit, ignore, includeSensors, filter)) return hit;",
        "    return default;",
        "}",
    ],
    purrRewindRaycastAll3D: [
        "List<RayHit> purrRewindRaycastAll3D(Physics physics, ViewTime viewTime, float3 from, float3 to, Body ignore, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.Rewind(viewTime, out var rw) && rw.RaycastAll(from, to, out var hits, ignore, includeSensors, filter)) return hits;",
        "    return [];",
        "}",
    ],
    ...Object.fromEntries(["Box", "Sphere", "Capsule"].flatMap(shape => [
        [`purrRewindCast${shape}3D`, [
            `RayHit purrRewindCast${shape}3D(Physics physics, ViewTime viewTime, ${shape} shape, float3 from, quaternion rotation, float3 to, Body ignore, bool includeSensors, bool includeStart, QueryFilter filter)`,
            "{",
            "    if (physics.Rewind(viewTime, out var rw) && rw.Cast(shape, from, rotation, to, out var hit, ignore, includeSensors, includeStart, filter)) return hit;",
            "    return default;",
            "}",
        ]],
        [`purrRewindCastAll${shape}3D`, [
            `List<RayHit> purrRewindCastAll${shape}3D(Physics physics, ViewTime viewTime, ${shape} shape, float3 from, quaternion rotation, float3 to, Body ignore, bool includeSensors, QueryFilter filter)`,
            "{",
            "    if (physics.Rewind(viewTime, out var rw) && rw.CastAll(shape, from, rotation, to, out var hits, ignore, includeSensors, filter)) return hits;",
            "    return [];",
            "}",
        ]],
        [`purrRewindOverlap${shape}3D`, [
            `List<Entity> purrRewindOverlap${shape}3D(Physics physics, ViewTime viewTime, ${shape} shape, float3 at, quaternion rotation, bool includeSensors, QueryFilter filter)`,
            "{",
            "    if (physics.Rewind(viewTime, out var rw) && rw.Overlap(shape, at, rotation, out var found, includeSensors, filter)) return found;",
            "    return [];",
            "}",
        ]],
    ])),
    purrRewindRaycast2D: [
        "RayHit purrRewindRaycast2D(Physics physics, ViewTime viewTime, float2 from, float2 to, Body ignore, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.Rewind(viewTime, out var rw) && rw.Raycast(from, to, out var hit, ignore, includeSensors, filter)) return hit;",
        "    return default;",
        "}",
    ],
    purrRewindRaycastAll2D: [
        "List<RayHit> purrRewindRaycastAll2D(Physics physics, ViewTime viewTime, float2 from, float2 to, Body ignore, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.Rewind(viewTime, out var rw) && rw.RaycastAll(from, to, out var hits, ignore, includeSensors, filter)) return hits;",
        "    return [];",
        "}",
    ],
    ...Object.fromEntries(["Box", "Circle", "Capsule", "Polygon", "Segment"].flatMap(shape => [
        [`purrRewindCast${shape}2D`, [
            `RayHit purrRewindCast${shape}2D(Physics physics, ViewTime viewTime, ${shape} shape, float2 from, float angle, float2 to, Body ignore, bool includeSensors, QueryFilter filter, float skin)`,
            "{",
            "    if (physics.Rewind(viewTime, out var rw) && rw.Cast(shape, from, angle, to, out var hit, ignore, includeSensors, filter, skin)) return hit;",
            "    return default;",
            "}",
        ]],
        [`purrRewindCastAll${shape}2D`, [
            `List<RayHit> purrRewindCastAll${shape}2D(Physics physics, ViewTime viewTime, ${shape} shape, float2 from, float angle, float2 to, Body ignore, bool includeSensors, QueryFilter filter, float skin)`,
            "{",
            "    if (physics.Rewind(viewTime, out var rw) && rw.CastAll(shape, from, angle, to, out var hits, ignore, includeSensors, filter, skin)) return hits;",
            "    return [];",
            "}",
        ]],
    ])),
    ...Object.fromEntries(["Box", "Circle", "Capsule", "Polygon"].map(shape => [
        `purrRewindOverlap${shape}2D`, [
            `List<Entity> purrRewindOverlap${shape}2D(Physics physics, ViewTime viewTime, ${shape} shape, float2 at, float angle, bool includeSensors, QueryFilter filter)`,
            "{",
            "    if (physics.Rewind(viewTime, out var rw) && rw.Overlap(shape, at, angle, out var found, includeSensors, filter)) return found;",
            "    return [];",
            "}",
        ],
    ])),
    purrRewindOverlapPoint2D: [
        "List<Entity> purrRewindOverlapPoint2D(Physics physics, ViewTime viewTime, float2 at, bool includeSensors, QueryFilter filter)",
        "{",
        "    if (physics.Rewind(viewTime, out var rw) && rw.OverlapPoint(at, out var found, includeSensors, filter)) return found;",
        "    return [];",
        "}",
    ],
};

function animatorHash(name: string): number {
    const bytes = new TextEncoder().encode(name);
    let crc = 0xFFFFFFFF;
    for (const b of bytes) {
        crc ^= b;
        for (let k = 0; k < 8; k++) {
            crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1;
        }
    }
    return (~crc) | 0;
}

export function intText(h: number): string {
    return h === -2147483648 ? "(-2147483647 - 1)" : String(h);
}

function skipOuter(node: ts.Expression): ts.Expression {
    while (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) node = node.expression;
    return node;
}

/** Whether a case's statements end where the next case can't be reached from it. */
function endsInJump(statements: ts.NodeArray<ts.Statement>): boolean {
    const last = statements[statements.length - 1];
    if (!last) return false;
    if (ts.isBreakStatement(last) || ts.isReturnStatement(last) || ts.isContinueStatement(last)) return true;
    return ts.isBlock(last) && endsInJump(last.statements);
}
