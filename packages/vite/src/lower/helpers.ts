// The methods with no mark, which run where another calls them: the match, the page, or both. A helper that only counts is
// for either. One that changes the match, itself or through those it calls, is the match's, and one that uses the page is
// the page's. An error is where the two meet: at the page's line in a helper that does both, or at a call that crosses.
// Nothing is said of one that does neither or only one of them, called or not.

import ts from "@typescript/typescript6";
import { ownName, type Classes } from "./classes.js";
import { problemAt, type Problem, type SimMethod } from "./model.js";
import type { Tree } from "./tree.js";

/** Something a body does, where it's written, and how a sentence says it: "changes gold", "uses document". */
export interface Use {
    readonly node: ts.Node;
    readonly said: string;
    /** A function or a value that could be the match's too, once written as the match's: no View is its fix. */
    readonly plain?: boolean;
}

/** What a helper is to those who call it. A `mixed` one is an error in itself, so its callers say nothing. */
export type Side = "either" | "match" | "page" | "mixed";

interface Named {
    readonly node: ts.Node;
    readonly to: SimMethod;
    /** Named and not called (`button.onclick = this.heal`), which only the page can do. */
    readonly value: boolean;
}

interface Body {
    readonly changes: Use | null;
    readonly page: Use | null;
    readonly named: readonly Named[];
    /** Named in a View's lambda: the page's. */
    readonly shown: readonly Named[];
}

