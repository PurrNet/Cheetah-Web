// Reads the simulated classes of a program (notes/three/typescript.md, What you write): each class that extends
// @purrnet/simulation's Simulated or Input, its fields and methods, with what's refused at its place.

import type { Shared } from "../shared.js";
import ts from "@typescript/typescript6";
import {
    parseAnimatorController,
    type SimAnimatorController,
} from "./animator.js";
import {
    ANIMATOR, ANIM_STATE_INFO, ANIM_TRANSITION_INFO, AUDIENCE, BEHAVIOR_STATUS, BODY_TYPE, BOOL, CHUNK, FLOAT, GEO_BOUNDS, GEO_MESH, INT, INT3, NAV_HIT, NAV_MESH, NAV_NEAREST, NAV_PATH, NAV_PATH_STATUS, PLAYER, QUAT, TEXT, VEC2, VEC3, VISIBILITY_GROUP, VOID,
    docOf, problemAt, purrType, purrWord, sameType, spoken,
    type MethodKind, type PType, type Problem, type SimBehaviorTree, type SimClass, type SimEntity, type SimEntitySlot,
    type SimField, type SimMethod, type SimParam,
} from "./model.js";
import {
    PHYSICS2D_EVENTS, PHYSICS3D_EVENTS, physicsComponentFromOwn, type PhysicsDim,
} from "./physics.js";

// The page binds these types by their original names. Unlike field names they cannot be escaped.
const reservedTypes = new Set([
    "bool", "byte", "char", "int", "long", "float", "double", "string",
    "int2", "int3", "int4", "float2", "float3", "float4", "double2", "double3",
    "double4", "double2x2", "double3x3", "double4x4", "quaternion", "float2x2", "float3x3", "float4x4",
    "Entity", "LocalEntity", "PlayerID", "Color", "Rect", "Resident", "Task", "LocalTask",
    "Math", "Devices", "Spawn", "Send", "Scene", "Frame", "File", "Directory",
    "Path", "Application", "Storage", "Web", "Json", "Action", "Debug", "Transform",
    "Visibility", "VisibilityGroup", "Audience", "Shards", "defined", "define", "World", "Time",
    "ViewTime", "Random", "Owner", "Prediction", "IOError", "Vertex", "Vertex3", "WorkerPriority",
    "SessionState", "DisconnectReason", "Session", "EarlySpawned", "Destroyed", "Shown", "Hidden", "PlayerJoined",
    "PlayerLeft", "Connected", "Disconnected", "Forgotten", "Main", "component", "singleton", "system",
    "mut", "var", "with", "without", "if", "else", "return", "true",
    "false", "switch", "case", "default", "break", "while", "for", "foreach",
    "parallel", "indexed", "continue", "this", "fail", "try", "await", "is",
    "null",
]);

/** Where @purrnet/simulation's own declarations are: what a name of the game's code is checked against. */
const OWN_FILE = /[\\/]simulation[\\/](?:dist|src)[\\/](authoring|types|math|physics3d|physics2d|simulation|geometry|chunks|behavior-trees|animator|visibility|navigation)\.(?:d\.ts|ts)$/;

/** The name @purrnet/simulation exports `symbol` as, or undefined for a symbol of anything else. */
export function ownName(checker: ts.TypeChecker, symbol: ts.Symbol | undefined): string | undefined {
    if (!symbol) return undefined;
    if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    const declaration = symbol.declarations?.[0];
    if (!declaration || !OWN_FILE.test(declaration.getSourceFile().fileName)) return undefined;
    // A member of a namespace (Events.PlayerJoined) is named by its namespace too
    const parent = (symbol as { parent?: ts.Symbol }).parent;
    if (parent && parent.flags & ts.SymbolFlags.Module && !(parent.flags & ts.SymbolFlags.ValueModule && parent.valueDeclaration && ts.isSourceFile(parent.valueDeclaration))) return `${parent.name}.${symbol.name}`;
    return symbol.name;
}

export const EVENTS = ["Started", "EarlySpawned", "Spawned", "Destroyed", "PlayerJoined", "PlayerLeft"] as const;

/** Events' that this machine hears with `@on(...) @local`: the rest are the match's alone. */
const HEARD = ["Spawned", "Destroyed", "PlayerJoined", "PlayerLeft", "Shown", "Hidden"];
/** What this machine alone hears: it starts or stops showing an entity. */
const SHOWN = ["Shown", "Hidden"];

/** A decorator of @purrnet/simulation's on a member: its name, and what it's handed. */
interface Mark {
    readonly name: string;
    readonly node: ts.Decorator;
    readonly args: readonly ts.Expression[];
}

/** What a class extends, among @purrnet/simulation's: what it is to the match. */
const BASES = { Simulated: "simulated", Input: "input", MatchEvent: "event" } as const;

export class Classes {
    readonly all: SimClass[] = [];
    /** Only enums referenced by the match, including imports from files with no simulated class. */
    readonly enums = new Set<ts.EnumDeclaration>();
    readonly byNode = new Map<ts.ClassDeclaration, SimClass>();
    readonly entities: SimEntity[] = [];
    readonly byEntityNode = new Map<ts.VariableDeclaration, SimEntity>();
    readonly animatorControllers: SimAnimatorController[] = [];
    readonly byAnimatorControllerNode = new Map<ts.VariableDeclaration, SimAnimatorController>();
    readonly problems: Problem[] = [];
    /** Which physics package the game uses (3 = Box3D, 2 = Box2D), or null when none. */
    physics: PhysicsDim | null = null;
    /** First AST node that referenced Physics3D / Physics2D, used as origin for `using Box3D;` / `using Box2D;`. */
    physicsOrigin: ts.Node | null = null;
    /** Whether any simulated method writes `Match.timeScale` (zero-cost when false). */
    timeScaled = false;
    /** First AST node that wrote `Match.timeScale`, used as origin for `PurrMatchTime` declarations. */
    timeScaleOrigin: ts.Node | null = null;
    /** Built-in packages detected in simulated TypeScript. */
    usesGeometry = false;
    usesNavigation = false;
    usesChunks = false;
    parenting = false;
    usesBehaviorTrees = false;
    usesAnimator = false;
    /** Simulated classes that declare a BehaviorTree and carry BehaviorTrees.Agent. */
    readonly behaviorAgentClasses = new Set<SimClass>();
    private readonly pendingBehaviorTrees: { cls: SimClass; node: ts.PropertyDeclaration; name: string }[] = [];
    /** The methods marked @after or @before, said once every class is read. */
    private readonly orders: { method: SimMethod; marks: Mark[] }[] = [];
    /** Each override of a @simulate or @on method, and what it replaces: an unmarked one runs where that does. */
    private readonly replaces = new Map<SimMethod, SimMethod>();
    /** The class each class under another extends, by its declaration, until every class is found. */
    private readonly above = new Map<SimClass, ts.ClassDeclaration>();

    constructor(private readonly checker: ts.TypeChecker, files: readonly ts.SourceFile[], readonly shared: Shared) {
        // The classes first, so a field or defineEntity may name one declared after it
        for (const file of files) ts.forEachChild(file, node => this.find(file, node));
        this.link();
        // Top-level `export const Name = defineEntity({ ... })` bundles
        for (const file of files) ts.forEachChild(file, node => this.findEntity(file, node));
        // Scan files for Physics3D/Physics2D usage (e.g. queries/joints/gravity in methods) before ordering checks
        for (const file of files) this.scanPhysics(file);
        // Those above a class first, so an override knows what it replaces
        const depth = (c: SimClass) => { let n = 0; for (let at = c.base; at; at = at.base) n++; return n; };
        for (const cls of [...this.all].sort((a, b) => depth(a) - depth(b))) this.read(cls);
        for (const file of files) ts.forEachChild(file, node => this.findAnimatorController(file, node));
        this.parseBehaviorTrees();
        this.scanMatchFeatures();
        this.order();
        for (const type of [...this.all, ...this.entities]) {
            if (reservedTypes.has(type.name) || type.name.startsWith("purr_") || !/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(type.name))
                this.problems.push(problemAt("PTS0006", type.node.name ?? type.node,
                    `${type.name} can't name a simulated type. Choose a unique name using ASCII letters, digits and underscores, such as GameActor`));
        }
        const names = new Map<string, { file: string; kind: string }>();
        for (const cls of this.all) {
            const other = names.get(cls.name);
            if (other) {
                this.problems.push(problemAt("PTS0008", cls.node.name ?? cls.node,
                    `two simulated classes are named ${cls.name} (this one and ${other.file}'s): the match ` +
                    "names its kinds of entity by their classes' names, so rename one"));
            }
            names.set(cls.name, { file: cls.file.fileName, kind: "class" });
        }
        for (const ent of this.entities) {
            const other = names.get(ent.name);
            if (other) {
                this.problems.push(problemAt("PTS0008", ent.node.name,
                    `${ent.name} is already declared as a ${other.kind} (in ${other.file}): each Simulated class ` +
                    "and defineEntity bundle needs a unique name"));
            }
            names.set(ent.name, { file: ent.file.fileName, kind: "defineEntity" });
        }
    }

    /** Records that the game uses Physics3D or Physics2D; refuses mixing both in one game. */
    usePhysics(dim: PhysicsDim, at: ts.Node): void {
        if (this.physics === null) {
            this.physics = dim;
            this.physicsOrigin = at;
        } else if (this.physics !== dim) {
            this.problems.push(problemAt("PTS0004", at,
                `this game already uses Physics${this.physics}D and cannot also use Physics${dim}D: ` +
                "pick either Physics3D (Box3D) or Physics2D (Box2D) for a game"));
        }
    }

