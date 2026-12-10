// A simulated method's body as Purr (notes/three/typescript.md, What it becomes): its statements and expressions, and
// what it reaches, which says the parameters of the system, handler, command or function it becomes.

import ts from "@typescript/typescript6";
import { ownName, type Classes } from "./classes.js";
import {
    BOOL, FLOAT, INT, PLAYER, QUAT, TEXT, VEC2, VEC3, VOID,
    problemAt, purrLocal, purrType, sameType, spoken,
    type Problem, type PType, type Shown, type SimClass, type SimMethod,
} from "./model.js";
import type { Out } from "./out.js";
import type { Dispatch, Tree, Variant } from "./tree.js";

/** None, read, written. */
export type Access = 0 | 1 | 2;

/** What a method's code reaches: its parameters in Purr. */
export class Needs {
    self: Access = 0;
    transform: Access = 0;
    time = false;
    world: Access = 0;
    /** The entity itself (this): a function is handed it. */
    entity = false;
    /** The components of the entity's other classes it reaches, those above the method's own or under it. */
    readonly components = new Map<SimClass, Access>();
    readonly statics = new Map<SimClass, Access>();
    /** The classes its loops go through (findAll), and whether a loop reads their fields from the row. */
    readonly queries = new Map<SimClass, boolean>();

    component(cls: SimClass, access: Access): void {
        this.components.set(cls, Math.max(this.components.get(cls) ?? 0, access) as Access);
    }

    static(cls: SimClass, access: Access): void {
        this.statics.set(cls, Math.max(this.statics.get(cls) ?? 0, access) as Access);
    }