/** What puts a change off to the end of the tick, or is the match's alone, on `this` or another entity. */
const ENTITY_CALLS = new Set(["send", "destroy", "spawn", "snap", "setParent", "giveOwnership", "removeOwnership", "findAll"]);
const CHANGES = new Set(["push", "pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "set", "add", "delete", "clear", "remove", "build"]);
/** What JavaScript has that the match computes with. */
const COUNTS = new Set(["Math", "String", "Map", "Set", "undefined", "NaN", "Infinity", "Array", "Promise", "Readonly", "ReadonlyArray", "Record", "Partial"]);
/** JavaScript's own that only works something out. */
const PLAIN = new Set(["Number", "Boolean", "Object", "JSON", "BigInt", "Symbol", "parseInt", "parseFloat", "isNaN", "isFinite", "RegExp", "Error"]);
export const MATCH_CLOCKS = new Set(["tick", "time", "deltaTime", "fixedTime", "fixedDeltaTime",
    "unscaledTime", "unscaledDeltaTime", "timeScale", "dt", "t"]);

export class Helpers {
    private readonly byNode = new Map<ts.Node, SimMethod>();
    private readonly byName = new Set<string>();
    private readonly bodies = new Map<SimMethod, Body>();
    private readonly families = new Map<SimMethod, readonly SimMethod[]>();
    private readonly match = new Map<SimMethod, Use>();
    private readonly page = new Map<SimMethod, Use>();
    /** The helpers simulated code runs, through others too, and those the page does. */
    private readonly simulated = new Set<SimMethod>();
    private readonly shown = new Set<SimMethod>();
    /** Those a worker runs. */
    private readonly worked = new Set<SimMethod>();
    private readonly helpers: SimMethod[] = [];

    constructor(private readonly checker: ts.TypeChecker, private readonly classes: Classes, private readonly tree: Tree,
                private readonly sources: readonly ts.SourceFile[]) {
        for (const cls of classes.all) {
            for (const m of cls.methods) {
                this.byNode.set(m.node, m);
                this.byName.add(m.name);
                if (m.kind === "helper" && cls.kind === "simulated") this.helpers.push(m);
            }
        }
        this.classify();
        this.follow();
    }

    side(m: SimMethod): Side {
        const match = this.match.has(m), page = this.page.has(m);
        return match && page ? "mixed" : match ? "match" : page ? "page" : "either";
    }

    /** Whether the match's Purr has it: what simulated code runs, and what mixes the two, whose lowering says where. */
    lowered(m: SimMethod): boolean {
        const side = this.side(m);
        return side === "mixed" ? !this.crosses(m) : side !== "page" && this.simulated.has(m);
    }

    /** Whether the page's bundle keeps it: one that changes nothing of the match, but for a worker's part, which is the game's program's. */
    kept(m: SimMethod): boolean {
        const side = this.side(m);
        return (side === "either" || side === "page") && (!this.worked.has(m) || this.shown.has(m));
    }

    /** What the match has and the page can't do that `m` does: "changes gold (Purse.ts:12)". */
    changes(m: SimMethod): string {
        return this.said(this.match.get(m)!);
    }

    /** What of the page `m` uses: "uses document (Hud.ts:12)". */
    uses(m: SimMethod): string {
        return this.said(this.page.get(m)!);
    }

    /** The change a mixed helper makes, for the page's line in it. */
    alsoChanges(m: SimMethod): string | null {
        return this.side(m) === "mixed" ? this.changes(m) : null;
    }

    /** The first of the page's that `node`, in `m`, uses, itself or through a helper it calls. */
    pageUse(m: SimMethod, node: ts.Node): Use | null {
        const { page, named } = this.read(node, m.node);
        if (page) return page;
        for (const n of named) {
            const of = n.to.kind === "helper" ? this.pageOf(n.to) : undefined;
            if (of) return { ...this.page.get(of)!, node: n.node, said: `calls ${of.name}, which ${this.uses(of)}` };
        }
        return null;
    }

    /** Why simulated code can't call `m`, one of the page's, and what to write at `call`. */
    refusal(m: SimMethod, call: ts.CallExpression | null, asked: boolean): string {
        const use = this.page.get(m)!;
        const why = `Simulated code can't call ${m.name}: it ${this.uses(m)}`;
        if (use.plain) return `${why}. Write what it needs as a method or a static method of a Simulated class.`;
        if (!call) return `${why}, which belongs to the page. Call it in View(() => ...) from a method the match runs.`;
        if (asked) return `${why}, which belongs to the page. Read it on the page and send it in the player's Input or a @command.`;
        const text = call.getText();
        const written = text.length <= 60 && !text.includes("\n") ? text : `${call.expression.getText()}(...)`;
        return `${why}, which belongs to the page. Write View(() => ${written})` + (m.returns.k === "void" && !m.isAsync && !m.signature
            ? `, or mark ${m.name} @viewCall.` : ".");
    }

    /** The page's code that calls one of the match's helpers, or names it as a value: said there. */
    problems(): Problem[] {
        const problems: Problem[] = [];
        const say = (named: readonly Named[], how: string) => {
            for (const n of named) {
                if (n.to.kind !== "helper" || !this.family(n.to).some(m => this.side(m) === "match")) continue;
                const m = this.family(n.to).find(m => this.side(m) === "match")!;
                problems.push(problemAt("PTS0007", n.node, `${how} can't ${n.value ? "use" : "call"} ${n.to.name}: it ${this.changes(m)}, which only the match can. ` +
                    "Call it in a @simulate, @on or @command method."));
            }
        };
        for (const [node] of this.classes.localCommands) say(this.read(node).named, `${(node as ts.MethodDeclaration).name.getText()}, which runs on the page,`);
        for (const cls of this.classes.all) {
            for (const m of cls.methods) {
                if (isPage(m)) say(this.body(m).named, `${m.name}, which runs on the page,`);
                else if (m.kind === "helper" && this.crosses(m)) say(this.body(m).named, `${m.name}, which ${this.uses(m)},`);
            }
        }
        for (const file of this.sources) say(this.outside(file), "The page");
        // A behavior tree's leaves and a state's methods are the match's to run
        for (const { method, node } of this.formCalls()) {
            const m = this.family(method).find(m => this.side(m) === "page");
            if (m) problems.push(problemAt("PTS0007", node, this.refusal(m, null, false)));
        }
        return problems;
    }

    /** The helper of the page's that a call of `m` may run. */
    pageOf(m: SimMethod): SimMethod | undefined {
        return this.family(m).find(x => this.side(x) === "page");
    }

    /** ...and the match's. */
    matchOf(m: SimMethod): SimMethod | undefined {
        return this.family(m).find(x => this.side(x) === "match");
    }

    /** The method a name after a dot is, of a simulated class. */
    named(node: ts.Node): SimMethod | undefined {
        for (const d of this.checker.getSymbolAtLocation(node)?.declarations ?? []) {
            const m = this.byNode.get(d);
            if (m) return m;
        }
        return undefined;
    }

    /** One of the page's that calls or names the match's: its error is there, and not at its use of the page. */
    private crosses(m: SimMethod): boolean {
        if (this.side(m) !== "mixed") return false;
        const body = this.body(m);
        if (body.changes || !body.page) return false;
        const through = body.named.filter(n => this.family(n.to).some(x => this.match.has(x)));
        return through.every(n => n.value) || this.shown.has(m) && !this.simulated.has(m);
    }

    private classify(): void {
        for (const m of this.helpers) {
            const { changes, page } = this.body(m);
            if (changes) this.match.set(m, changes);
            if (page) this.page.set(m, page);
        }
        // What a helper does through those it calls: the match's first, as a mixed one is no page's
        for (const [of, wants] of [[this.match, () => true], [this.page, (m: SimMethod) => !this.match.has(m)]] as const) {
            for (let grew = true; grew;) {
                grew = false;
                for (const m of this.helpers) {
                    if (of.has(m)) continue;
                    for (const n of this.body(m).named) {
                        const through = this.family(n.to).find(x => of.has(x) && wants(x));
                        if (!through) continue;
                        of.set(m, { ...of.get(through)!, said: `calls ${through.name}, which ${of.get(through)!.said.replace(/^calls .*?, which /, "")}` });
                        grew = true;
                        break;
                    }
                }
            }
        }
    }

    private follow(): void {
        const go = (into: Set<SimMethod>, named: readonly Named[]) => {
            for (const n of named) for (const m of this.family(n.to)) {
                if (m.kind !== "helper" || into.has(m)) continue;
                if (into !== this.shown && this.side(m) === "page") continue;
                into.add(m);
                go(into, this.body(m).named);
                go(this.shown, this.body(m).shown);
            }
        };
        for (const cls of this.classes.all) {
            for (const m of cls.methods) {
                if (m.kind === "helper" ? this.side(m) === "page" : isPage(m)) go(this.shown, this.body(m).named);
                else if (m.kind !== "helper") {
                    go(this.simulated, this.body(m).named);
                    if (m.kind === "worker") go(this.worked, this.body(m).named);
                    go(this.shown, this.body(m).shown);
                }
            }
        }
        go(this.simulated, [...this.formCalls()].map(f => ({ node: f.node, to: f.method, value: false })));
        for (const file of this.sources) go(this.shown, this.outside(file));
        for (const [node] of this.classes.localCommands) go(this.shown, this.read(node).named);
    }

    private *formCalls(): Iterable<{ method: SimMethod; node: ts.Node }> {
        for (const cls of this.classes.all) {
            for (const bt of cls.behaviorTrees) {
                const under = [bt.root];
                for (let n = under.pop(); n; n = under.pop()) {
                    if (n.leaf) yield { method: n.leaf, node: n.node };
                    under.push(...[...n.children].reverse());
                }
            }
        }
    }

    /** The methods a call of `m` may run: its own, and each that overrides it. */
    private family(m: SimMethod): readonly SimMethod[] {
        let found = this.families.get(m);
        if (!found) {
            found = m.isStatic || m.kind !== "helper" ? [m]
                : [m, ...this.tree.subtree(m.owner).flatMap(c => c === m.owner ? [] : c.methods.filter(x => x.name === m.name && !x.isStatic))];
            this.families.set(m, found);
        }
        return found;
    }

    private body(m: SimMethod): Body {
        let found = this.bodies.get(m);
        if (!found) this.bodies.set(m, found = this.read(m.node));
        return found;
    }

    /** A file's code that is no simulated class's: what it names of their methods. */
    private readonly outsides = new Map<ts.SourceFile, readonly Named[]>();
    private outside(file: ts.SourceFile): readonly Named[] {
        let found = this.outsides.get(file);
        if (found) return found;
        const named: Named[] = [];
        const visit = (n: ts.Node): void => {
            if (ts.isTypeNode(n) || ts.isClassDeclaration(n) && this.classes.byNode.has(n)) return;
            this.names(n, named);
            ts.forEachChild(n, visit);
        };
        if ([...this.byName].some(name => file.text.includes(name))) visit(file);
        this.outsides.set(file, found = named);
        return found;
    }

    private names(n: ts.Node, into: Named[]): void {
        const at = ts.isPropertyAccessExpression(n) ? n.name
            : ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) ? n.argumentExpression : undefined;
        if (!at || !this.byName.has(at.text)) return;
        const to = this.named(at);
        // (Unit.prototype.tick, as @after names it, is an order and no call)
        if (to) into.push({ node: at, to, value: !(ts.isCallExpression(n.parent) && n.parent.expression === n) });
    }

    /** What `root` does: a method's body, or a part of `method`'s. */
    private read(root: ts.Node, method?: ts.Node): Body {
        let changes: Use | null = null, page: Use | null = null;
        const named: Named[] = [], shown: Named[] = [];
        const own = method ?? root;
        const inside = (d: ts.Node | undefined) => !!d && d.getSourceFile() === own.getSourceFile() && d.pos >= own.pos && d.end <= own.end;
        const visit = (n: ts.Node, view: boolean): void => {
            if (ts.isDecorator(n)) return;
            if (ts.isTypeNode(n)) {
                if (!view) page ??= this.pageType(n);
                return;
            }
            if (view) {
                this.names(n, shown);
                ts.forEachChild(n, c => visit(c, true));
                return;
            }
            if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && ownName(this.checker, this.checker.getSymbolAtLocation(n.expression)) === "View") {
                changes ??= { node: n, said: "calls View" };
                n.arguments.forEach(a => visit(a, true));
                return;
            }
            this.names(n, named);
            changes ??= this.changeOf(n, inside);
            page ??= this.pageOfNode(n, inside);
            ts.forEachChild(n, c => visit(c, false));
        };
        if (method) visit(root, false);
        else ts.forEachChild(root, c => visit(c, false));
        return { changes, page, named, shown };
    }

    /** What `n` itself changes of the match, or does that only the match can. */
    private changeOf(n: ts.Node, inside: (d: ts.Node | undefined) => boolean): Use | null {
        const written = ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment
            && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment ? n.left
            : (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n))
                && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken) ? n.operand : undefined;
        if (written) {
            const field = this.matchField(written);
            return field ? { node: n, said: `changes ${field}` } : null;
        }
        if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression)) {
            const own = ownName(this.checker, this.checker.getSymbolAtLocation(n.expression));
            if (own === "Match" && MATCH_CLOCKS.has(n.name.text)) return { node: n, said: `reads Match.${n.name.text}` };
            const root = n.expression.text;
            if (this.classes.shared.namespaces.has(root) && this.classes.shared.name(this.checker, this.checker.getSymbolAtLocation(n.expression)) === root) {
                return { node: n, said: `uses ${root}` };
            }
        }
        if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression)) return null;
        const name = n.expression.name.text, on = n.expression.expression;
        if (CHANGES.has(name)) {
            const field = this.matchField(on);
            if (field) return { node: n, said: `changes ${field}` };
        }
        // What the framework's own objects do is the match's, but for what a value works out: Vec3's, a mesh's count
        const method = this.checker.getSymbolAtLocation(n.expression.name)?.declarations?.[0];
        if (method && inside(method)) return null;
        const root = ts.isIdentifier(on) ? ownName(this.checker, this.checker.getSymbolAtLocation(on)) : undefined;
        const file = method?.getSourceFile().fileName ?? "";
        const calls = { node: n, said: `calls ${n.expression.getText().replace(/\s+/g, "").replace(/^this\./, "")}` };
        if (ENTITY_CALLS.has(name) && FRAMEWORK.test(file)) return calls;
        if (root && MATCH_ONLY.test(root)) return calls;
        return MATCH_ONLY_FILES.test(file) && !/^(triangleCount|has)$/.test(name) ? calls : null;
    }

    /** The match's field a place is in (`this.gold`, `other.at.x`, `Unit.count`, `body.velocity`), or null for the page's or a local's. */
    private matchField(place: ts.Expression): string | null {
        for (let at: ts.Expression = place; ;) {
            if (ts.isParenthesizedExpression(at) || ts.isNonNullExpression(at) || ts.isAsExpression(at) || ts.isElementAccessExpression(at)) {
                at = at.expression;
                continue;
            }
            if (!ts.isPropertyAccessExpression(at)) return null;
            const declared = this.checker.getSymbolAtLocation(at.name)?.declarations?.[0];
            if (declared && ts.isPropertyDeclaration(declared)) {
                const cls = ts.isClassDeclaration(declared.parent) ? this.classes.byNode.get(declared.parent) : undefined;
                if (cls) return cls.kind === "simulated" && !cls.locals.includes(at.name.text) ? at.name.text : null;
            }
            // The framework's own: a pose, a body's velocity, Match.timeScale. A vector's or a mesh's is where the vector is
            const file = declared?.getSourceFile().fileName ?? "";
            if (FRAMEWORK.test(file) && !VALUES.test(file)) return at.name.text;
            at = at.expression;
        }
    }

    /** What `n` itself uses of the page. */
    private pageOfNode(n: ts.Node, inside: (d: ts.Node | undefined) => boolean): Use | null {
        if (ts.isPropertyAccessExpression(n)) {
            const symbol = this.checker.getSymbolAtLocation(n.name);
            const declared = symbol?.declarations?.[0];
            if (declared && ts.isPropertyDeclaration(declared) && ts.isClassDeclaration(declared.parent)
                && this.classes.byNode.get(declared.parent)?.locals.includes(n.name.text)) {
                return { node: n, said: `uses ${n.name.text}, a @local field` };
            }
            if (n.name.text === "isOwner" && FRAMEWORK.test(declared?.getSourceFile().fileName ?? "")) return { node: n, said: "reads isOwner" };
            const called = this.named(n.name);
            if (called && (isPage(called) && called.kind !== "viewCall" || called.kind === "command" || called.kind === "worker")) {
                return { node: n, said: `calls the @${called.kind} method ${called.name}` };
            }
            return null;
        }
        if (!ts.isIdentifier(n) || !isValue(n)) return null;
        let symbol = ts.isShorthandPropertyAssignment(n.parent) ? this.checker.getShorthandAssignmentValueSymbol(n.parent) : this.checker.getSymbolAtLocation(n);
        if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
        const declared = symbol?.valueDeclaration ?? symbol?.declarations?.[0];
        if (!symbol || !declared || inside(declared)) return null;
        const own = ownName(this.checker, symbol);
        if (own) return own === "Session" || own === "Workers" ? { node: n, said: `uses ${own}` } : null;
        if (symbol.flags & (ts.SymbolFlags.Enum | ts.SymbolFlags.EnumMember) || this.classes.classOf(symbol) || this.classes.entityOf(symbol)
            || this.classes.shared.name(this.checker, symbol)) return null;
        const file = declared.getSourceFile();
        if (FRAMEWORK.test(file.fileName)) return null;
        if (file.isDeclarationFile || /[\\/]node_modules[\\/]/.test(file.fileName)) {
            return COUNTS.has(n.text) ? null : { node: n, said: `uses ${n.text}`, ...(PLAIN.has(n.text) ? { plain: true } : {}) };
        }
        if (ts.isVariableDeclaration(declared)) {
            if (ts.getCombinedNodeFlags(declared) & ts.NodeFlags.Const) {
                if (this.classes.byAnimatorControllerNode.has(declared)) return null;
                if (declared.initializer) {
                    if (this.constant(declared.initializer)) return null;
                    const made = bare(declared.initializer);
                    if (ts.isArrowFunction(made) || ts.isFunctionExpression(made)) return this.functionUse(n, made);
                    if (this.checker.getTypeAtLocation(n).flags & ts.TypeFlags.NumberLike) return { node: n, said: `uses ${n.text}`, plain: true };
                }
            }
            return { node: n, said: `uses ${n.text}` };
        }
        if (ts.isFunctionDeclaration(declared)) return this.functionUse(n, declared);
        if (ts.isClassDeclaration(declared)) return { node: n, said: `uses ${n.text}` };
        return null;
    }

    /** A function of the project's: one that only works something out could be a method of the match's. */
    private functionUse(n: ts.Identifier, of: ts.FunctionLikeDeclaration): Use {
        let page = false;
        const visit = (x: ts.Node): void => {
            if (page || ts.isTypeNode(x)) return;
            if (ts.isIdentifier(x) && isValue(x)) {
                let symbol = this.checker.getSymbolAtLocation(x);
                if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
                const declared = symbol?.valueDeclaration ?? symbol?.declarations?.[0];
                const from = declared?.getSourceFile();
                if (declared && from && !(from === of.getSourceFile() && declared.pos >= of.pos && declared.end <= of.end) && !FRAMEWORK.test(from.fileName)
                    && !COUNTS.has(x.text) && !PLAIN.has(x.text)
                    && !(ts.isVariableDeclaration(declared) && declared.initializer && this.constant(declared.initializer))) page = true;
            }
            ts.forEachChild(x, visit);
        };
        if (of.body) visit(of.body);
        const returns = this.checker.getSignatureFromDeclaration(of)?.getReturnType();
        // (one that gives nothing is called for what it does)
        page ||= !of.body || !!returns && (returns.flags & ts.TypeFlags.Void) !== 0;
        return { node: n, said: `calls ${n.text}`, ...(page ? {} : { plain: true }) };
    }

    /** A type of the browser's or a library's in a signature or a local's: `el: HTMLElement`. */
    private pageType(node: ts.TypeNode): Use | null {
        let found: Use | null = null;
        const visit = (n: ts.Node): void => {
            if (found) return;
            if (ts.isTypeReferenceNode(n)) {
                const name = ts.isQualifiedName(n.typeName) ? n.typeName.right : n.typeName;
                let symbol = this.checker.getSymbolAtLocation(name);
                if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
                const file = symbol?.declarations?.[0]?.getSourceFile();
                if (file && (file.isDeclarationFile || /[\\/]node_modules[\\/]/.test(file.fileName)) && !FRAMEWORK.test(file.fileName)
                    && !this.classes.shared.name(this.checker, symbol) && !COUNTS.has(name.text) && !PLAIN.has(name.text) && !/Array$/.test(name.text)) {
                    found = { node: n, said: `takes ${name.text}` };
                    if (!ts.isParameter(node.parent)) found = { node: n, said: `uses ${name.text}` };
                }
            }
            ts.forEachChild(n, visit);
        };
        visit(node);
        return found;
    }

    private constant(node: ts.Expression): boolean {
        return isConstant(this.classes, node);
    }

    /** "changes gold (Purse.ts:12)": where, for a use said at another's line. */
    private said(use: Use): string {
        const file = use.node.getSourceFile();
        return `${use.said} (${file.fileName.replace(/^.*[\\/]/, "")}:${lineOf(use.node)})`;
    }
}

