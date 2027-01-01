/**
 * Functions outside the classes that simulated code calls: `clamp(3)`, `Utils.clamp(3)` of a module, `Tools.half(3)` of a
 * constant object, and a static method of a class that the match keeps none of. Each is a function of the match's own, and
 * stays the page's too. One that uses the page can't be, and one that no simulated code calls isn't looked at.
 */
import ts from "@typescript/typescript6";
import { extended } from "./accessors.js";
import { ownName } from "./classes.js";
import { functionOf } from "./lifted.js";
export class ModuleFunctions {
    checker;
    sources;
    known = new Map();
    used;
    /** `sources`: every file of the project's own. */
    constructor(checker, sources) {
        this.checker = checker;
        this.sources = sources;
    }
    /** The function outside the classes that `e` names: `clamp`, `Utils.clamp`. Null for anything else, a method of an object's too. */
    of(e) {
        const name = ts.isPropertyAccessExpression(e) ? e.name : e;
        if (!ts.isIdentifier(name))
            return null;
        let symbol = name.parent && ts.isShorthandPropertyAssignment(name.parent) ? this.checker.getShorthandAssignmentValueSymbol(name.parent) : this.checker.getSymbolAtLocation(name);
        if (symbol && symbol.flags & ts.SymbolFlags.Alias)
            symbol = this.checker.getAliasedSymbol(symbol);
        if (!symbol)
            return null;
        let found = this.known.get(symbol);
        if (found === undefined)
            this.known.set(symbol, found = this.find(symbol));
        return found;
    }
    /** ...that the call `e` runs. */
    called(e) {
        const call = e.parent;
        return call && ts.isCallExpression(call) && call.expression === e && !call.questionDotToken && !ts.isPropertyAccessChain(e) ? this.of(e) : null;
    }
    find(symbol) {
        for (const made of symbol.declarations ?? []) {
            if (made.getSourceFile().isDeclarationFile || !this.sources.includes(made.getSourceFile()))
                continue;
            const f = this.functionAt(made);
            if (f && (ts.isFunctionDeclaration(made) || ts.isMethodDeclaration(made) || ts.isVariableDeclaration(made) || !this.isSet(symbol)))
                return f;
        }
        return null;
    }
    functionAt(made) {
        const f = ts.isFunctionDeclaration(made) || ts.isVariableDeclaration(made) ? functionOf(made)
            : ts.isMethodDeclaration(made) ? made.body && ts.isIdentifier(made.name) ? made : null
                : (ts.isPropertyAssignment(made) || ts.isPropertyDeclaration(made)) && ts.isIdentifier(made.name) && made.initializer ? functionIn(made.initializer) : null;
        if (!f)
            return null;
        if (ts.isClassLike(made.parent))
            return ts.getCombinedModifierFlags(made) & ts.ModifierFlags.Static && ts.isClassDeclaration(made.parent) && made.parent.name && !this.isFrameworks(made.parent) ? f : null;
        // `const Tools = { half: (x: f32): f32 => x / 2 };`
        const line = ts.isFunctionDeclaration(made) ? made : ts.isVariableDeclaration(made) ? statementOf(made)
            : ts.isObjectLiteralExpression(made.parent) ? statementOf(objectOf(made.parent)) : null;
        return line && isOutside(line) ? f : null;
    }
    /** Whether `cls` extends one of the framework's, whose static methods are the match's as they are. */
    isFrameworks(cls) {
        const seen = new Set();
        for (let at = cls; at && ts.isClassLike(at) && !seen.has(at);) {
            seen.add(at);
            const above = extended(at), symbol = above && this.checker.getSymbolAtLocation(above);
            if (ownName(this.checker, symbol))
                return true;
            at = (symbol && symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol)?.valueDeclaration;
        }
        return false;
    }
    /** What `this` is in the function `f` outside the classes: `Tools` of `Tools.half(3)`, or null where that isn't always the same. */
    selfOf(f) {
        if (ts.isArrowFunction(f) && !ts.isPropertyDeclaration(f.parent))
            return null;
        const around = ts.findAncestor(f.parent, n => ts.isClassLike(n) || ts.isObjectLiteralExpression(n));
        if (!around || !ts.isClassLike(around))
            return around ? objectOf(around)?.name.getText() ?? null : null;
        const { name } = around, symbol = name && this.checker.getSymbolAtLocation(name), isAbove = (n) => ts.isClassLike(n) && !!extended(n) && this.checker.getTypeAtLocation(extended(n)).getSymbol() === symbol || !!ts.forEachChild(n, isAbove);
        return name && !this.sources.some(s => s.text.includes(name.text) && isAbove(s)) ? name.text : null;
    }
    /** Every field that a line gives something, looked for once. */
    given = null;
    /** Whether any line gives the place `symbol` another function. */
    isSet(symbol) {
        if (!this.given) {
            const given = this.given = new Set(), visit = (n) => {
                const to = ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left) ? this.checker.getSymbolAtLocation(n.left.name) : undefined;
                if (to)
                    given.add(to);
                ts.forEachChild(n, visit);
            };
            this.sources.forEach(visit);
        }
        return this.given.has(symbol);
    }
    /** Those that the classes in `files` call, and those that these call. */
    reached(files) {
        const found = new Set(), names = this.names();
        const visit = (n) => {
            const f = ts.isIdentifier(n) && names.has(n.text) && !isOwnName(n) ? this.of(n) : null;
            if (f && !found.has(f)) {
                found.add(f);
                visit(f);
            }
            ts.forEachChild(n, visit);
        };
        const classes = (n) => ts.isClassLike(n) ? visit(n) : ts.forEachChild(n, classes);
        if (names.size)
            for (const file of files)
                classes(file);
        return found;
    }
    /** What any function outside the functions is named, or imported as. */
    names() {
        const names = new Set();
        const visit = (n) => {
            if (ts.isTypeNode(n))
                return;
            if (ts.isImportSpecifier(n) || ts.isImportClause(n) && n.name || ts.isExportSpecifier(n))
                names.add(n.name.text);
            else if ((ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isVariableDeclaration(n) || ts.isPropertyAssignment(n) || ts.isPropertyDeclaration(n)) && n.name && ts.isIdentifier(n.name)
                && this.functionAt(n))
                names.add(n.name.text);
            if (!ts.isFunctionLike(n))
                ts.forEachChild(n, visit);
        };
        this.sources.forEach(visit);
        return names;
    }
    /** Whether all that calls `f` sees it as it's written, and not by a type that its place says: `const Tools: Record<string, Work> = { ... }`. */
    isSeen(f) {
        return this.uses(f).every(({ parent: by }) => !ts.isCallExpression(by) || this.checker.getResolvedSignature(by)?.declaration === f);
    }
    /** Where any code names `f`, but for what imports it: `Utils.clamp` where that is how. */
    uses(f) {
        if (!this.used) {
            const all = new Map(), names = this.names();
            const visit = (n) => {
                if (ts.isTypeNode(n))
                    return;
                const up = n.parent, of = ts.isIdentifier(n) && names.has(n.text) && !isOwnName(n) ? this.of(n) : null;
                if (of) {
                    const at = ts.isPropertyAccessExpression(up) && up.name === n ? up : n, list = all.get(of);
                    if (list)
                        list.push(at);
                    else
                        all.set(of, [at]);
                }
                ts.forEachChild(n, visit);
            };
            this.sources.forEach(visit);
            this.used = all;
        }
        return this.used.get(f) ?? [];
    }
}
/** The function that `e` is. */
export function functionIn(e) {
    while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e))
        e = e.expression;
    return ts.isArrowFunction(e) || ts.isFunctionExpression(e) ? e : null;
}
/** The variable whose whole value `e` is. */
function objectOf(e) {
    let at = e;
    while (ts.isParenthesizedExpression(at.parent) || ts.isAsExpression(at.parent) || ts.isSatisfiesExpression(at.parent))
        at = at.parent;
    return ts.isVariableDeclaration(at.parent) && at.parent.initializer === at ? at.parent : null;
}
/** The line `const clamp = ...;` that makes a variable which is no other later. */
function statementOf(made) {
    const line = made?.parent.parent;
    return line && ts.isVariableStatement(line) && ts.getCombinedNodeFlags(made) & ts.NodeFlags.Const ? line : null;
}
/** Whether `n` is the name that a line gives what it makes or imports. */
function isOwnName(n) {
    const up = n.parent;
    return ts.isImportSpecifier(up) || ts.isExportSpecifier(up) || up.name === n && !ts.isPropertyAccessExpression(up) && !ts.isShorthandPropertyAssignment(up);
}
/** Whether `line` is a file's or a namespace's own. */
export function isOutside(line) {
    return ts.isSourceFile(line.parent) || ts.isModuleBlock(line.parent);
}
//# sourceMappingURL=modules.js.map