    key(): string {
        return [this.self, this.transform, this.time, this.world, this.entity,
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
}

interface Local {
    readonly purr: string;
    readonly type: PType;
    /** A const given a whole number in a number's type (Math.floor's): an i32 takes it. */
    readonly rounded?: boolean;
    readonly row?: { readonly name: string; readonly cls: SimClass };
    /** A parameter, or a loop's value: read, never changed in place (a list of it is a copy TypeScript shares). */
    readonly given?: boolean;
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
const LIST_CHANGES = new Set(["push", "pop", "splice", "sort"]);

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

/** What a call through a reference that tests the entity's class reaches: what each case's body does. */
export function anyNeeds(dispatch: Dispatch, helperNeeds: ReadonlyMap<string, Needs>): { needs: Needs; writes: boolean } {
    const needs = new Needs();
    let writes = false;
    let world: Access = 1;
    for (const c of dispatch.cases) {
        const n = helperNeeds.get(c.variant.key) ?? new Needs();
        writes ||= n.self === 2 || n.transform === 2 || [...n.components.values()].includes(2);
        needs.time ||= n.time;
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
    private readonly checker: ts.TypeChecker;
    private readonly classes: Classes;
    private readonly tree: Tree;
    private readonly helperNeeds: ReadonlyMap<string, Needs>;
    private readonly shownIndex: ReadonlyMap<ts.CallExpression, number>;
    private readonly support: Set<string>;
    /** The method's class: its component is purrSelf. */
    private readonly owner: SimClass;
    /** The class the code is compiled for: its calls on `this` run that class's overrides. */
    private readonly runsFor: SimClass;
    private readonly form: Compile["form"];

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
        this.owner = method.owner;
        this.runsFor = as?.view ?? method.owner;
        this.form = as?.form ?? (method.kind === "helper" ? "function" : "entry");
        this.inHelper = this.form !== "entry";
        this.isInput = method.owner.kind === "input";
        for (const p of method.params) this.declare(p.name, p.type, p.node.name, false, true);
        if (method.sender) this.declare(method.sender.name, PLAYER, method.sender.node.name);
    }

    /** A parameter's name in Purr (a Purr keyword gets a _). */
    purrName(name: string): string {
        return this.find(name)?.purr ?? name;
    }

    /** The body's statements, each a line or more of `out`. False once something in it was refused. */
    body(indent: number): boolean {
        const body = this.method.node.body!;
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
                this.out.line(indent + 1, `case ${value.whole ?? value.code}:`, clause);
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
        }
        const init = skipOuter(d.initializer);
        if (ts.isCallExpression(init) && ts.isPropertyAccessExpression(init.expression) && init.expression.name.text === "pop"
            && this.isList(init.expression.expression)) {
            // const last = items.pop(): the last element, taken out (the element type's zero from an empty list)
            const list = this.expression(init.expression.expression);
            if (list.type.k !== "list") throw this.refuse("PTS0002", init, "pop takes the last element of a list");
            const element = list.type.of;
            if (type && !sameType(type, element)) {
                throw this.refuse("PTS0001", d.initializer, `this is ${spoken(element)}, where ${spoken(type)} is`);
            }
            const purr = this.declare(d.name.text, element, d.name);
            this.out.line(indent, `mut ${purrType(element)} ${purr} = ${zeroOf(element)};`, d);
            this.listChange(init, init.expression.expression, "pop", d, indent, purr);
            return;
        }
        const value = this.expression(d.initializer, type ?? undefined);
        this.notShared(d.initializer, value);
        if (value.type.k === "void") throw this.refuse("PTS0002", d.initializer, "this gives no value to keep");
        if (value.row) throw this.refuse("PTS0002", d.initializer, "a loop's entity is used where it's named");
        if (!type) type = value.whole !== undefined && value.type.k === "int" ? FLOAT : value.type;
        const code = this.coerce(value, type, d.initializer);
        // A const list changed in place (push, sort) is mut in Purr too
        const mutable = (!isConst || type.k === "list") && this.assigned(d.name);
        const purr = this.declare(d.name.text, type, d.name, !mutable && type.k === "float" && !!value.rounded);
        if (type.k === "devices" && mutable) throw this.refuse("PTS0002", d.name, "a part of the devices is read, not changed");
        // A part of the devices is named by Purr's own type (Keyboard, Mouse): var says it
        this.out.line(indent, `${mutable ? "mut " : ""}${type.k === "devices" ? "var" : purrType(type)} ${purr} = ${code};`, d);
    }

    /** Whether a variable is ever changed after it's declared: assigned, or a list of it changed in place. */
    private assigned(name: ts.Identifier): boolean {
        const symbol = this.checker.getSymbolAtLocation(name);
        let found = false;
        // What a write changes: items[i] and items.length change items
        const root = (e: ts.Expression): ts.Expression => {
            e = skipOuter(e);
            while (ts.isElementAccessExpression(e) || (ts.isPropertyAccessExpression(e) && e.name.text === "length")) {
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
                    && LIST_CHANGES.has(node.expression.name.text) ? root(node.expression.expression) : null;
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
        const cls = this.findAllOf(iterated);
        if (!cls && this.isList(iterated)) {
            // A list's elements, each a copy, in order
            if (!ts.isVariableDeclarationList(node.initializer) || node.initializer.declarations.length !== 1
                || !ts.isIdentifier(node.initializer.declarations[0]!.name)) {
                throw this.refuse("PTS0002", node.initializer, "for ... of names one variable (const score)");
            }
            const name = node.initializer.declarations[0]!.name as ts.Identifier;
            if (this.assigned(name)) throw this.refuse("PTS0002", name, `${name.text} is each element in turn: keep a changed one in a let of its own`);
            const list = this.expression(iterated);
            if (list.type.k !== "list") throw this.refuse("PTS0002", iterated, "for ... of goes through a list or Runner.findAll()");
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
            throw this.refuse("PTS0002", iterated, "for ... of goes through a list, or a simulated class's entities " +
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
        this.scoped(() => {
            this.scopes[this.scopes.length - 1]!.set(name.text, {
                purr: `${row}.entity`, type: { k: "entity", of: cls }, row: { name: row, cls },
            });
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
        const [arrow, options] = this.args(node, [1, 2]);
        if (!arrow || !ts.isArrowFunction(arrow) || arrow.parameters.length) {
            throw this.refuse("PTS0002", arrow ?? node, "View takes a function of no parameters, written there: " +
                "View(() => sound.play())");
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
            if (!["float", "int", "bool", "vec2", "vec3", "quat", "player", "entity", "text", "list"].includes(type.k)) {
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
            && (!!this.tree.field(name, cls) || ["position", "rotation", "owner"].includes(name));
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
                        || name === "destroy") {
                        throw this.refuse("PTS0007", n, `${name} is the match's code, which the page doesn't have: ` +
                            "call it outside the View, and hand the View what it needs");
                    }
                    return; // The page's: a @local field, a @view
                }
                if (ts.isIdentifier(root)) {
                    const local = outerLocal(root);
                    const own = ownName(this.checker, this.checker.getSymbolAtLocation(root));
                    if ((local && local.type.k === "event") || own === "Time"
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

    private assignment(left: ts.Expression, operator: string, right: ts.Expression, node: ts.Node, indent: number): void {
        if (!["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>="].includes(operator)) {
            throw this.refuse("PTS0002", node, `${operator} isn't built in simulated code`);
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
        if (target.kind === "plain") {
            this.out.line(indent, `${target.code} ${operator} ${code};`, node);
            return;
        }
        // Another entity's: its component is changed through the World, the value worked out before
        const n = ++this.temps;
        let given = code;
        if (!/^[\w.]+$/.test(code)) {
            given = `purrValue${n}`;
            this.out.line(indent, `${purrType(target.type)} ${given} = ${code};`, node);
        }
        this.out.line(indent, `purrWorld.Edit<${target.component}>(${target.entity}, purrEdit${n})`, node);
        this.out.line(indent, "{", null);
        this.out.line(indent + 1, `purrEdit${n}.${target.field} ${operator} ${given};`, node);
        this.out.line(indent, "}", null);
    }

    /** What an assignment changes: a local, a field of this entity or of the statics, or another entity's. */
    private target(node: ts.Expression):
        | { kind: "plain"; code: string; type: PType }
        | { kind: "edit"; component: string; entity: string; field: string; type: PType } {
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
                    "changes the match alone: keep it in a field (a static one for one value of the match), or change it " +
                    "in a @view method");
            }
            if (local.row) throw this.refuse("PTS0002", node, "a loop's variable is the entity it's at");
            return { kind: "plain", code: local.purr, type: local.type };
        }
        if (!ts.isPropertyAccessExpression(node)) {
            throw this.refuse("PTS0002", node, "simulated code sets a variable or a field (this.speed = 2)");
        }
        const name = node.name.text;
        const object = node.expression;
        const statics = this.staticsAt(object);
        if (statics) {
            const found = this.tree.staticField(name, statics);
            if (!found) throw this.refuse("PTS0002", node.name, `${statics.name} has no static field ${name} of the match's`);
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample sets its own fields alone");
            // A static is its declaring class's: Harvester.count, where Unit declares it, is Unit's
            this.needs.static(found.owner, 2);
            return { kind: "plain", code: `purr${found.owner.name}Statics.${found.field.purr}`, type: found.field.type };
        }
        if (object.kind === ts.SyntaxKind.ThisKeyword) {
            const cls = this.method.owner;
            if (this.isInput) {
                const field = cls.fields.find(f => f.name === name);
                if (!field) throw this.refuse("PTS0002", node.name, `${cls.name} has no field ${name}`);
                return { kind: "plain", code: field.purr, type: field.type };
            }
            if (name === "position" || name === "rotation") {
                this.needs.transform = 2;
                return { kind: "plain", code: `purrTransform.local${name === "position" ? "Position" : "Rotation"}`,
                         type: name === "position" ? VEC3 : QUAT };
            }
            const { field, owner } = this.instanceField(cls, name, node);
            this.need(owner, 2);
            return { kind: "plain", code: `${this.componentName(owner)}.${field.purr}`, type: field.type };
        }
        const entity = this.expression(object);
        if (entity.type.k !== "entity" || !entity.type.of) {
            throw this.refuse("PTS0002", node, `simulated code sets a field of this entity, of the statics or of ` +
                `another entity; ${object.getText()} is ${spoken(entity.type)}, which is set whole`);
        }
        const of = entity.type.of;
        this.needs.world = 2;
        if (name === "position" || name === "rotation") {
            return { kind: "edit", component: "Transform", entity: entity.code,
                     field: name === "position" ? "localPosition" : "localRotation", type: name === "position" ? VEC3 : QUAT };
        }
        const { field, owner } = this.instanceField(this.narrowed(object, of), name, node);
        return { kind: "edit", component: owner.name, entity: this.cast(entity.code, of, owner), field: field.purr,
                 type: field.type };
    }

    /** A field of an entity of `cls`, and the class that declares it: its component holds it. */
    private instanceField(cls: SimClass, name: string, node: ts.Node) {
        const found = this.tree.field(name, cls);
        if (found) return found;
        if (this.tree.isLocal(name, cls)) {
            throw this.refuse("PTS0002", node, `${cls.name}'s ${name} is @local, this machine's, which the match ` +
                "never sees: read and write it in a @view method");
        }
        if (name === "owner" || name === "mine" || name === "alive") {
            throw this.refuse("PTS0002", node, `${name} is the match's to say: it isn't set here` +
                (name === "owner" ? " (spawn it with an owner: Runner.spawn({ owner: e.player }))" : ""));
        }
        throw this.refuse("PTS0002", node, `${cls.name} has no field ${name} of the match's`);
    }

    // ---------------------------------------------------------------------------------------------------- expressions

    private condition(node: ts.Expression): string {
        const value = this.expression(node, BOOL);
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
        if (ts.isNonNullExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
            return this.expression(node.expression, want);
        }
        if (ts.isIdentifier(node)) return this.identifier(node, want);
        if (ts.isPropertyAccessExpression(node)) return this.property(node);
        if (ts.isCallExpression(node)) return this.call(node);
        if (ts.isNewExpression(node)) return this.construct(node);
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
        if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return this.textLiteral(node.text, node);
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

    private textLiteral(text: string, node: ts.Node): Value {
        const code = purrText(text);
        if (code === null) {
            throw this.refuse("PTS0002", node, "the match's text holds no control character but a line end (\\n, \\r) " +
                "and a tab (\\t)");
        }
        return { code, type: TEXT };
    }

    /** A value text shows (in a template, joined by +, String(x)): text, a number or a boolean. */
    private asText(node: ts.Expression): string {
        const value = this.expression(node);
        if (value.type.k === "text") return value.code;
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
        case "toString":
            this.args(node, 0);
            return text;
        }
        throw this.refuse("PTS0002", node.expression, `a string's ${name} isn't built in simulated code: it has length, ` +
            "includes, startsWith, endsWith, indexOf, slice, charAt and replaceAll, and joins with + and `${...}`");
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
        case "push": case "pop": case "splice": case "sort":
            throw this.refuse("PTS0002", node, `${name} changes the list, so it's a statement of its own ` +
                `(${node.getText()};)${name === "pop" ? ", or a const's value (const last = items.pop())" : ""}`);
        }
        throw this.refuse("PTS0002", node.expression, `a list's ${name} isn't built in simulated code: it has length, ` +
            "[i], push, pop, splice(i, 1), splice(i, 0, x), sort((a, b) => ...), includes, indexOf, and for ... of");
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
            if (args.length !== 1 || !by || !ts.isArrowFunction(by) || by.parameters.length !== 2
                || !by.parameters.every(p => ts.isIdentifier(p.name))) {
                throw this.refuse("PTS0002", node!, "sort says how two elements go, as a number under 0 where the first " +
                    "goes first: items.sort((a, b) => a - b). With nothing, TypeScript sorts them as text");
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

    /**
     * A list put whole in a place (a variable, a field, a return): TypeScript would share it, where the match puts a
     * copy, so it's a new list or a copy written as one ([...items]).
     */
    private notShared(node: ts.Expression, value: Value): void {
        if (value.type.k !== "list") return;
        const e = skipOuter(node);
        if (ts.isConditionalExpression(e)) {
            this.notShared(e.whenTrue, value);
            this.notShared(e.whenFalse, value);
            return;
        }
        if (ts.isArrayLiteralExpression(e) || ts.isCallExpression(e)) return;
        throw this.refuse("PTS0002", node, `TypeScript would share this list where the match keeps a copy: write ` +
            `[...${e.getText()}] for a copy of it, or use ${e.getText()} where it is`);
    }

    private number(text: string, node: ts.Node, want?: PType): Value {
        const value = Number(text.replace(/_/g, ""));
        if (!Number.isFinite(value)) throw this.refuse("PTS0002", node, "this number is too big for the match's f32");
        if (Number.isInteger(value) && Math.abs(value) <= 2147483647) {
            if (want?.k === "int") return { code: String(value), type: INT, whole: value };
            return { code: floatText(value), type: FLOAT, whole: value };
        }
        return { code: floatText(value), type: FLOAT };
    }

    private identifier(node: ts.Identifier, want?: PType): Value {
        const local = this.find(node.text);
        if (local) {
            return { code: local.purr, type: local.type, ...(local.row ? { row: local.row } : {}),
                     ...(local.rounded ? { rounded: true } : {}) };
        }
        const symbol = this.checker.getSymbolAtLocation(node);
        const own = ownName(this.checker, symbol);
        if (own === "noPlayer") return { code: "default", type: PLAYER };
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
        const declared = symbol?.declarations?.[0];
        if (declared && declared.getSourceFile() === this.method.node.getSourceFile()
            && (ts.isVariableDeclaration(declared) && (ts.getCombinedNodeFlags(declared) & ts.NodeFlags.Const) !== 0)
            && declared.initializer && this.isConstant(declared.initializer)) {
            // A constant of the file (const SPEED = 5): its value, written where it's read
            return this.expression(declared.initializer, want);
        }
        throw this.refuse("PTS0003", node, `${node.text} is the page's, outside the match: simulated code reaches its ` +
            "own variables and fields, the match's entities and @purrnet/simulation. Read it in a @view method; a " +
            "constant number of this file (const SPEED = 5) is fine");
    }

    private isConstant(node: ts.Expression): boolean {
        if (ts.isNumericLiteral(node) || node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword
            || textOf(node) !== null) {
            return true;
        }
        if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) return this.isConstant(node.operand);
        return false;
    }

    private property(node: ts.PropertyAccessExpression): Value {
        const name = node.name.text;
        const object = node.expression;
        // @purrnet/simulation's names: Time.deltaTime, Vec3.zero, and Math's constants
        const ownObject = ts.isIdentifier(object) ? ownName(this.checker, this.checker.getSymbolAtLocation(object)) : undefined;
        if (ownObject === "Time") {
            if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
            this.needs.time = true;
            if (name === "deltaTime") return { code: "purrTime.dt", type: FLOAT };
            if (name === "tick") return { code: "purrTime.tick", type: INT };
            throw this.refuse("PTS0002", node.name, `Time has deltaTime and tick`);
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
        if (object.kind === ts.SyntaxKind.ThisKeyword && !this.method.isStatic) {
            const cls = this.method.owner;
            if (this.isInput) {
                const field = cls.fields.find(f => f.name === name);
                if (!field) throw this.refuse("PTS0002", node.name, `${cls.name} has no field ${name}`);
                return { code: field.purr, type: field.type };
            }
            if (name === "position" || name === "rotation") {
                this.needs.transform = Math.max(this.needs.transform, 1) as Access;
                return { code: `purrTransform.local${name === "position" ? "Position" : "Rotation"}`,
                         type: name === "position" ? VEC3 : QUAT };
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
        switch (value.type.k) {
        case "text":
            if (name === "length") return { code: `${value.code}.length`, type: INT };
            break;
        case "list":
            if (name === "length") return { code: `${value.code}.count`, type: INT };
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
            } else if (name === "player") return { code: `${value.code}.player`, type: PLAYER };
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
        case "entity": {
            const cls = value.type.of;
            if (!cls) break;
            if (name === "position" || name === "rotation") {
                this.needs.world = Math.max(this.needs.world, 1) as Access;
                return { code: `purrWorld.Get<Transform>(${value.code}).local${name === "position" ? "Position" : "Rotation"}`,
                         type: name === "position" ? VEC3 : QUAT };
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
            return { code: `purrWorld.Get<${owner.name}>(${this.cast(value.code, cls, owner)}).${field.purr}`, type: field.type };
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
        if (name === "mine") {
            throw this.refuse("PTS0002", node, "mine is the page's (is this machine's player the owner): the match " +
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

    private call(node: ts.CallExpression): Value {
        const callee = node.expression;
        if (ts.isPropertyAccessExpression(callee)) {
            const name = callee.name.text;
            const object = callee.expression;
            if (ts.isIdentifier(object) && object.text === "Math" && !this.find("Math")) return this.math(name, node);
            const own = ts.isIdentifier(object) ? ownName(this.checker, this.checker.getSymbolAtLocation(object)) : undefined;
            if (own === "Quat") return this.quatStatic(name, node);
            const event = this.eventAt(object);
            if (event) {
                if (name !== "send") throw this.refuse("PTS0002", callee.name, `${event.name} is sent: ${event.name}.send({ ... })`);
                return this.sendEvent(node, null);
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
            if (object.kind === ts.SyntaxKind.SuperKeyword && !this.isInput) return this.superCall(name, node);
            if (object.kind === ts.SyntaxKind.ThisKeyword && !this.method.isStatic && !this.isInput) {
                if (name === "destroy") {
                    this.args(node, 0);
                    return { code: `${this.self()}.Destroy()`, type: VOID };
                }
                if (name === "send") return this.sendEvent(node, this.self());
                // The body the class it's compiled for runs: its own override, or the nearest above it
                const method = this.tree.method(name, this.runsFor);
                if (method) return this.helperCall(this.tree.variant(method, this.runsFor, "function"), node, "this");
            }
            const value = this.expression(object);
            if (isVector(value.type) || value.type.k === "quat") return this.vectorMethod(value, name, node);
            if (value.type.k === "text") return this.textMethod(value, name, node);
            if (value.type.k === "list") return this.listMethod(value, name, node);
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
            if (value.type.k === "entity") {
                if (name === "destroy") {
                    this.args(node, 0);
                    return { code: `${value.code}.Destroy()`, type: VOID };
                }
                if (name === "send") return this.sendEvent(node, value.code);
                const of = value.type.of;
                const cls = of ? this.narrowed(object, of) : null;
                if (cls && this.tree.method(name, cls)) return this.otherCall(cls, name, node, value, object);
                throw this.refuse("PTS0002", callee.name, cls
                    ? `${cls.name} has no method ${name} simulated code calls`
                    : `${object.getText()} is an entity of any class, which has destroy and send alone: give it a ` +
                      "class (Ball | null) to call that class's methods");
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
            "its class's methods, Math's, Vec2's, Vec3's and Quat's, spawn, findAll and destroy. What only this " +
            "machine shows goes in a @view method");
    }

    /** The event class `node` names, or undefined. */
    private eventAt(node: ts.Expression): SimClass | undefined {
        if (!ts.isIdentifier(node) || this.find(node.text)) return undefined;
        const cls = this.classes.classOf(this.checker.getSymbolAtLocation(node));
        return cls?.kind === "event" ? cls : undefined;
    }

    /** `Hit.send({ ... })` to the whole match (target null), `target.send(Hit, { ... })` to an entity. */
    private sendEvent(node: ts.CallExpression, target: string | null): Value {
        if (this.isInput) throw this.refuse("PTS0002", node, "an input's sample reads the devices alone");
        const args = this.args(node, target === null ? [0, 1] : [1, 2]);
        const named = target === null ? this.eventAt((node.expression as ts.PropertyAccessExpression).expression)
            : this.eventAt(args[0]!);
        if (!named) {
            throw this.refuse("PTS0002", args[0] ?? node, "send takes the event's class first: target.send(Hit, { damage: 2 })");
        }
        const given = target === null ? args[0] : args[1];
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

    private construct(node: ts.NewExpression): Value {
        const own = ts.isIdentifier(node.expression)
            ? ownName(this.checker, this.checker.getSymbolAtLocation(node.expression)) : undefined;
        const parts = own === "Vec2" ? 2 : own === "Vec3" ? 3 : own === "Quat" ? 4 : 0;
        if (!parts) {
            const cls = this.classes.classOf(this.checker.getSymbolAtLocation(node.expression));
            throw this.refuse("PTS0002", node, cls ? `the match makes ${cls.name}'s entities: ${cls.name}.spawn({ ... })`
                : `${node.expression.getText()} is made outside the match: simulated code makes Vec2, Vec3 and Quat`);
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
        let position: string | null = null;
        let rotation: string | null = null;
        let owner: string | null = null;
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
                if (name === "position") position = this.typed(value, VEC3);
                else if (name === "rotation") rotation = this.typed(value, QUAT);
                else if (name === "owner") owner = this.typed(value, PLAYER);
                else {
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
        const place = [position && `localPosition = ${position}`, rotation && `localRotation = ${rotation}`].filter(Boolean);
        parts.push(place.length ? `Transform { ${place.join(", ")} }` : "Transform");
        if (owner) parts.push(`Owner { player = ${owner} }`);
        return { code: `Spawn(${parts.join(", ")})`, type: { k: "entity", of: cls } };
    }

    /**
     * A call of a function: a method on this entity (the body the class the code is compiled for runs), through
     * `super`, or a static one. Handed what it reaches, as this code names it.
     */
    private helperCall(variant: Variant, node: ts.CallExpression, how: "this" | "super" | "static"): Value {
        const method = variant.method;
        if (how !== "super" || (method.kind !== "simulate" && method.kind !== "on")) this.unmarked(method, node);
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
    private superCall(name: string, node: ts.CallExpression): Value {
        const above = this.owner.base;
        const target = above ? this.tree.method(name, above, this.method.isStatic) : undefined;
        if (!target) {
            throw this.refuse("PTS0002", node, `super.${name}() calls a method of the simulated class ${this.owner.name} ` +
                `extends, and ${above ? `${above.name} has no ${name}` : `${this.owner.name} extends Simulated itself`}`);
        }
        if (target.isStatic) return this.helperCall(this.tree.variant(target, target.owner, "function"), node, "static");
        const form = target.kind === "simulate" || target.kind === "on" ? "base" : "function";
        return this.helperCall(this.tree.variant(target, this.runsFor, form), node, "super");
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
        if (needs.entity) passed.push(this.entityAs(owner));
        if (needs.time) {
            this.needs.time = true;
            passed.push("purrTime");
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
        this.unmarked(this.tree.method(name, cls)!, node);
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
        const writes = components.some(([, a]) => a === 2) || needs.transform === 2;
        if (writes && this.statementCall !== node) {
            throw this.refuse("PTS0002", node, `${method.name} changes ${text}, so it's called on a line of its own ` +
                `(${node.getText()};); a value it gives back while it changes another entity isn't kept yet`);
        }
        const handed = components.length + (needs.transform ? 1 : 0) + (needs.entity ? 1 : 0);
        if ((handed > 1 || writes) && !/^[\w.]+$/.test(entity.code)) {
            throw this.refuse("PTS0002", object, `keep ${text} in a const first (const target = ${text};), then ` +
                `call target.${method.name}(...): the call is handed that entity's parts, each named by it`);
        }
        const args = this.args(node, method.params.length).map((a, i) => this.typed(a, method.params[i]!.type));
        this.ctx.use(variant);
        this.needs.time ||= needs.time;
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
        if (needs.entity) passed.push(this.cast(entity.code, from, owner));
        if (needs.time) passed.push("purrTime");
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
        for (const [statics, access] of needs.statics) this.needs.static(statics, access);
        this.needs.world = Math.max(this.needs.world, needs.world) as Access;
        const passed = [this.cast(entity.code, from, dispatch.on)];
        if (needs.time) passed.push("purrTime");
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
        if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.CommaToken || op === ts.SyntaxKind.InKeyword
            || op === ts.SyntaxKind.AsteriskAsteriskToken) {
            throw this.refuse("PTS0002", node.operatorToken, `${text} isn't built in simulated code` +
                (op === ts.SyntaxKind.AsteriskAsteriskToken ? ": write Math.pow(a, b)" : ""));
        }
        const left = this.expression(node.left, want && isNumber(want) ? undefined : undefined);
        const right = this.expression(node.right, isNumber(left.type) ? undefined : left.type);
        if (left.type.k === "text" || right.type.k === "text") {
            if (op === ts.SyntaxKind.PlusToken) {
                // Text joined with what it shows: text, a number, a boolean
                return { code: `${this.asText(node.left)} + ${this.asText(node.right)}`, type: TEXT };
            }
            if (op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsEqualsToken
                || op === ts.SyntaxKind.EqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsToken) {
                if (left.type.k !== right.type.k) {
                    throw this.refuse("PTS0002", node, `${spoken(left.type)} and ${spoken(right.type)} aren't compared in ` +
                        "simulated code: String(n) makes a number text");
                }
                const equal = op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken;
                return { code: `${left.code} ${equal ? "==" : "!="} ${right.code}`, type: BOOL };
            }
            throw this.refuse("PTS0002", node.operatorToken, `${text} isn't one of text's in simulated code: text is ` +
                "joined with + and compared with === and !==");
        }
        if (left.type.k === "list" || right.type.k === "list") {
            throw this.refuse("PTS0002", node, `${text} on lists isn't built in simulated code` +
                (text.startsWith("=") || text.startsWith("!") ? ": TypeScript asks if they're the same list, which the " +
                    "match doesn't keep (each is a value); compare their lengths and elements" : ""));
        }
        const leftValue = left.whole !== undefined && right.type.k === "int" ? this.expression(node.left, INT) : left;
        const rightValue = right.whole !== undefined && leftValue.type.k === "int" ? this.expression(node.right, INT) : right;
        const equality = op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsEqualsToken
            || op === ts.SyntaxKind.EqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsToken;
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
            const same = leftValue.type.k === rightValue.type.k
                || (leftValue.type.k === "entity" && rightValue.code === "default")
                || (rightValue.type.k === "entity" && leftValue.code === "default");
            if (!same) {
                throw this.refuse("PTS0002", node, `${spoken(leftValue.type)} and ${spoken(rightValue.type)} aren't ` +
                    "compared in simulated code");
            }
            return { code: `${leftValue.code} ${purr} ${rightValue.code}`, type: BOOL };
        }
        const comparison = op === ts.SyntaxKind.LessThanToken || op === ts.SyntaxKind.LessThanEqualsToken
            || op === ts.SyntaxKind.GreaterThanToken || op === ts.SyntaxKind.GreaterThanEqualsToken;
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
            if (type.k !== "int") {
                throw this.refuse("PTS0002", node, `${text} is of whole numbers: the match's are i32s (hp: i32)`);
            }
            return { code: `${leftValue.code} ${text} ${rightValue.code}`, type: INT };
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
        return { code: `${this.operand(leftValue, type, node.left)} ${text} ${this.operand(rightValue, type, node.right)}`, type };
    }

    private prefix(node: ts.PrefixUnaryExpression, want?: PType): Value {
        if (node.operator === ts.SyntaxKind.ExclamationToken) return { code: `!${this.condition(node.operand)}`, type: BOOL };
        if (node.operator === ts.SyntaxKind.MinusToken) {
            if (ts.isNumericLiteral(node.operand)) return this.number(`-${node.operand.text}`, node, want);
            const value = this.expression(node.operand, want);
            if (isNumber(value.type)) return { code: `-${value.code}`, type: value.type };
            if (isVector(value.type)) return { code: `-${value.code}`, type: value.type };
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

    /** The type two numbers are worked in: i32 when both are, f32 when either isn't. */
    private arith(a: Value, b: Value): PType {
        return a.type.k === "int" && b.type.k === "int" ? INT : FLOAT;
    }

    private common(a: Value, b: Value, node: ts.Node): PType {
        if (isNumber(a.type) && isNumber(b.type)) return this.arith(a, b);
        if (a.type.k === "entity" && b.code === "default") return a.type;
        if (b.type.k === "entity" && a.code === "default") return b.type;
        if (a.type.k !== b.type.k) {
            throw this.refuse("PTS0002", node, `the two sides are ${spoken(a.type)} and ${spoken(b.type)}: give both one type`);
        }
        return a.type;
    }

    /** A value where a number of `type` is: an i32 in an f32's place as it is (Purr widens it). */
    private operand(value: Value, type: PType, _node: ts.Node): string {
        if (type.k === "float" && value.whole !== undefined && value.type.k === "int") return floatText(value.whole);
        return value.code;
    }

    /** A value given to a place of `type` (a variable, a field, a parameter): said where it can't be. */
    private coerce(value: Value, type: PType, node: ts.Node): string {
        if (type.k === "int") {
            if (value.type.k === "int") return value.code;
            if (value.whole !== undefined) return String(value.whole);
            if (value.rounded) return `int(${value.code})`;
            if (value.type.k === "float") {
                throw this.refuse("PTS0005", node, `this is an i32, and ${node.getText()} may be a fraction: say how ` +
                    `it's made whole, Math.trunc(${node.getText()}) (or floor, round, ceil)`);
            }
        }
        if (type.k === "float" && isNumber(value.type)) return value.whole !== undefined ? floatText(value.whole) : value.code;
        if (type.k === "entity" && value.type.k === "entity") {
            if (value.code === "default" || !type.of || value.type.of === type.of) return value.code;
            // A Harvester where a Unit is: said, as Purr asks, and nothing is checked
            if (value.type.of && this.tree.isUnder(value.type.of, type.of)) return `Entity<${type.of.name}>(${value.code})`;
            throw this.refuse("PTS0001", node, `this is ${spoken(value.type)}, where ${spoken(type)} is`);
        }
        if (type.k === "list" && value.type.k === "list" && !sameType(type, value.type)) {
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

    private declare(name: string, type: PType, at: ts.Node, rounded = false, given = false): string {
        if (/^purr[A-Z0-9_]/.test(name)) {
            throw this.refuse("PTS0006", at, `${name}: names that start with purr and a capital are the lowering's own; ` +
                "rename it");
        }
        if (this.find(name)) {
            throw this.refuse("PTS0002", at, `${name} is declared again inside the scope of another ${name}, which ` +
                "simulated code doesn't: rename one");
        }
        const purr = purrLocal(name, this.classes.all);
        this.scopes[this.scopes.length - 1]!.set(name, { purr, type, ...(rounded ? { rounded } : {}), ...(given ? { given } : {}) });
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
    if (/e/i.test(text)) {
        // Purr's literals have no exponent: the digits written out, enough of them to be the same value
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
};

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