const FRAMEWORK = /[\\/]cheetah[\\/](?:dist|src)[\\/][\w-]+\.(?:d\.ts|ts)$/;
const VALUES = /[\\/](?:math|types)\.(?:d\.ts|ts)$/;
/** The framework's objects whose every function is the match's, and the files of those a method is on. */
const MATCH_ONLY = /^(?:Match|Physics3D|Physics2D|Chunks|Navigation|Visibility|PlayerCamera|PurrMeshCollider)$/;
const MATCH_ONLY_FILES = /[\\/](?:physics3d|physics2d|geometry|chunks|navigation|visibility|animator|behavior-trees|state-machines)\.(?:d\.ts|ts)$/;

/** A literal, or what's worked out of literals alone: simulated code has it where it's read. */
export function isConstant(classes: Classes, node: ts.Expression): boolean {
    node = bare(node);
    if (ts.isAsExpression(node)) return isConstant(classes, node.expression);
    if (classes.enumMember(node)) return true;
    if (ts.isNumericLiteral(node) || node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword
        || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        return true;
    }
    if (ts.isPrefixUnaryExpression(node) && (node.operator === ts.SyntaxKind.MinusToken || node.operator === ts.SyntaxKind.TildeToken)) {
        return isConstant(classes, node.operand);
    }
    if (ts.isBinaryExpression(node)) {
        const op = node.operatorToken.kind;
        if (op === ts.SyntaxKind.LessThanLessThanToken || op === ts.SyntaxKind.GreaterThanGreaterThanToken
            || op === ts.SyntaxKind.BarToken || op === ts.SyntaxKind.AmpersandToken
            || op === ts.SyntaxKind.CaretToken || op === ts.SyntaxKind.PlusToken
            || op === ts.SyntaxKind.MinusToken || op === ts.SyntaxKind.AsteriskToken) {
            return isConstant(classes, node.left) && isConstant(classes, node.right);
        }
    }
    return false;
}

function bare(node: ts.Expression): ts.Expression {
    while (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) node = node.expression;
    return node;
}

function lineOf(node: ts.Node): number {
    const file = node.getSourceFile();
    return file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
}

/** The method runs on the page. */
function isPage(m: SimMethod): boolean {
    return m.kind === "view" || m.kind === "local" || m.kind === "viewCall";
}

/** An identifier read or written as a value, and not a declaration's or a property's own name. */
function isValue(n: ts.Identifier): boolean {
    const p = n.parent;
    if (ts.isPropertyAccessExpression(p)) return p.expression === n;
    if (ts.isPropertyAssignment(p) || ts.isBindingElement(p) || ts.isParameter(p) || ts.isVariableDeclaration(p)) return p.initializer === n;
    return !(ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p)
        || ts.isClassDeclaration(p) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p) || ts.isQualifiedName(p));
}
