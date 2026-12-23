// A method with no mark runs where another calls it. One that changes the match and that nothing calls never runs, which
// is most often a forgotten @simulate: the build says so, as a warning (PTS0015, notes/three/typescript.md).

import ts from "@typescript/typescript6";
import { problemAt, type Problem, type SimClass, type SimMethod } from "./model.js";
import type { Tree } from "./tree.js";

/** Calls that change the match, on an entity, a class or a list, map or set of the match. */
const CHANGES = new Set(["spawn", "destroy", "send", "snap", "setParent", "giveOwnership", "removeOwnership", "move", "simpleMove",
    "push", "pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "set", "add", "delete", "clear"]);

/** A method and those that override it, which one call may run. */
interface Family {
    readonly top: SimMethod;
    readonly methods: SimMethod[];
}

/** A warning for each unmarked method that changes the match and that nothing in `sources` calls. */
export function unmarkedMethods(checker: ts.TypeChecker, all: readonly SimClass[], tree: Tree, sources: readonly ts.SourceFile[]): Problem[] {
    const families = new Map<SimMethod, Family>();
    const byNode = new Map<ts.Node, Family>();
    const byName = new Map<string, Family[]>();
    for (const cls of all) {
        if (cls.kind !== "simulated") continue;
        for (const m of cls.methods) {
            if (m.kind !== "helper") continue;
            let top = m;
            for (let at = cls.base; at && !m.isStatic; at = at.base) top = at.methods.find(x => x.name === m.name && !x.isStatic) ?? top;
            let family = families.get(top);
            if (!family) {
                families.set(top, family = { top, methods: [] });
                const named = byName.get(m.name) ?? [];
                named.push(family);
                byName.set(m.name, named);
            }
            family.methods.push(m);
            byNode.set(m.node, family);
        }
    }
    const silent = new Set([...families.values()].filter(f => couldBeMarked(f.top) && !promised(checker, f)
        && f.methods.some(m => changes(m, tree, new Set()))));
    if (!silent.size) return [];
    const called = (family: Family | undefined, at: ts.Node) => {
        // What only calls itself still never runs
        if (family && !family.methods.some(m => m.node.getSourceFile() === at.getSourceFile() && m.node.pos <= at.pos && at.end <= m.node.end))
            silent.delete(family);
    };
    const visit = (node: ts.Node): void => {
        if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) {
            const named = byName.get(node.text);
            if (named) {
                const parent = node.parent;
                const symbol = checker.getSymbolAtLocation(node);
                if (ts.isPropertyAccessExpression(parent) && parent.name === node && symbol) {
                    for (const d of symbol.declarations ?? []) called(byNode.get(d), node);
                } else if (ts.isPropertyAccessExpression(parent) && parent.name === node || ts.isElementAccessExpression(parent)
                    || ts.isBindingElement(parent)) {
                    // By its name alone: any of that name may be the one
                    for (const family of named) called(family, node);
                }
            }
        }
        ts.forEachChild(node, visit);
    };
    for (const file of sources) visit(file);
    return [...silent].map(({ top }) => problemAt("PTS0015", top.node.name, `Nothing calls ${top.name}, so it never runs. ` +
        (top.isAsync ? "Call it from a @simulate, @on or @command method." : "Mark it @simulate to run it every tick.")));
}

/** Only an entity's own parts are given to a marked method: one that asks for a value waits for a caller. */
function couldBeMarked(m: SimMethod): boolean {
    return !m.isAbstract && m.returns.k === "void" && m.params.every(p => p.component || p.type.k === "physicsComp" || p.type.k === "animator");
}

/** An interface its class implements asks for it: the call may be on the interface. */
function promised(checker: ts.TypeChecker, family: Family): boolean {
    return family.methods.some(m => m.owner.node.heritageClauses?.some(h => h.token === ts.SyntaxKind.ImplementsKeyword
        && h.types.some(t => checker.getTypeAtLocation(t).getProperty(m.name))));
}

/** The method, or one it calls on `this`, changes the match. */
function changes(m: SimMethod, tree: Tree, seen: Set<SimMethod>): boolean {
    if (seen.has(m)) return false;
    seen.add(m);
    const field = (n: ts.Expression) => ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n);
    const visit = (n: ts.Node): boolean => {
        if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment
            && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && field(n.left)) return true;
        if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && field(n.operand)
            && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) return true;
        if (ts.isCallExpression(n)) {
            // What a View shows is the page's
            if (ts.isIdentifier(n.expression) && n.expression.text === "View") return false;
            if (ts.isPropertyAccessExpression(n.expression)) {
                const name = n.expression.name.text;
                if (n.expression.expression.kind === ts.SyntaxKind.ThisKeyword) {
                    const other = tree.method(name, m.owner, m.isStatic);
                    if (other && changes(other, tree, seen)) return true;
                }
                if (CHANGES.has(name)) return true;
            }
        }
        return !!ts.forEachChild(n, c => visit(c) || undefined);
    };
    return !!m.node.body && visit(m.node.body);
}