    private enumOf(symbol: ts.Symbol | undefined): PType | undefined {
        if (!symbol) return undefined;
        if (symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
        const decl = symbol.valueDeclaration;
        if (!decl) return undefined;
        const node = ts.isEnumMember(decl) ? decl.parent : ts.isEnumDeclaration(decl) ? decl : undefined;
        if (!node || node.getSourceFile().isDeclarationFile || OWN_FILE.test(node.getSourceFile().fileName)) return undefined;
        this.enums.add(node);
        return { k: "enum", of: node };
    }

    /** Resolve through the member symbol so imports and namespace aliases keep the declaration's name. */
    enumMember(node: ts.Expression): { code: string; type: PType } | undefined {
        if (!ts.isPropertyAccessExpression(node)) return undefined;
        const symbol = this.checker.getSymbolAtLocation(node.name);
        if (!symbol || !(symbol.flags & ts.SymbolFlags.EnumMember)) return undefined;
        const type = this.enumOf(symbol);
        if (type) return { code: `${purrType(type)}.${purrWord(symbol.name)}`, type };
        return undefined;
    }

    /** The defined entity of a variable symbol's declaration. */
    entityOf(symbol: ts.Symbol | undefined): SimEntity | undefined {
        if (!symbol) return undefined;
        if (symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
        for (const d of symbol.declarations ?? []) {
            const ent = ts.isVariableDeclaration(d) ? this.byEntityNode.get(d) : undefined;
            if (ent) return ent;
        }
        return undefined;
    }

    /** The defined AnimatorController of a variable symbol's declaration. */
    animatorControllerOf(symbol: ts.Symbol | undefined): SimAnimatorController | undefined {
        if (!symbol) return undefined;
        if (symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
        for (const d of symbol.declarations ?? []) {
            const ctrl = ts.isVariableDeclaration(d) ? this.byAnimatorControllerNode.get(d) : undefined;
            if (ctrl) return ctrl;
        }
        return undefined;
    }

    private findAnimatorController(file: ts.SourceFile, node: ts.Node): void {
        if (!ts.isVariableStatement(node)) return;
        for (const decl of node.declarationList.declarations) {
            if (!decl.initializer || !ts.isIdentifier(decl.name)) continue;
            let init: ts.Expression = decl.initializer;
            while (ts.isParenthesizedExpression(init)) init = init.expression;
            if (!ts.isCallExpression(init) || !ts.isPropertyAccessExpression(init.expression)) continue;
            if (init.expression.name.text !== "define") continue;
            const owner = ownName(this.checker, this.checker.getSymbolAtLocation(init.expression.expression));
            if (owner !== "AnimatorController") continue;
            this.usesAnimator = true;
            const ctrl = parseAnimatorController(
                file,
                decl,
                decl.name.text,
                init,
                expr => this.classOf(this.checker.getSymbolAtLocation(expr)),
                this.problems,
            );
            if (ctrl) {
                this.animatorControllers.push(ctrl);
                this.byAnimatorControllerNode.set(decl, ctrl);
            }
        }
    }

    /** Which physics body dimension (if any) a Simulated class is composed with in a `defineEntity` bundle. */
    bodyDimFor(cls: SimClass): PhysicsDim | null {
        for (const ent of this.entities) {
            if (ent.hasBody && ent.physics && ent.slots.some(s => s.kind === "simulated" && s.cls === cls)) {
                return ent.physics;
            }
        }
        return null;
    }

    private scanPhysics(node: ts.Node): void {
        if (ts.isIdentifier(node) && (node.text === "Physics3D" || node.text === "Physics2D" || node.text === "PurrMeshCollider")) {
            const own = ownName(this.checker, this.checker.getSymbolAtLocation(node));
            if (own === "Physics3D" || own === "PurrMeshCollider") this.usePhysics(3, node);
            else if (own === "Physics2D") this.usePhysics(2, node);
        }
        node.forEachChild(child => this.scanPhysics(child));
    }

    /** Keep the direct local pose fast path when no simulated method can parent an entity. */
    private scanMatchFeatures(): void {
        const isMatchTimeScale = (expr: ts.Expression): boolean => {
            while (ts.isParenthesizedExpression(expr)) expr = expr.expression;
            return ts.isPropertyAccessExpression(expr)
                && expr.name.text === "timeScale"
                && ts.isIdentifier(expr.expression)
                && ownName(this.checker, this.checker.getSymbolAtLocation(expr.expression)) === "Match";
        };
        const visit = (node: ts.Node): void => {
            if (this.timeScaled && this.parenting) return;
            if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
                const name = node.expression.name.text;
                const arg = node.arguments[0];
                if (name === "setParent" || (name === "spawn" && arg && ts.isObjectLiteralExpression(arg)
                    && arg.properties.some(p => p.name && ts.isIdentifier(p.name) && p.name.text === "parent"))) {
                    this.parenting = true;
                }
            }
            if (ts.isBinaryExpression(node)
                && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment
                && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment
                && isMatchTimeScale(node.left)) {
                this.timeScaled = true;
                this.timeScaleOrigin ??= node;
            }
            if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node))
                && (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)
                && isMatchTimeScale(node.operand)) {
                this.timeScaled = true;
                this.timeScaleOrigin ??= node;
            }
            node.forEachChild(visit);
        };
        for (const cls of this.all) {
            if (cls.kind !== "simulated") continue;
            for (const m of cls.methods) {
                if (m.kind === "view" || m.kind === "local" || !m.node.body) continue;
                visit(m.node.body);
            }
        }
    }

    private findEntity(file: ts.SourceFile, node: ts.Node): void {
        if (!ts.isVariableStatement(node)) {
            node.forEachChild(child => this.findNestedEntity(child));
            return;
        }
        const isConst = (node.declarationList.flags & ts.NodeFlags.Const) !== 0;
        for (const decl of node.declarationList.declarations) {
            if (!decl.initializer) continue;
            let init: ts.Expression = decl.initializer;
            while (ts.isParenthesizedExpression(init)) init = init.expression;
            const isDefine = ts.isCallExpression(init)
                && ownName(this.checker, this.checker.getSymbolAtLocation(init.expression)) === "defineEntity";
            if (!isDefine) {
                this.findNestedEntity(decl.initializer);
                continue;
            }
            if (!isConst) {
                this.problems.push(problemAt("PTS0004", decl.name,
                    "defineEntity must be declared with `const` at the top level (export const Crate = defineEntity({ ... }))"));
                continue;
            }
            if (!ts.isIdentifier(decl.name)) {
                this.problems.push(problemAt("PTS0008", decl.name,
                    "defineEntity needs a plain variable name (export const Crate = defineEntity({ ... }))"));
                continue;
            }
            const name = decl.name.text;
            const call = init as ts.CallExpression;
            if (call.arguments.length !== 1 || !ts.isObjectLiteralExpression(call.arguments[0]!)) {
                this.problems.push(problemAt("PTS0002", call,
                    `defineEntity takes an object literal of components (${name} = defineEntity({ body: new Physics3D.Body(), ... }))`));
                continue;
            }
            const obj = call.arguments[0] as ts.ObjectLiteralExpression;
            const slots: SimEntitySlot[] = [];
            const seenClasses = new Set<SimClass>();
            let entityDim: PhysicsDim | null = null;
            let hasBody = false;
            for (const prop of obj.properties) {
                if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) {
                    this.problems.push(problemAt("PTS0002", prop,
                        `defineEntity(${name}) names each component slot (body: new Physics3D.Body(), crate: CrateState)`));
                    continue;
                }
                if (!ts.isIdentifier(prop.name)) {
                    this.problems.push(problemAt("PTS0002", prop.name, "a defineEntity slot has a plain name"));
                    continue;
                }
                const key = prop.name.text;
                if (["position", "rotation", "localPosition", "localRotation", "localScale", "parent", "setParent", "angle", "owner", "isOwner", "alive", "local", "send", "giveOwnership", "removeOwnership", "snap", "destroy"].includes(key)) {
                    this.problems.push(problemAt("PTS0008", prop.name,
                        `"${key}" is reserved on entity handles; rename this slot in ${name}`));
                    continue;
                }
                let val: ts.Expression = ts.isPropertyAssignment(prop) ? prop.initializer : prop.name;
                while (ts.isParenthesizedExpression(val)) val = val.expression;
                const cls = ts.isIdentifier(val) ? this.classOf(this.checker.getSymbolAtLocation(val)) : undefined;
                if (cls) {
                    if (cls.kind !== "simulated") {
                        this.problems.push(problemAt("PTS0004", val,
                            `${cls.name} is an ${cls.kind}, not a Simulated class: only Simulated classes and physics components go in defineEntity`));
                        continue;
                    }
                    if (cls.isAbstract) {
                        this.problems.push(problemAt("PTS0008", val,
                            `${cls.name} is abstract and cannot be placed in defineEntity: use a concrete subclass`));
                        continue;
                    }
                    if (seenClasses.has(cls)) {
                        this.problems.push(problemAt("PTS0008", val,
                            `${cls.name} is listed twice in ${name}: an entity has at most one of each Simulated component`));
                        continue;
                    }
                    seenClasses.add(cls);
                    slots.push({ key, kind: "simulated", cls, node: prop });
                    continue;
                }
                if (ts.isNewExpression(val)) {
                    const own = ownName(this.checker, this.checker.getSymbolAtLocation(val.expression));
                    if (own === "PurrAnimator") {
                        this.usesAnimator = true;
                        const options = new Map<string, ts.Expression>();
                        const args = val.arguments ?? [];
                        if (args.length > 1) {
                            this.problems.push(problemAt("PTS0002", val, "new PurrAnimator(...) takes at most one options object"));
                            continue;
                        }
                        if (args.length === 1) {
                            let arg = args[0]!;
                            while (ts.isParenthesizedExpression(arg)) arg = arg.expression;
                            if (!ts.isObjectLiteralExpression(arg)) {
                                this.problems.push(problemAt("PTS0002", arg, "new PurrAnimator({ ... }) takes an object literal of options"));
                                continue;
                            }
                            for (const p of arg.properties) {
                                if ((!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) || !ts.isIdentifier(p.name)) {
                                    this.problems.push(problemAt("PTS0002", p, "options of PurrAnimator must be plain named properties"));
                                    continue;
                                }
                                options.set(p.name.text, ts.isPropertyAssignment(p) ? p.initializer : p.name);
                            }
                        }
                        slots.push({ key, kind: "animator", options, node: prop });
                        continue;
                    }
                    const spec = physicsComponentFromOwn(own);
                    if (spec) {
                        this.usePhysics(spec.dim, val);
                        if (entityDim === null) entityDim = spec.dim;
                        if (spec.tsName === "Body" || spec.tsName === "CharacterController") {
                            if (hasBody) {
                                this.problems.push(problemAt("PTS0008", val,
                                    `${name} has more than one physics Body or CharacterController: a CharacterController already owns its kinematic Body`));
                                continue;
                            }
                            hasBody = true;
                        }
                        const options = new Map<string, ts.Expression>();
                        const args = val.arguments ?? [];
                        if (args.length > 1) {
                            this.problems.push(problemAt("PTS0002", val,
                                `new Physics${spec.dim}D.${spec.tsName}(...) takes at most one options object`));
                            continue;
                        }
                        if (args.length === 1) {
                            let arg = args[0]!;
                            while (ts.isParenthesizedExpression(arg)) arg = arg.expression;
                            if (!ts.isObjectLiteralExpression(arg)) {
                                this.problems.push(problemAt("PTS0002", arg,
                                    `new Physics${spec.dim}D.${spec.tsName}({ ... }) takes an object literal of options`));
                                continue;
                            }
                            for (const p of arg.properties) {
                                if ((!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) || !ts.isIdentifier(p.name)) {
                                    this.problems.push(problemAt("PTS0002", p,
                                        `options of Physics${spec.dim}D.${spec.tsName} must be plain named properties`));
                                    continue;
                                }
                                options.set(p.name.text, ts.isPropertyAssignment(p) ? p.initializer : p.name);
                            }
                        }
                        slots.push({
                            key, kind: "physics", dim: spec.dim, tsName: spec.tsName,
                            purr: spec.purr, schemaName: spec.schemaName, options, node: prop,
                        });
                        continue;
                    }
                }
                this.problems.push(problemAt("PTS0004", val,
                    `${name}.${key} must be a Simulated class or a physics component (new Physics3D.Body(...), ` +
                    "new Physics3D.BoxCollider(...), new Physics2D.Body(...), etc.)"));
            }
            const entity: SimEntity = {
                name, node: decl, statement: node, file, doc: docOf(node),
                slots, physics: entityDim, hasBody,
            };
            this.entities.push(entity);
            this.byEntityNode.set(decl, entity);
        }
    }

    private findNestedEntity(node: ts.Node): void {
        if (ts.isCallExpression(node)
            && ownName(this.checker, this.checker.getSymbolAtLocation(node.expression)) === "defineEntity") {
            this.problems.push(problemAt("PTS0002", node,
                "defineEntity must be a top-level `const Name = defineEntity({ ... })` declaration, not called inside a function or block"));
            return;
        }
        node.forEachChild(child => this.findNestedEntity(child));
    }

    /**
     * `@after(...)` and `@before(...)`: each a method of the match (`Wolf.prototype.move`), a class's @simulate methods
     * (`Sheep`), or every other @simulate method (`Stages.Tick`), as the Purr names of the systems or handlers.
     */
    private order(): void {
        // An override with no order of its own is ordered as what it replaces
        const ordering = (method: SimMethod): SimMethod => {
            let at = method;
            while (!this.orders.some(o => o.method === at) && this.replaces.has(at)) at = this.replaces.get(at)!;
            return at;
        };
        const atTick = (method: SimMethod, dir: string) => this.orders.some(o => o.method === ordering(method)
            && o.marks.some(m => m.name === dir && m.args.some(a => this.stageOf(a) === "Tick")));
        const simulated = this.all.flatMap(c => c.methods.filter(m => m.kind === "simulate"));
        for (const { method, marks } of this.orders) {
            for (const mark of marks) {
                const into = mark.name === "after" ? method.after : method.before;
                const written = `@${mark.name}`;
                if (!mark.args.length) {
                    this.problems.push(problemAt("PTS0004", mark.node, `${written} names what ${method.name} runs ` +
                        `${mark.name}: a method (${written}(Wolf.prototype.move)), a simulated class (${written}(Sheep)) ` +
                        `or ${written}(Stages.Tick)`));
                }
                for (const given of mark.args) {
                    const add = (names: readonly string[]) => {
                        for (const n of names) if (!into.includes(n)) into.push(n);
                    };
                    // () => Ball.prototype.first: what the arrow gives, which may be its own class or one declared below
                    let arg = given;
                    while (ts.isParenthesizedExpression(arg)) arg = arg.expression;
                    const arrow = ts.isArrowFunction(arg);
                    if (ts.isArrowFunction(arg)) {
                        if (arg.parameters.length || ts.isBlock(arg.body)) {
                            this.problems.push(problemAt("PTS0004", given, `${written} takes an arrow of no ` +
                                `parameters that gives the method, written there: ${written}(() => Ball.prototype.first)`));
                            continue;
                        }
                        arg = arg.body;
                        while (ts.isParenthesizedExpression(arg)) arg = arg.expression;
                    }
                    const stage = this.stageOf(arg);
                    if (stage) {
                        if (method.kind !== "simulate") {
                            this.problems.push(problemAt("PTS0004", arg, `${written}(Stages.${stage}) orders a @simulate ` +
                                `method against the others, and ${method.name} is an @on(...) method: order it against ` +
                                `another class's @on(${method.eventOf ? method.event : `Events.${method.event}`}) method ` +
                                `(${written}(Other.prototype.method))`));
                            continue;
                        }
                        if (stage === "Physics") {
                            if (!this.physics) {
                                this.problems.push(problemAt("PTS0004", arg,
                                    `${written}(Stages.Physics) orders against the physics step, and this game uses ` +
                                    "neither Physics3D nor Physics2D"));
                                continue;
                            }
                            add(["PhysicsStages.Step"]);
                            continue;
                        }
                        // Against each other one, but those that say the same of themselves
                        add(simulated.filter(m => m !== method && !atTick(m, mark.name)).map(m => m.purr));
                        continue;
                    }
                    const target = this.orderTarget(arg);
                    if (target && "methods" in target) {
                        if (target.kind !== "simulated" || method.kind !== "simulate") {
                            this.problems.push(problemAt("PTS0004", arg, target.kind !== "simulated"
                                ? `${target.name} isn't a simulated class: ${written} names one, a method, or Stages.Tick`
                                : `${written}(${target.name}) orders a @simulate method against a class's, and ` +
                                  `${method.name} is an @on(...) method: name the method of ${target.name} it goes ` +
                                  `${mark.name} (${written}(${target.name}.prototype.other))`));
                            continue;
                        }
                        if (target === method.owner) {
                            this.problems.push(problemAt("PTS0004", given, `${written}(${target.name}) on ` +
                                `${method.name} orders ${target.name} against itself: name the method of its own it goes ` +
                                `${mark.name}, ${written}(() => ${target.name}.prototype.other)`));
                            continue;
                        }
                        if (!arrow && this.notYet(target, given)) {
                            this.problems.push(problemAt("PTS0004", given, `${target.name} is declared below, where ` +
                                `TypeScript can't name it yet: write ${written}(() => ${target.name})`));
                            continue;
                        }
                        const theirs = target.methods.filter(m => m.kind === "simulate");
                        if (!theirs.length) {
                            this.problems.push(problemAt("PTS0004", arg, `${written}(${target.name}) orders against ` +
                                `${target.name}'s @simulate methods, and it has none`));
                            continue;
                        }
                        add(theirs.map(m => m.purr));
                        continue;
                    }
                    if (target) {
                        const what = method.kind === "simulate" ? "a @simulate method" : `an @on(${method.event}) method`;
                        const same = target.kind === method.kind && (method.kind === "simulate" || target.event === method.event);
                        const named = `${target.owner.name}.${target.isStatic ? "" : "prototype."}${target.name}`;
                        if (target === method) {
                            this.problems.push(problemAt("PTS0004", given, `${method.name} is named in its own ${written}`));
                        } else if (!arrow && this.notYet(target.owner, given)) {
                            // TypeScript can't name a class in its own decorators, or one declared below: an arrow can
                            this.problems.push(problemAt("PTS0004", given, `${target.owner.name} is ` +
                                `${target.owner === method.owner ? "the class this is in" : "declared below"}, where ` +
                                `TypeScript can't name it yet: write ${written}(() => ${named})`));
                        } else if (!same) {
                            this.problems.push(problemAt("PTS0004", arg, `${method.name} is ${what}, and ` +
                                `${target.owner.name}.${target.name} isn't: ${written} orders ${method.kind === "simulate"
                                    ? "@simulate methods among themselves" : "the match's methods of one event among themselves"}`));
                        } else {
                            add([target.purr]);
                        }
                        continue;
                    }
                    this.problems.push(problemAt("PTS0004", arg, `${written} names a method of a simulated class ` +
                        `(${written}(Wolf.prototype.move), or Wolf.move for a static one), a simulated class ` +
                        `(${written}(Sheep)) or Stages.Tick, and ${arg.getText()} is none of them`));
                }
            }
        }
        // Overrides read above their classes' bases, so what one replaces has its order already
        for (const [method, replaced] of this.replaces) {
            if (this.orders.some(o => o.method === method)) continue;
            method.after.push(...replaced.after);
            method.before.push(...replaced.before);
        }
    }

    /** Whether `cls` isn't declared yet where `at` is: its own class, or one below it in the file. */
    private notYet(cls: SimClass, at: ts.Node): boolean {
        return cls.file === at.getSourceFile() && cls.node.end > at.getStart();
    }

    /** `Stages.Tick`'s Tick. */
    private stageOf(arg: ts.Expression): string | undefined {
        const own = ownName(this.checker, this.checker.getSymbolAtLocation(arg));
        return own?.startsWith("Stages.") ? own.slice("Stages.".length) : undefined;
    }

    /** What `@after(...)` names: a simulated class, or one of its marked methods. */
    private orderTarget(arg: ts.Expression): SimClass | SimMethod | undefined {
        const symbol = this.checker.getSymbolAtLocation(arg);
        const cls = this.classOf(symbol);
        if (cls) return cls;
        if (!ts.isPropertyAccessExpression(arg) || !symbol) return undefined;
        for (const d of symbol.declarations ?? []) {
            if (!ts.isMethodDeclaration(d)) continue;
            const owner = ts.isClassDeclaration(d.parent) ? this.byNode.get(d.parent) : undefined;
            const method = owner?.methods.find(m => m.node === d);
            if (method) return method;
        }
        return undefined;
    }

    /** The simulated class of a class symbol's declaration. */
    classOf(symbol: ts.Symbol | undefined): SimClass | undefined {
        if (!symbol) return undefined;
        if (symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
        for (const d of symbol.declarations ?? []) {
            const cls = ts.isClassDeclaration(d) ? this.byNode.get(d) : undefined;
            if (cls) return cls;
        }
        return undefined;
    }

    private find(file: ts.SourceFile, node: ts.Node): void {
        if (!ts.isClassDeclaration(node)) {
            // A simulated class inside a function or a block isn't one the match can have
            node.forEachChild(child => this.findNested(child));
            return;
        }
        const extended = this.baseOf(node);
        if (!extended) return;
        const base = extended.root;
        if (!node.name) {
            this.problems.push(problemAt("PTS0008", node, `a class that extends ${extended.written} has a name: the ` +
                "match names its kinds of entity by it (export class Runner extends Simulated)"));
            return;
        }
        if (node.typeParameters?.length) {
            this.problems.push(problemAt("PTS0008", node.name, `${node.name.text} has type parameters, and a ` +
                "simulated class has none: the match's kinds of entity are each one class"));
            return;
        }
        const name = node.name.text;
        const cls: SimClass = {
            name, kind: BASES[base], node, file, doc: docOf(node),
            fields: [], statics: [], behaviorTrees: [], locals: [], methods: [], staticsName: `${name}Statics`,
            base: null, isAbstract: (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Abstract) !== 0,
        };
        this.all.push(cls);
        this.byNode.set(node, cls);
        if (extended.above) this.above.set(cls, extended.above);
    }

    /** The class each class under another extends, once every class is found. */
    private link(): void {
        for (const [cls, node] of this.above) {
            const base = this.byNode.get(node);
            if (base) {
                cls.base = base;
                continue;
            }
            this.problems.push(problemAt("PTS0008", cls.node.name ?? cls.node, `${cls.name} extends ` +
                `${node.name?.text ?? "a class"}, which isn't a simulated class the build reads: declare it at the top of ` +
                "a file tsconfig.json includes"));
            this.all.splice(this.all.indexOf(cls), 1);
            this.byNode.delete(cls.node);
        }
    }

    private findNested(node: ts.Node): void {
        if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
            const base = this.baseOf(node);
            if (base) {
                this.problems.push(problemAt("PTS0008", node.name ?? node, `a class that extends ${base.written} is ` +
                    "declared at the top of its file, where the match finds it: move it out of the function or block it's in"));
                return;
            }
        }
        node.forEachChild(child => this.findNested(child));
    }

    /**
     * What a class extends: Simulated, Input or MatchEvent (`root`), directly or through another simulated class
     * (`above`, its declaration). Undefined for a class of the page's; an input or an event under another is refused.
     */
    private baseOf(node: ts.ClassLikeDeclaration):
        { root: keyof typeof BASES; above: ts.ClassDeclaration | null; written: string } | undefined {
        const heritage = node.heritageClauses?.find(h => h.token === ts.SyntaxKind.ExtendsKeyword)?.types[0];
        if (!heritage) return undefined;
        const symbol = this.checker.getSymbolAtLocation(heritage.expression);
        const own = ownName(this.checker, symbol);
        const written = heritage.expression.getText();
        if (own === "Simulated" || own === "Input" || own === "MatchEvent") return { root: own, above: null, written };
        // A class that extends another class: simulated where one of those above it extends Simulated
        const type = this.checker.getTypeAtLocation(heritage.expression);
        let root: keyof typeof BASES | undefined;
        for (let at = type.getConstructSignatures()[0]?.getReturnType(); at;) {
            const name = ownName(this.checker, at.getSymbol());
            if (name === "Simulated" || name === "MatchEvent" || name === "Input") {
                root = name;
                break;
            }
            at = this.checker.getBaseTypes(at as ts.InterfaceType)[0];
            if (!at || !(at.flags & ts.TypeFlags.Object)) break;
        }
        if (!root) return undefined;
        if (root !== "Simulated") {
            const what = root === "Input" ? "an input" : "an event";
            this.problems.push(problemAt("PTS0008", heritage, `${node.name?.text ?? "This class"} extends ${written}, ` +
                `${what}, and ${what} under another isn't built: extend ${root} and write its fields in it ` +
                `(the classes under classes are simulated ones: class Harvester extends Unit)`));
            return undefined;
        }
        const aliased = symbol && symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol;
        const declaration = aliased?.declarations?.find(ts.isClassDeclaration);
        if (!declaration) {
            this.problems.push(problemAt("PTS0008", heritage, `${node.name?.text ?? "This class"} extends ${written}, ` +
                "which isn't a class declared at the top of a file: extend the simulated class by its name"));
            return undefined;
        }
        return { root, above: declaration, written };
    }

    private read(cls: SimClass): void {
        if (cls.kind === "event") {
            this.readEvent(cls);
            return;
        }
        // Read fields before methods so `@onChanged("field")` finds fields declared below the handler.
        for (const member of cls.node.members) {
            if (ts.isPropertyDeclaration(member)) this.field(cls, member);
        }
        for (const member of cls.node.members) {
            if (ts.isPropertyDeclaration(member)) continue;
            if (ts.isMethodDeclaration(member)) this.method(cls, member);
            else if (ts.isConstructorDeclaration(member)) {
                this.problems.push(problemAt("PTS0008", member, `${cls.name} has a constructor, and a simulated class ` +
                    "has none: the match makes its objects. Its fields start where their initializers say, and " +
                    `${cls.name}.spawn({ ... }) sets them`));
            } else if (ts.isGetAccessor(member) || ts.isSetAccessor(member)) {
                this.problems.push(problemAt("PTS0002", member, `a getter or setter of a simulated class isn't built ` +
                    "yet: write a method"));
            } else if (ts.isClassStaticBlockDeclaration(member)) {
                this.problems.push(problemAt("PTS0002", member, "a static block of a simulated class isn't built: " +
                    "the match starts in a static method marked @on(Events.Started)"));
            } else if (!ts.isSemicolonClassElement(member) && !ts.isIndexSignatureDeclaration(member)) {
                this.problems.push(problemAt("PTS0002", member, "this member of a simulated class isn't built"));
            }
        }
    }

    /** An event's class holds its fields, which it carries, and nothing else. */
    private readEvent(cls: SimClass): void {
        for (const member of cls.node.members) {
            if (ts.isPropertyDeclaration(member) && !(ts.getCombinedModifierFlags(member) & ts.ModifierFlags.Static)
                && !ts.getDecorators(member)?.length) {
                this.field(cls, member);
                if (cls.fields.at(-1)?.node === member && cls.fields.at(-1)!.type.k === "event") {
                    this.problems.push(problemAt("PTS0001", member, "an event carries values, not another event"));
                }
            } else if (!ts.isSemicolonClassElement(member)) {
                this.problems.push(problemAt("PTS0008", member, `${cls.name} is an event, which carries its fields and ` +
                    "nothing else: what's done when it's heard is an @on(" + cls.name + ") method of a simulated class"));
            }
        }
    }

    private decorators(node: ts.HasDecorators): Mark[] {
        const out: Mark[] = [];
        for (const d of ts.getDecorators(node) ?? []) {
            const call = ts.isCallExpression(d.expression) ? d.expression : null;
            const callee = call ? call.expression : d.expression;
            const name = ownName(this.checker, this.checker.getSymbolAtLocation(callee));
            if (!name) {
                this.problems.push(problemAt("PTS0004", d, `a simulated class's members take @purrnet/simulation's ` +
                    "decorators (@simulate, @on, @onChanged, @command, @withOwnership, @view, @local, @position, @rotation, @verified, @after, @before) and no others"));
                continue;
            }
            out.push({ name, node: d, args: call ? call.arguments : [] });
        }
        return out;
    }

    private field(cls: SimClass, node: ts.PropertyDeclaration): void {
        if (!ts.isIdentifier(node.name)) {
            this.problems.push(problemAt("PTS0002", node.name, "a simulated class's field has a plain name"));
            return;
        }
        const name = node.name.text;
        const isStatic = !!ts.getCombinedModifierFlags(node) && (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Static) !== 0;
        const marks = this.decorators(node);
        for (let at = cls.base; at; at = at.base) {
            if (![...at.fields, ...at.statics].some(f => f.name === name) && !at.locals.includes(name)) continue;
            this.problems.push(problemAt("PTS0008", node.name, `${cls.name} declares ${name}, which ${at.name} above it ` +
                `declares: a class under another adds fields of its own, and has those above it already. Rename one`));
            return;
        }
        const pose = marks.find(m => m.name === "position" || m.name === "rotation");
        if (pose && (marks.length !== 1 || ts.isCallExpression(pose.node.expression) || cls.kind === "input")) {
            this.problems.push(problemAt("PTS0004", pose.node, `use @${pose.name} alone without parentheses on a simulated state field`));
            return;
        }
        if (marks.some(m => m.name === "local")) {
            if (isStatic || cls.kind === "input") {
                this.problems.push(problemAt("PTS0004", node, isStatic ? "a static field can't be @local: a page " +
                    "keeps its own values in a plain variable outside the class" : "an input's fields are all the match's"));
                return;
            }
            cls.locals.push(name);
            return;
        }
        for (const m of marks) {
            if (m === pose) continue;
            this.problems.push(problemAt("PTS0004", m.node, `@${m.name} marks a method; a field is the match's, or ` +
                "@local for this machine's"));
        }
        if (node.questionToken || node.exclamationToken) {
            this.problems.push(problemAt("PTS0001", node.name, `${name} is the match's, which always holds a value: ` +
                "give it an initializer (= 0, = Vec3.zero, = null for a reference) in place of ? or !"));
        }
        if (isStatic && cls.kind === "input") {
            this.problems.push(problemAt("PTS0001", node, "an input has no statics: its fields are each player's"));
            return;
        }
        if (!pose && this.isBehaviorTreeField(node)) {
            if (!isStatic || !(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Readonly)) {
                this.problems.push(problemAt("PTS0004", node.name, `${name} is a BehaviorTree<T>, which must be \`static readonly\` so the compiler builds it once at match start`));
                return;
            }
            this.pendingBehaviorTrees.push({ cls, node, name });
            return;
        }
        const type = this.fieldType(node);
        if (!type) return;
        if (type.k === "event" || type.k === "input") {
            this.problems.push(problemAt("PTS0001", node.name, `${spoken(type)} isn't a value the match keeps: an event is ` +
                "heard as it happens (@on), and an input is what a @simulate method takes"));
            return;
        }
        if (cls.kind === "input" && (type.k === "text" || type.k === "list" || type.k === "map" || type.k === "set")) {
            this.problems.push(problemAt("PTS0001", node.name, `an input holds what a player's devices give each tick ` +
                `(numbers, booleans, Vec2s), and ${spoken(type)} isn't: send text or a list in a @command`));
            return;
        }
        const correction = pose?.name === "position" ? "Position" : pose ? "Rotation" : undefined;
        if (pose && type.k !== "float" && (correction === "Position"
            ? type.k !== "vec2" && type.k !== "vec3" : type.k !== "quat")) {
            const allowed = correction === "Position" ? "a number, Vec2 or Vec3" : "a Quat or a number in radians";
            this.problems.push(problemAt("PTS0004", pose.node, `@${pose.name} needs ${allowed}. Change ${name}'s type or remove the decorator`));
            return;
        }
        const field: SimField = { name, purr: purrWord(name), node, type, doc: docOf(node), isStatic, correction };
        (isStatic ? cls.statics : cls.fields).push(field);
    }

    /** The type of a field: its annotation, or its initializer's. */
    private fieldType(node: ts.PropertyDeclaration): PType | null {
        if (node.type) return this.typeOfNode(node.type, node.name);
        if (!node.initializer) {
            this.problems.push(problemAt("PTS0001", node.name, `${node.name.getText()} has no type: write one ` +
                "(: f32, : i32, : boolean, : Vec3) or an initializer"));
            return null;
        }
        const container = this.containerFromInit(node.initializer, node.name);
        if (container !== undefined) return container;
        return this.typeOfType(this.checker.getTypeAtLocation(node.initializer), node.name);
    }

    /** Reads explicit type arguments on `new Map<K, V>()` / `new Set<T>()` so `i32` is preserved instead of erasing to `number`. */
    containerFromInit(init: ts.Expression, at: ts.Node, requireTypeArgs = true): PType | null | undefined {
        let e = init;
        while (ts.isParenthesizedExpression(e)) e = e.expression;
        if (!ts.isNewExpression(e) || !ts.isIdentifier(e.expression)) return undefined;
        const text = e.expression.text;
        if (text === "Map") {
            const ta = e.typeArguments;
            if (!ta || ta.length !== 2) {
                if (!requireTypeArgs) return undefined;
                this.problems.push(problemAt("PTS0001", at, `say what this Map holds: new Map<PlayerID, i32>() or ${at.getText()}: Map<string, i32> = new Map()`));
                return null;
            }
            return this.mapOf(this.typeOfNode(ta[0]!, ta[0]!), this.typeOfNode(ta[1]!, ta[1]!), e);
        }
        if (text === "Set") {
            const ta = e.typeArguments;
            if (!ta || ta.length !== 1) {
                if (!requireTypeArgs) return undefined;
                this.problems.push(problemAt("PTS0001", at, `say what this Set holds: new Set<i32>() or ${at.getText()}: Set<i32> = new Set()`));
                return null;
            }
            return this.setOf(this.typeOfNode(ta[0]!, ta[0]!), e);
        }
        return undefined;
    }

    /** A type as written. null after saying why the match can't hold it. */
    typeOfNode(node: ts.TypeNode, at: ts.Node): PType | null {
        if (node.kind === ts.SyntaxKind.NumberKeyword) return FLOAT;
        if (node.kind === ts.SyntaxKind.BooleanKeyword) return BOOL;
        if (node.kind === ts.SyntaxKind.VoidKeyword) return VOID;
        if (node.kind === ts.SyntaxKind.StringKeyword) return TEXT;
        if (node.kind === ts.SyntaxKind.AnyKeyword || node.kind === ts.SyntaxKind.UnknownKeyword) {
            this.problems.push(problemAt("PTS0001", node, `${node.getText()} isn't a type the match holds: name a concrete type ` +
                "(f32, i32, boolean, string, Vec3, PlayerID, Runner | null, i32[], Map<K, V>, Set<T>)"));
            return null;
        }
        if (ts.isParenthesizedTypeNode(node)) return this.typeOfNode(node.type, at);
        if (ts.isArrayTypeNode(node)) {
            if (node.elementType.kind === ts.SyntaxKind.AnyKeyword || node.elementType.kind === ts.SyntaxKind.UnknownKeyword) {
                this.problems.push(problemAt("PTS0001", node, `${node.getText()} has no element type: name what the list holds (i32[], f32[], string[], Vec3[])`));
                return null;
            }
            return this.listOf(this.typeOfNode(node.elementType, at), node, at);
        }
        if (ts.isTypeOperatorNode(node) && node.operator === ts.SyntaxKind.ReadonlyKeyword) {
            this.problems.push(problemAt("PTS0001", node, `a readonly list isn't one the match holds: write ` +
                `${node.type.getText()}, and change it only where you mean to`));
            return null;
        }
        if (ts.isUnionTypeNode(node)) {
            // A reference or RayHit that may be null: Runner | null, Physics3D.RayHit | null
            const rest = node.types.filter(t => !(ts.isLiteralTypeNode(t) && t.literal.kind === ts.SyntaxKind.NullKeyword)
                && t.kind !== ts.SyntaxKind.UndefinedKeyword);
            if (rest.length === 1) {
                const one = this.typeOfNode(rest[0]!, at);
                if (one && (one.k === "entity" || one.k === "rayHit" || one.k === "defined")) return one;
                if (one) {
                    this.problems.push(problemAt("PTS0001", node, `${spoken(one)} can't be null in the match: it always ` +
                        "holds a value. A reference to another entity can (Runner | null)"));
                }
                return null;
            }
        }
        if (ts.isTypeReferenceNode(node)) {
            const symbol = this.checker.getSymbolAtLocation(node.typeName);
            const shared = this.shared.types.get(this.shared.name(this.checker, symbol));
            if (shared) return shared;
            const own = ownName(this.checker, symbol);
            switch (own) {
            case "f32": return FLOAT;
            case "i32": return INT;
            case "Vec2": return VEC2;
            case "Vec3": return VEC3;
            case "Int3": return INT3;
            case "Quat": return QUAT;
            case "PlayerID": case "Sender": return PLAYER;
            case "Devices": return { k: "devices" };
            case "BodyType": return BODY_TYPE;
            case "Geometry.Mesh": this.usesGeometry = true; return GEO_MESH;
            case "Geometry.Bounds": this.usesGeometry = true; return GEO_BOUNDS;
            case "Navigation.NavMesh": this.usesNavigation = true; return NAV_MESH;
            case "PathStatus": case "NavPathStatus": case "Navigation.PathStatus": this.usesNavigation = true; return NAV_PATH_STATUS;
            case "Navigation.Path": this.usesNavigation = true; return NAV_PATH;
            case "Navigation.Hit": this.usesNavigation = true; return NAV_HIT;
            case "Navigation.NearestPoint": this.usesNavigation = true; return NAV_NEAREST;
            case "Chunk": case "Chunks.Loading": case "Chunks.Unloading": this.usesChunks = true; return CHUNK;
            case "Audience": return AUDIENCE;
            case "VisibilityGroup": return VISIBILITY_GROUP;
            case "BehaviorStatus": this.usesBehaviorTrees = true; return BEHAVIOR_STATUS;
            case "PurrAnimator": this.usesAnimator = true; return ANIMATOR;
            case "AnimatorStateInfo": this.usesAnimator = true; return ANIM_STATE_INFO;
            case "AnimatorTransitionInfo": this.usesAnimator = true; return ANIM_TRANSITION_INFO;
            case "Simulated": case "Entity": case "EntityHandle": case "EntityTarget": return { k: "entity", of: null };
            case "Physics3D.RayHit": this.usePhysics(3, node); return { k: "rayHit", dim: 3 };
            case "Physics2D.RayHit": this.usePhysics(2, node); return { k: "rayHit", dim: 2 };
            }
            if (own?.startsWith("Events.")) return { k: "event", name: own.slice("Events.".length), of: null };
            if (own?.startsWith("Physics3D.")) {
                const rest = own.slice("Physics3D.".length);
                if (rest in PHYSICS3D_EVENTS) {
                    this.usePhysics(3, node);
                    return { k: "event", name: rest, of: null, physics: 3 };
                }
                const spec = physicsComponentFromOwn(own);
                if (spec) {
                    this.usePhysics(3, node);
                    return { k: "physicsComp", dim: 3, name: spec.tsName, purr: spec.purr };
                }
            }
            if (own?.startsWith("Physics2D.")) {
                const rest = own.slice("Physics2D.".length);
                if (rest in PHYSICS2D_EVENTS) {
                    this.usePhysics(2, node);
                    return { k: "event", name: rest, of: null, physics: 2 };
                }
                const spec = physicsComponentFromOwn(own);
                if (spec) {
                    this.usePhysics(2, node);
                    return { k: "physicsComp", dim: 2, name: spec.tsName, purr: spec.purr };
                }
            }
            const cls = this.classOf(symbol);
            if (cls) return typeOfClass(cls);
            const enumeration = this.enumOf(symbol);
            if (enumeration) return enumeration;
            if (ts.isIdentifier(node.typeName)) {
                const tn = node.typeName.text;
                if (tn === "Array" && node.typeArguments?.length === 1) {
                    const elem = node.typeArguments[0]!;
                    if (elem.kind === ts.SyntaxKind.AnyKeyword || elem.kind === ts.SyntaxKind.UnknownKeyword) {
                        this.problems.push(problemAt("PTS0001", node, `${node.getText()} has no element type: name what the list holds (i32[], f32[], string[], Vec3[])`));
                        return null;
                    }
                    return this.listOf(this.typeOfNode(elem, at), node, at);
                }
                if (tn === "Map") {
                    const ta = node.typeArguments;
                    if (!ta || ta.length !== 2) {
                        this.problems.push(problemAt("PTS0001", node, "Map takes key and value types: Map<PlayerID, i32> or Map<string, i32>"));
                        return null;
                    }
                    return this.mapOf(this.typeOfNode(ta[0]!, ta[0]!), this.typeOfNode(ta[1]!, ta[1]!), node);
                }
                if (tn === "Set") {
                    const ta = node.typeArguments;
                    if (!ta || ta.length !== 1) {
                        this.problems.push(problemAt("PTS0001", node, "Set takes an element type: Set<i32>, Set<string> or Set<PlayerID>"));
                        return null;
                    }
                    return this.setOf(this.typeOfNode(ta[0]!, ta[0]!), node);
                }
            }
        }
        this.refuseType(node.getText(), at);
        return null;
    }

    /** A type TypeScript worked out (a field's initializer's). */
    private typeOfType(type: ts.Type, at: ts.Node): PType | null {
        const shared = this.shared.types.get(this.shared.name(this.checker, type.getSymbol()));
        if (shared) return shared;
        // A numeric member is also a NumberLiteral. Preserve its enum before widening to number.
        if (type.flags & ts.TypeFlags.EnumLike) {
            const enumeration = this.enumOf(type.getSymbol());
            if (enumeration) return enumeration;
        }
        if (type.flags & (ts.TypeFlags.Number | ts.TypeFlags.NumberLiteral)) return FLOAT;
        if (type.flags & (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral)) return BOOL;
        if (type.flags & ts.TypeFlags.StringLike) return TEXT;
        if (this.checker.isArrayType(type)) {
            const element = this.checker.getTypeArguments(type as ts.TypeReference)[0];
            if (!element || element.flags & (ts.TypeFlags.Never | ts.TypeFlags.Any)) {
                this.problems.push(problemAt("PTS0001", at, `${at.getText()} starts as an empty list: say what it holds ` +
                    `(${at.getText()}: i32[] = [])`));
                return null;
            }
            return this.listOf(this.typeOfType(this.checker.getBaseTypeOfLiteralType(element), at), at, at);
        }
        const own = ownName(this.checker, type.getSymbol() ?? type.aliasSymbol);
        if (own === "Vec2") return VEC2;
        if (own === "Vec3") return VEC3;
        if (own === "Int3") return INT3;
        if (own === "Quat") return QUAT;
        if (own === "BodyType") return BODY_TYPE;
        if (own === "Geometry.Mesh") { this.usesGeometry = true; return GEO_MESH; }
        if (own === "Geometry.Bounds") { this.usesGeometry = true; return GEO_BOUNDS; }
        if (own === "Navigation.NavMesh") { this.usesNavigation = true; return NAV_MESH; }
        if (own === "PathStatus" || own === "NavPathStatus" || own === "Navigation.PathStatus") { this.usesNavigation = true; return NAV_PATH_STATUS; }
        if (own === "Navigation.Path") { this.usesNavigation = true; return NAV_PATH; }
        if (own === "Navigation.Hit") { this.usesNavigation = true; return NAV_HIT; }
        if (own === "Navigation.NearestPoint") { this.usesNavigation = true; return NAV_NEAREST; }
        if (own === "Chunk") { this.usesChunks = true; return CHUNK; }
        if (own === "Audience") return AUDIENCE;
        if (own === "VisibilityGroup") return VISIBILITY_GROUP;
        if (own === "BehaviorStatus") { this.usesBehaviorTrees = true; return BEHAVIOR_STATUS; }
        const cls = this.classOf(type.getSymbol());
        if (cls) return typeOfClass(cls);
        if (type.flags & ts.TypeFlags.Null) {
            this.problems.push(problemAt("PTS0001", at, `${at.getText()} starts as null: say what it refers to ` +
                `(${at.getText()}: Runner | null = null)`));
            return null;
        }
        this.refuseType(type.flags & ts.TypeFlags.StringLike ? "string"
            : this.checker.typeToString(this.checker.getBaseTypeOfLiteralType(type)), at);
        return null;
    }

    /** A list of `element`: of a value, not of another list. */
    private listOf(element: PType | null, node: ts.Node, at: ts.Node): PType | null {
        if (!element) return null;
        if (element.k === "list" || element.k === "map" || element.k === "set" || element.k === "event" || element.k === "input" || element.k === "devices"
            || element.k === "void" || element.k === "physicsComp") {
            this.problems.push(problemAt("PTS0001", node, `a list of ${element.k === "list" ? "lists" : spoken(element)} ` +
                `isn't one the match holds: a list holds numbers, booleans, strings, Vec2s, Vec3s, Quats, players or ` +
                `references to entities${element.k === "list" ? " (keep the inner lists in a field of each entity)" : ""}`));
            return null;
        }
        void at;
        return { k: "list", of: element };
    }

    /** A Map<K, V>: K is an i32, enum, string, PlayerID or entity. V is a value or list. */
    mapOf(key: PType | null, value: PType | null, node: ts.Node): PType | null {
        if (!key || !value) return null;
        if (!["int", "enum", "text", "player", "entity", "defined"].includes(key.k)) {
            this.problems.push(problemAt("PTS0001", node, `a Map's key is an i32, enum, string, PlayerID or entity, and ` +
                `this is ${spoken(key)}${key.k === "float" ? " (use i32 instead of number)" : ""}`));
            return null;
        }
        if (value.k === "map" || value.k === "set" || value.k === "event" || value.k === "input" || value.k === "devices"
            || value.k === "void" || value.k === "physicsComp") {
            this.problems.push(problemAt("PTS0001", node, `a Map's value can't be ${spoken(value)}: use numbers, booleans, strings, Vec2, Vec3, Quat, PlayerID, entities or lists`));
            return null;
        }
        return { k: "map", key, value };
    }

    /** A Set<K>: K is an i32, enum, string, PlayerID or entity. */
    setOf(key: PType | null, node: ts.Node): PType | null {
        if (!key) return null;
        if (!["int", "enum", "text", "player", "entity", "defined"].includes(key.k)) {
            this.problems.push(problemAt("PTS0001", node, `a Set's element is an i32, enum, string, PlayerID or entity, and ` +
                `this is ${spoken(key)}${key.k === "float" ? " (use i32 instead of number)" : ""}`));
            return null;
        }
        return { k: "set", of: key };
    }

    private refuseType(written: string, at: ts.Node): void {
        const fix = /^Record</.test(written) ? "use Map<K, V> instead of Record<K, V> in the match"
            : "the match holds f32 (number), i32, boolean, string, Vec2, Vec3, Quat, PlayerID, a reference to a " +
              "simulated class's entity (Runner | null), lists (i32[]), Map<K, V> and Set<T>";
        this.problems.push(problemAt("PTS0001", at, `${written} isn't a type the match holds: ${fix}`));
    }

    private method(cls: SimClass, node: ts.MethodDeclaration): void {
        if (!ts.isIdentifier(node.name)) {
            this.problems.push(problemAt("PTS0002", node.name, "a simulated class's method has a plain name"));
            return;
        }
        const name = node.name.text;
        const flags = ts.getCombinedModifierFlags(node);
        const isStatic = (flags & ts.ModifierFlags.Static) !== 0;
        const isAsync = (flags & ts.ModifierFlags.Async) !== 0;
        if (node.asteriskToken) {
            this.problems.push(problemAt("PTS0002", node.name, `${name} is a generator, which isn't built in simulated ` +
                "code: write an async method with await Match.wait(seconds)"));
            return;
        }
        if (node.typeParameters?.length) {
            this.problems.push(problemAt("PTS0002", node.name, `${name} has type parameters, which simulated code doesn't`));
            return;
        }
        const isAbstract = (flags & ts.ModifierFlags.Abstract) !== 0;
        if (!node.body && !isAbstract) return; // An overload's signature
        const written = this.decorators(node);
        if (isAbstract && written.length) {
            this.problems.push(problemAt("PTS0004", written[0]!.node, `${name} is abstract, which is a method of no mark: ` +
                "the classes under give it a body, and call it from a marked method"));
            return;
        }
        // @after(...) and @before(...) say where it runs, beside its one mark
        const orders = written.filter(m => m.name === "after" || m.name === "before");
        const marks = written.filter(m => !orders.includes(m));
        let kind: MethodKind = "helper";
        let event: string | null = null;
        if (cls.kind === "input") {
            if (name === "sample" && !isStatic && !marks.length) kind = "sample";
            else {
                this.problems.push(problemAt("PTS0002", node.name, `an input has one method, sample(devices: Devices), ` +
                    `which reads the player's devices into its fields; ${name} isn't built`));
                return;
            }
        }
        // @on(...) @local or @onChanged(...) @local, in either order, is one mark: this machine's, as it hears the
        // event; @verified with them hears it once the server confirmed its tick. @command @withOwnership is an owner-only command.
        const verifiedMark = marks.find(m => m.name === "verified");
        let verified = !!verifiedMark;
        const eventMark = marks.find(m => m.name === "on" || m.name === "onChanged");
        const heardHere = marks.length === (verified ? 3 : 2) && !!eventMark
            && marks.some(m => m.name === "local");
        const ownershipMark = marks.find(m => m.name === "withOwnership");
        const withOwnership = !!ownershipMark;
        const ownedCommand = marks.length === 2 && marks.some(m => m.name === "command") && withOwnership;
        if (verifiedMark && !heardHere) {
            const heard = marks.find(m => m.name === "on")?.args[0]?.getText() ?? "Hit";
            this.problems.push(problemAt("PTS0004", verifiedMark.node, `@verified marks a method of this machine's that ` +
                `hears an event once the server confirmed its tick: @on(${heard}) @local @verified ${name}(...) or @onChanged("field") @local @verified ${name}(...)`));
            return;
        }
        if (ownershipMark && !ownedCommand) {
            this.problems.push(problemAt("PTS0004", ownershipMark.node, `@withOwnership marks an instance @command ` +
                `method that only its entity's owner may send: @command @withOwnership ${name}(...)`));
            return;
        }
        if (marks.length > 1 && !heardHere && !ownedCommand) {
            this.problems.push(problemAt("PTS0004", marks[1]!.node, `${name} has two marks: a method is one of ` +
                "@simulate, @on(...), @onChanged(...), @command (with optional @withOwnership) and @view, or @on(...)/@onChanged(...) @local (and @verified)"));
            return;
        }
        const mark = heardHere ? eventMark
            : ownedCommand ? marks.find(m => m.name === "command") : marks[0];
        let eventOf: SimClass | null = null;
        let eventPhysics: PhysicsDim | undefined;
        let eventChunk = false;
        let changedField: SimMethod["changedField"];
        if (mark) {
            switch (mark.name) {
            case "simulate": kind = "simulate"; break;
            case "command": kind = "command"; break;
            case "view": kind = "view"; break;
            case "onChanged": {
                kind = heardHere ? "local" : "on";
                const arg = mark.args[0];
                if (!arg || mark.args.length !== 1 || (!ts.isStringLiteral(arg) && !ts.isNoSubstitutionTemplateLiteral(arg))) {
                    this.problems.push(problemAt("PTS0004", mark.node,
                        `@onChanged takes the watched field's name as a string literal: @onChanged("heat")`));
                    return;
                }
                const fieldName = arg.text;
                let foundField: SimField | undefined;
                let fieldOwner: SimClass | undefined;
                if (isStatic) {
                    foundField = cls.statics.find(f => f.name === fieldName);
                    fieldOwner = foundField ? cls : undefined;
                } else {
                    for (let at: SimClass | null = cls; at; at = at.base) {
                        const hit = at.fields.find(f => f.name === fieldName);
                        if (hit) { foundField = hit; fieldOwner = at; break; }
                        if (at.locals.includes(fieldName)) {
                            this.problems.push(problemAt("PTS0004", arg,
                                `@onChanged("${fieldName}") can't watch a @local field: only simulated state fields trigger Changed events`));
                            return;
                        }
                    }
                }
                if (!foundField || !fieldOwner) {
                    const existsOtherSide = isStatic
                        ? cls.fields.some(f => f.name === fieldName)
                        : cls.statics.some(f => f.name === fieldName);
                    this.problems.push(problemAt("PTS0004", arg, existsOtherSide
                        ? `@onChanged("${fieldName}") on a ${isStatic ? "static" : "non-static"} method can't watch ` +
                          `a ${isStatic ? "non-static" : "static"} field: make the method ${isStatic ? "non-static" : "static"}`
                        : `@onChanged("${fieldName}") names unknown ${isStatic ? "static " : ""}field "${fieldName}" on ${cls.name}`));
                    return;
                }
                const unwatchable = new Set(["text", "list", "map", "set", "geoMesh", "navMesh", "navPath", "animator", "physicsComp", "event", "input", "devices", "void"]);
                if (unwatchable.has(foundField.type.k)) {
                    this.problems.push(problemAt("PTS0004", arg,
                        `@onChanged("${fieldName}") can't watch ${spoken(foundField.type)}: Changed watches numbers, booleans, Vec2, Vec3, Int3, Quat, PlayerID, enums, and entity references`));
                    return;
                }
                event = `Changed<${isStatic ? `${fieldOwner.staticsName}.${foundField.purr}` : `${fieldOwner.name}.${foundField.purr}`}>`;
                changedField = { owner: fieldOwner, field: foundField, isStatic, paramCount: 0 };
                break;
            }
            case "on": {
                kind = heardHere ? "local" : "on";
                const arg = mark.args[0];
                const symbol = arg ? this.checker.getSymbolAtLocation(arg) : undefined;
                const own = ownName(this.checker, symbol);
                event = own?.startsWith("Events.") ? own.slice("Events.".length) : null;
                if (own === "Chunks.Loading" || own === "Chunks.Unloading") {
                    event = own;
                    eventChunk = true;
                    this.usesChunks = true;
                } else if (own?.startsWith("Physics3D.") && own.slice("Physics3D.".length) in PHYSICS3D_EVENTS) {
                    event = own.slice("Physics3D.".length);
                    eventPhysics = 3;
                    this.usePhysics(3, arg!);
                } else if (own?.startsWith("Physics2D.") && own.slice("Physics2D.".length) in PHYSICS2D_EVENTS) {
                    event = own.slice("Physics2D.".length);
                    eventPhysics = 2;
                    this.usePhysics(2, arg!);
                }
                const custom = this.classOf(symbol);
                if (custom?.kind === "event") {
                    event = custom.name;
                    eventOf = custom;
                } else if (!eventPhysics && !eventChunk && (!event || ![...EVENTS, ...SHOWN].includes(event))) {
                    this.problems.push(problemAt("PTS0004", mark.node, `@on takes one of the match's events: ` +
                        `${[...EVENTS, ...SHOWN].map(e => `Events.${e}`).join(", ")}, Physics3D/Physics2D events, ` +
                        "or a class that extends MatchEvent"));
                    return;
                }
                if (kind === "on" && !eventPhysics && SHOWN.includes(event!)) {
                    this.problems.push(problemAt("PTS0004", mark.node, `Events.${event} is this machine's: it's heard ` +
                        `as this machine ${event === "Shown" ? "starts" : "stops"} showing the entity, by ` +
                        `@on(Events.${event}) @local ${name}()`));
                    return;
                }
                if (isStatic && !eventPhysics && SHOWN.includes(event!)) {
                    this.problems.push(problemAt("PTS0004", node.name, `Events.${event} is heard by the entity this ` +
                        `machine ${event === "Shown" ? "starts" : "stops"} showing: ${name} is a method of the object, not static`));
                    return;
                }
                if (kind === "local" && !eventOf && !eventPhysics && !HEARD.includes(event!)) {
                    this.problems.push(problemAt("PTS0004", mark.node, `Events.${event} is the match's alone: this ` +
                        `machine hears ${HEARD.map(e => `Events.${e}`).join(", ")} and the game's own events`));
                    return;
                }
                if (kind === "local" && isStatic && (event === "Spawned" || event === "Destroyed" || eventPhysics)) {
                    this.problems.push(problemAt("PTS0004", node.name, `${eventPhysics ? `Physics${eventPhysics}D` : "Events"}.${event} is heard by the entity it ` +
                        `happens to: ${name} is a method of the object, not static`));
                    return;
                }
                if (kind === "local" && !isStatic && (event === "PlayerJoined" || event === "PlayerLeft")) {
                    this.problems.push(problemAt("PTS0004", node.name, `Events.${event} is the whole match's, heard ` +
                        `once: ${name} is static`));
                    return;
                }
                if (event === "Started" && !isStatic) {
                    this.problems.push(problemAt("PTS0004", node.name, `Events.Started comes before any entity: ` +
                        `its method is static (@on(Events.Started) static ${name}())`));
                    return;
                }
                break;
            }
            case "local":
                this.problems.push(problemAt("PTS0004", mark.node, "@local marks a field of this machine's, or a method " +
                    "that hears an event on this machine (@on(Hit) @local flash(hit: Hit)); this machine's each frame is @view"));
                return;
            default:
                this.problems.push(problemAt("PTS0004", mark.node, `@${mark.name} isn't a method's mark`));
                return;
            }
        }
        if (kind !== "view" && !/^[A-Za-z_][A-Za-z_0-9]*$/.test(name))
            this.problems.push(problemAt("PTS0006", node.name,
                `Rename ${name} using ASCII letters, digits and underscores for a simulated method`));
        // An override is the kind of what it replaces (notes/three/inheritance.md)
        let replaced: SimMethod | undefined;
        for (let at = cls.base; at && !replaced; at = at.base) replaced = at.methods.find(m => m.name === name);
        if (replaced) {
            const theirs = `${replaced.owner.name}.${name}`;
            if (isStatic || replaced.isStatic) {
                this.problems.push(problemAt("PTS0008", node.name, isStatic && replaced.isStatic
                    ? `${cls.name}.${name} is static, and so is ${theirs} above it: a static is its class's own, which ` +
                      "a class under never replaces. Rename one"
                    : `${name} is ${isStatic ? "static" : "an object's method"} here, and ${theirs} above it is ` +
                      `${replaced.isStatic ? "static" : "an object's method"}: rename one`));
                return;
            }
            if (isAbstract) {
                this.problems.push(problemAt("PTS0008", node.name, `${name} is abstract, and ${theirs} above it has a ` +
                    "body: an abstract method is declared where the classes under give it theirs"));
                return;
            }
            if (replaced.kind === "command") {
                this.problems.push(problemAt("PTS0004", node.name, `${theirs} is a command, which is one for every ` +
                    `class under ${replaced.owner.name}, and ${cls.name} overrides it: send an event in the command ` +
                    `(this.send(Upgrade, { ... })) and hear it in an @on(Upgrade) method each class overrides`));
                return;
            }
            const same = kind === replaced.kind && event === replaced.event && eventPhysics === replaced.eventPhysics
                && verified === replaced.verified;
            if (!marks.length) {
                kind = replaced.kind;
                event = replaced.event;
                eventOf = replaced.eventOf;
                eventPhysics = replaced.eventPhysics;
                changedField = replaced.changedField;
                verified = replaced.verified;
            } else if (!same) {
                this.problems.push(problemAt("PTS0004", marks[0]!.node, `${name} overrides ${theirs}, ` +
                    `${spokenKind(replaced)}, and an override is the kind of method it replaces: leave its mark out`));
                return;
            }
            if (isAsync !== replaced.isAsync) {
                this.problems.push(problemAt("PTS0004", node.name, `${name} overrides ${theirs}, which is ` +
                    `${replaced.isAsync ? "async" : "not async"}: both must match`));
                return;
            }
        }
        if (withOwnership && isStatic) {
            this.problems.push(problemAt("PTS0004", ownershipMark!.node, `@withOwnership checks who owns the entity, ` +
                `and ${name} is static (has no entity): take sender: Sender instead`));
            return;
        }
        if (isAsync && (kind === "simulate" || kind === "command" || kind === "sample")) {
            this.problems.push(problemAt("PTS0004", node.name, kind === "simulate"
                ? `a @simulate method runs each tick and can't be async: call an async helper method from it, or make an @on(...) method async`
                : kind === "command"
                ? `a @command method can't be async: call an async helper method from it`
                : `an input's sample can't be async`));
            return;
        }
        if (orders.length && kind !== "simulate" && kind !== "on") {
            this.problems.push(problemAt("PTS0004", orders[0]!.node, `@${orders[0]!.name} orders the match's methods ` +
                `in the tick: a @simulate method, or an @on(...) method of the match against another of its event` +
                (kind === "helper" ? `; ${name} runs where it's called` : "")));
            return;
        }
        if (kind === "view" && isStatic) {
            this.problems.push(problemAt("PTS0004", node.name, `a @view runs for each entity the page shows: ${name} ` +
                "isn't static"));
            return;
        }
        if (kind === "view") {
            // A view is the page's code: what it's given is the binding's (a model), never lowered
            cls.methods.push({ name, node, owner: cls, kind, isStatic, event, eventOf, verified, withOwnership: false, isAsync,
                               params: [], sender: null,
                               returns: VOID, doc: docOf(node), purr: `${cls.name}_${name}`, after: [], before: [],
                               isAbstract: false });
            return;
        }
        if (kind === "local") {
            if (changedField) {
                if (node.parameters.length > 2) {
                    this.problems.push(problemAt("PTS0004", node.parameters[2]!,
                        `@onChanged("${changedField.field.name}") takes (), (newValue), or (oldValue, newValue)`));
                    return;
                }
                for (const p of node.parameters) {
                    if (p.type) {
                        const given = this.typeOfNode(p.type, p.name);
                        if (!given || !sameType(given, changedField.field.type)) {
                            this.problems.push(problemAt("PTS0004", p,
                                `@onChanged("${changedField.field.name}") parameter ${p.name.getText()} must match ${changedField.field.name}'s type (${spoken(changedField.field.type)})`));
                            return;
                        }
                    }
                }
                const paramCount = node.parameters.length as 0 | 1 | 2;
                changedField = { ...changedField, paramCount };
                cls.methods.push({
                    name, node, owner: cls, kind, isStatic, event, eventOf, changedField, verified, withOwnership: false, isAsync,
                    params: [], sender: null,
                    returns: VOID, doc: docOf(node), purr: `${cls.name}_${name}`, after: [], before: [],
                    isAbstract: false,
                });
                return;
            }
            // The page's code too, handed the event it hears
            const [first, ...rest] = node.parameters;
            const given = first?.type ? this.typeOfNode(first.type, first.name) : null;
            if (first && (!given || given.k !== "event" || given.name !== event)) {
                this.problems.push(problemAt("PTS0004", first, `an @on(${eventOf ? event : `Events.${event}`}) @local ` +
                    `method is handed its event (e: ${eventOf ? event : `Events.${event}`}), or nothing`));
                return;
            }
            if (rest.length) {
                this.problems.push(problemAt("PTS0004", rest[0]!, `an @on(...) @local method is handed its event alone`));
                return;
            }
            cls.methods.push({ name, node, owner: cls, kind, isStatic, event, eventOf, verified, withOwnership: false, isAsync,
                               params: [], sender: null,
                               returns: VOID, doc: docOf(node), purr: `${cls.name}_${name}`, after: [], before: [],
                               isAbstract: false });
            return;
        }
        const params: SimParam[] = [];
        let sender: SimParam | null = null;
        const seenComps = new Set<string>();
        node.parameters.forEach((p, i) => {
            if (!ts.isIdentifier(p.name)) {
                this.problems.push(problemAt("PTS0002", p.name, "a destructured parameter isn't built: name it"));
                return;
            }
            if (p.dotDotDotToken) {
                this.problems.push(problemAt("PTS0002", p, "a rest parameter isn't built in simulated code"));
                return;
            }
            if (!p.type) {
                this.problems.push(problemAt("PTS0001", p.name, `${p.name.text} has no type: write one`));
                return;
            }
            const isSender = ts.isTypeReferenceNode(p.type)
                && ownName(this.checker, this.checker.getSymbolAtLocation(p.type.typeName)) === "Sender";
            const type = this.typeOfNode(p.type, p.name);
            if (!type) return;
            if (isSender) {
                if (kind !== "command") {
                    this.problems.push(problemAt("PTS0004", p, `${p.name.text}: Sender is who sent a command: mark ` +
                        `${name} @command, or write PlayerID`));
                    return;
                }
                if (i !== node.parameters.length - 1) {
                    this.problems.push(problemAt("PTS0004", p, `a command's sender is its last parameter ` +
                        `(${p.name.text}: Sender or ${p.name.text}?: Sender), as the page calls it without one`));
                    return;
                }
                sender = { name: p.name.text, node: p, type };
                return;
            }
            if (type.k === "animator" && (kind === "simulate" || kind === "on" || kind === "command")) {
                if (kind !== "command" && (p.questionToken || p.initializer)) {
                    this.problems.push(problemAt("PTS0002", p, "an optional parameter isn't built (but a command's last, sender?: Sender)"));
                    return;
                }
                if (seenComps.has("Animator.Animated")) {
                    this.problems.push(problemAt("PTS0008", p, `${name} takes PurrAnimator twice`));
                    return;
                }
                seenComps.add("Animator.Animated");
                this.usesAnimator = true;
                params.push({ name: p.name.text, node: p, type, component: "animator" });
                return;
            }
            if (type.k === "physicsComp" && (kind === "simulate" || kind === "on" || kind === "command")) {
                if (type.name === "TilemapCollider") {
                    this.problems.push(problemAt("PTS0004", p,
                        "TilemapCollider compiles into merged Box colliders at spawn time and cannot be taken as a system parameter"));
                    return;
                }
                if (kind !== "command" && (p.questionToken || p.initializer)) {
                    this.problems.push(problemAt("PTS0002", p, `an optional parameter isn't built (but a command's ` +
                        "last, sender?: Sender)"));
                    return;
                }
                if (seenComps.has(type.purr)) {
                    this.problems.push(problemAt("PTS0008", p, `${name} takes ${spoken(type)} twice`));
                    return;
                }
                seenComps.add(type.purr);
                params.push({ name: p.name.text, node: p, type, component: "physics" });
                return;
            }
            if (p.questionToken || p.initializer) {
                this.problems.push(problemAt("PTS0002", p, `an optional parameter isn't built (but a command's ` +
                    "last, sender?: Sender)"));
                return;
            }
            if (type.k === "chunk" && kind === "on" && eventChunk && i === 0) {
                params.push({ name: p.name.text, node: p, type });
                return;
            }
            if (type.k === "event") {
                if (kind !== "on" || i !== 0 || type.name !== event || type.physics !== eventPhysics) {
                    const written = type.of ? type.name : type.physics ? `Physics${type.physics}D.${type.name}` : `Events.${type.name}`;
                    this.problems.push(problemAt("PTS0004", p, `${written} is what an @on(${written}) method is handed, first`));
                    return;
                }
                params.push({ name: p.name.text, node: p, type });
                return;
            }
            if (type.k === "input") {
                if (kind !== "simulate") {
                    this.problems.push(problemAt("PTS0004", p, `${spoken(type)} is a player's input, which a ` +
                        `@simulate method of an entity takes: the input of the player who owns it`));
                    return;
                }
                params.push({ name: p.name.text, node: p, type });
                return;
            }
            if (type.k === "devices") {
                if (kind !== "sample") {
                    this.problems.push(problemAt("PTS0004", p, "the devices are read by an input's sample(devices)"));
                    return;
                }
                params.push({ name: p.name.text, node: p, type });
                return;
            }
            if (type.k === "entity" && type.of && (kind === "simulate" || kind === "on")) {
                if (!isStatic && type.of === cls) {
                    this.problems.push(problemAt("PTS0004", p,
                        `${name} is already a method on ${cls.name}: access its fields via \`this\` instead of a parameter`));
                    return;
                }
                if (seenComps.has(type.of.name)) {
                    this.problems.push(problemAt("PTS0008", p, `${name} takes ${type.of.name} twice`));
                    return;
                }
                seenComps.add(type.of.name);
                params.push({ name: p.name.text, node: p, type, component: "simulated" });
                return;
            }
            if (kind === "on" && changedField) {
                const valueParamsCount = params.filter(x => !x.component).length;
                if (valueParamsCount >= 2) {
                    this.problems.push(problemAt("PTS0004", p,
                        `@onChanged("${changedField.field.name}") takes (), (newValue), or (oldValue, newValue) (plus optional component parameters)`));
                    return;
                }
                if (!sameType(type, changedField.field.type)) {
                    this.problems.push(problemAt("PTS0004", p,
                        `@onChanged("${changedField.field.name}") parameter ${p.name.text} must match ${changedField.field.name}'s type (${spoken(changedField.field.type)})`));
                    return;
                }
                params.push({ name: p.name.text, node: p, type });
                return;
            }
            if (kind === "simulate" || kind === "on" || kind === "sample") {
                const evtLabel = eventOf ? event : eventPhysics ? `Physics${eventPhysics}D.${event}` : `Events.${event}`;
                this.problems.push(problemAt("PTS0004", p, kind === "simulate"
                    ? `a @simulate method takes component parameters (body: Physics3D.Body, state: CrateState), a player's input (controls: Controls), or nothing`
                    : kind === "on" ? `an @on method takes its event (e: ${evtLabel}) and optional component parameters`
                    : "sample takes the devices (devices: Devices)"));
                return;
            }
            if (kind === "command") {
                if (type.k === "map" || type.k === "set") {
                    this.problems.push(problemAt("PTS0001", p.name, `a command carries values, text and lists, not ${spoken(type)}`));
                    return;
                }
                if (type.k === "list" && type.of.k === "text") {
                    this.problems.push(problemAt("PTS0001", p.name, "a command's list holds numbers, booleans, vectors, players or entities, not strings: pass text in a string parameter"));
                    return;
                }
            }
            params.push({ name: p.name.text, node: p, type });
        });
        const hasCompParams = params.some(p => p.component !== undefined);
        if (kind === "simulate" && isStatic && params.some(p => p.type.k === "input") && !hasCompParams) {
            this.problems.push(problemAt("PTS0004", node.name,
                `a static @simulate method taking an Input also needs at least one component parameter (e.g. body: Physics3D.Body) to match entities`));
            return;
        }
        if (kind === "on" && isStatic && !hasCompParams
            && (eventPhysics !== undefined || ["EarlySpawned", "Spawned", "Destroyed"].includes(event!))) {
            const evtLabel = eventPhysics ? `Physics${eventPhysics}D.${event}` : `Events.${event}`;
            this.problems.push(problemAt("PTS0004", node.name, `${evtLabel} is heard by the entity it ` +
                `happens to: ${name} is a method of the object, or a static ECS handler with component parameters (e: ${evtLabel}, state: MyState)`));
            return;
        }
        if (kind === "command" && !sender && !withOwnership) {
            this.problems.push(problemAt("PTS0004", node.name, isStatic
                ? `${name} is a static @command, which takes sender: Sender (or sender?: Sender) so it knows who sent it`
                : `${name} is a @command with neither a sender parameter nor @withOwnership: add sender: Sender ` +
                  `(or sender?: Sender), or mark it @command @withOwnership if only its owner may send it`));
            return;
        }
        let returns: PType = VOID;
        if (node.type) {
            if (isAsync) {
                if (ts.isTypeReferenceNode(node.type) && ts.isIdentifier(node.type.typeName)
                    && node.type.typeName.text === "Promise" && node.type.typeArguments?.length === 1) {
                    returns = this.typeOfNode(node.type.typeArguments[0]!, node.type) ?? VOID;
                } else {
                    this.problems.push(problemAt("PTS0001", node.type, `an async method returns Promise<T> (or omit the return type for void)`));
                }
            } else {
                returns = this.typeOfNode(node.type, node.type) ?? VOID;
            }
        } else if (kind === "helper") {
            const signature = this.checker.getSignatureFromDeclaration(node);
            const type = signature && this.checker.getReturnTypeOfSignature(signature);
            const awaited = isAsync && type ? this.checker.getAwaitedType(type) : type;
            if (awaited && !(awaited.flags & ts.TypeFlags.Void)) {
                this.problems.push(problemAt("PTS0001", node.name, `${name} gives a value: write its type ` +
                    `(${isAsync ? `async ${name}(...): Promise<f32>` : `${name}(...): f32`})`));
            }
        }
        if (kind !== "helper" && returns.k !== "void") {
            this.problems.push(problemAt("PTS0004", node.type ?? node.name, `a ${kind === "sample" ? "sample"
                : "@" + kind} method gives nothing back`));
        }
        if (changedField) {
            const valueCount = params.filter(p => !p.component).length as 0 | 1 | 2;
            changedField = { ...changedField, paramCount: valueCount };
        }
        const method: SimMethod = {
            name, node, owner: cls, kind, isStatic, event, eventOf, ...(eventPhysics ? { eventPhysics } : {}),
            ...(eventChunk ? { eventChunk: true } : {}),
            ...(changedField ? { changedField } : {}),
            verified, withOwnership, isAsync, params, sender, returns, doc: docOf(node),
            purr: `${cls.name}_${name}`, after: [], before: [], isAbstract,
        };
        cls.methods.push(method);
        if (orders.length) this.orders.push({ method, marks: orders });
        if (replaced && (kind === "simulate" || kind === "on")) this.replaces.set(method, replaced);
    }

    private isBehaviorTreeField(node: ts.PropertyDeclaration): boolean {
        if (node.type && ts.isTypeReferenceNode(node.type)) {
            if (ownName(this.checker, this.checker.getSymbolAtLocation(node.type.typeName)) === "BehaviorTree") return true;
        }
        if (node.initializer) {
            const t = this.checker.getTypeAtLocation(node.initializer);
            if (ownName(this.checker, t.getSymbol() ?? t.aliasSymbol) === "BehaviorTree") return true;
        }
        return false;
    }

    private parseBehaviorTrees(): void {
        for (const item of this.pendingBehaviorTrees) {
            const { cls, node, name } = item;
            if (!node.initializer) {
                this.problems.push(problemAt("PTS0004", node.name, `${name} must be initialized with a BehaviorTree expression (e.g. BehaviorTree.selector(...))`));
                continue;
            }
            const buildOps: string[] = [];
            const leaves: SimMethod[] = [];
            if (!this.parseBtNode(node.initializer, cls, buildOps, leaves)) continue;
            const prefix = `${cls.name}_${name}`;
            const bt: SimBehaviorTree = {
                owner: cls, name, node,
                holder: `${prefix}_Holder`,
                param: `bt_${prefix}`,
                run: `${prefix}_Run`,
                buildOps, leaves, used: false,
            };
            cls.behaviorTrees.push(bt);
            this.behaviorAgentClasses.add(cls);
            this.usesBehaviorTrees = true;
        }
    }

    private parseBtNode(expr: ts.Expression, agent: SimClass, buildOps: string[], leaves: SimMethod[]): boolean {
        while (ts.isParenthesizedExpression(expr)) expr = expr.expression;
        if (ts.isArrowFunction(expr)) {
            if (expr.parameters.length !== 1 || !ts.isIdentifier(expr.parameters[0]!.name)) {
                this.problems.push(problemAt("PTS0004", expr, `a BehaviorTree leaf arrow takes one parameter: g => g.attack()`));
                return false;
            }
            const pname = expr.parameters[0]!.name.text;
            let body: ts.Expression | null = null;
            if (!ts.isBlock(expr.body)) {
                body = expr.body;
            } else if (expr.body.statements.length === 1 && ts.isReturnStatement(expr.body.statements[0]!) && expr.body.statements[0]!.expression) {
                body = expr.body.statements[0]!.expression;
            }
            if (body && ts.isCallExpression(body) && body.arguments.length === 0
                && ts.isPropertyAccessExpression(body.expression) && ts.isIdentifier(body.expression.expression)
                && body.expression.expression.text === pname) {
                const mname = body.expression.name.text;
                const method = agent.methods.find(m => m.name === mname && !m.isStatic && m.kind === "helper" && m.params.length === 0 && m.returns.k === "behaviorStatus");
                if (method) {
                    let idx = leaves.indexOf(method);
                    if (idx < 0) {
                        idx = leaves.length;
                        leaves.push(method);
                    }
                    buildOps.push(`holder.tree.Leaf(${idx});`);
                    return true;
                }
            }
            this.problems.push(problemAt("PTS0004", expr, `a BehaviorTree<${agent.name}> leaf must call a parameterless method on ${agent.name} returning BehaviorStatus (e.g. g => g.attack())`));
            return false;
        }
        if (ts.isCallExpression(expr) && ts.isPropertyAccessExpression(expr.expression) && ts.isIdentifier(expr.expression.expression)
            && ownName(this.checker, this.checker.getSymbolAtLocation(expr.expression.expression)) === "BehaviorTree") {
            const op = expr.expression.name.text;
            const args = expr.arguments;
            if (op === "selector" || op === "sequence") {
                if (args.length === 0) {
                    this.problems.push(problemAt("PTS0004", expr, `BehaviorTree.${op} needs at least one child node`));
                    return false;
                }
                buildOps.push(`holder.tree.${op === "selector" ? "Selector" : "Sequence"}();`);
                for (const a of args) if (!this.parseBtNode(a, agent, buildOps, leaves)) return false;
                buildOps.push("holder.tree.End();");
                return true;
            }
            if (op === "inverter" || op === "succeeder") {
                if (args.length !== 1) {
                    this.problems.push(problemAt("PTS0004", expr, `BehaviorTree.${op} takes one child node`));
                    return false;
                }
                buildOps.push(`holder.tree.${op === "inverter" ? "Inverter" : "Succeeder"}();`);
                if (!this.parseBtNode(args[0]!, agent, buildOps, leaves)) return false;
                buildOps.push("holder.tree.End();");
                return true;
            }
            if (op === "repeat" || op === "cooldown") {
                const count = args.length === 2 && ts.isNumericLiteral(args[0]!) ? Number(args[0]!.text) : NaN;
                if (!Number.isInteger(count)) {
                    this.problems.push(problemAt("PTS0004", expr, `BehaviorTree.${op} takes a constant integer and one child node`));
                    return false;
                }
                buildOps.push(`holder.tree.${op === "repeat" ? "Repeat" : "Cooldown"}(${count});`);
                if (!this.parseBtNode(args[1]!, agent, buildOps, leaves)) return false;
                buildOps.push("holder.tree.End();");
                return true;
            }
            if (op === "wait") {
                const ticks = args.length === 1 && ts.isNumericLiteral(args[0]!) ? Number(args[0]!.text) : NaN;
                if (!Number.isInteger(ticks)) {
                    this.problems.push(problemAt("PTS0004", expr, `BehaviorTree.wait takes a constant tick count`));
                    return false;
                }
                buildOps.push(`holder.tree.Wait(${ticks});`);
                return true;
            }
            if (op === "leaf" && args.length === 1) {
                return this.parseBtNode(args[0]!, agent, buildOps, leaves);
            }
        }
        this.problems.push(problemAt("PTS0004", expr, `not a compile-time BehaviorTree node: use BehaviorTree.selector, sequence, inverter, succeeder, repeat, cooldown, wait, or g => g.method()`));
        return false;
    }
}

/** What a reference to a game's class is: an entity of a simulated class, an input, an event. */
function typeOfClass(cls: SimClass): PType {
    return cls.kind === "input" ? { k: "input", of: cls }
        : cls.kind === "event" ? { k: "event", name: cls.name, of: cls }
        : { k: "entity", of: cls };
}

/** What a method is, as its marks say it. */
function spokenKind(m: SimMethod): string {
    const on = m.eventOf ? m.event : `Events.${m.event}`;
    switch (m.kind) {
    case "simulate": return "a @simulate method";
    case "on": return `an @on(${on}) method`;
    case "local": return `an @on(${on}) @local${m.verified ? " @verified" : ""} method`;
    case "view": return "a @view method";
    case "command": return "a @command method";
    default: return "a method of no mark";
    }
}
