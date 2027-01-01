/**
 * An object of a class, given where an interface asks only for values it has: `dist(this, other)` of `dist(a: Vec, b: Vec)` with
 * `interface Vec { x: number; y: number }`. The match reads it as `dist({ x: this.x, y: this.y }, { x: other.x, y: other.y })`, which
 * is the same where what is called only reads the parameter, and changes nothing of the object before it has (forms.ts).
 */
import ts from "@typescript/typescript6";
import { ownName } from "./classes.js";
import { isAssignment } from "./lost.js";
import { Overrides } from "./overrides.js";
const VALUE = /^(?:Vec2|Vec3|Quat)$/, FRAMEWORK = /[\\/]cheetah[\\/](?:dist|src)[\\/][\w-]+\.(?:d\.ts|ts)$/;
const PLAIN = ts.TypeFlags.NumberLike | ts.TypeFlags.StringLike | ts.TypeFlags.BooleanLike | ts.TypeFlags.Null | ts.TypeFlags.Undefined;
export class GivenAs {
    checker;
    own;
    read = new Map();
    done = new Map();
    overrides;
    constructor(checker, sources) {
        this.checker = checker;
        this.own = new Set(sources);
        this.overrides = new Overrides(checker, this.own);
    }
    /** Each argument of `call` that is read as an object of its values. */
    in(call) {
        let found = null;
        for (const e of call.arguments) {
            const given = this.of(call, e);
            if (given && "names" in given)
                (found ??= new Map()).set(e, given.names);
        }
        return found;
    }
    /** What the argument `e` of `call` is read as, or why it can't be. Null where it is no object of a class where an interface has all it asks for. */
    of(call, e) {
        const from = this.checker.getTypeAtLocation(e), cls = from.getSymbol();
        if (!cls || !(cls.flags & ts.SymbolFlags.Class) || from.isUnion() || !this.isGiven(cls))
            return null;
        const runs = this.checker.getResolvedSignature(call)?.declaration, at = call.arguments.indexOf(e), to = runs?.parameters[at];
        if (!runs || !to || !runs.body || to.dotDotDotToken || call.arguments.slice(0, at).some(ts.isSpreadElement) || !this.own.has(runs.getSourceFile()))
            return null;
        const names = this.namesOf(this.checker.getTypeAtLocation(to).getNonNullableType(), this.checker.getApparentType(from));
        if (!names)
            return null;
        const bodies = this.standIns(runs), framework = names.some(({ own }) => own.declarations?.some(d => FRAMEWORK.test(d.getSourceFile().fileName))) && !isValue(this.checker, cls);
        const changes = (does) => does.unknown || framework && does.framework || does.sets.some(s => names.some(n => n.name === s.name) && (!s.on || this.areOne(s.on, cls)));
        if (!bodies.every(b => this.onlyReads(b, at) && !changes(this.does(b))))
            return { why: "more", to };
        if (names.length > 1 && !this.isSteady(e))
            return { why: "again" };
        const later = call.arguments.slice(at + 1).find(a => changes(this.doesIn(a)));
        return later ? { why: "later", by: later } : { names: names.map(n => n.name) };
    }
    isGiven(cls) {
        return !!cls.declarations?.every(d => this.own.has(d.getSourceFile())) || isValue(this.checker, cls);
    }
    /** What an interface asks for, where each is a value and `from` has it as a field. */
    namesOf(to, from) {
        const shape = to.getSymbol();
        if (!shape || !(shape.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeLiteral)) || !shape.declarations?.every(d => this.own.has(d.getSourceFile())))
            return null;
        if (to.getCallSignatures().length || to.getStringIndexType() || to.getNumberIndexType())
            return null;
        const names = [];
        for (const asked of to.getProperties()) {
            const own = this.checker.getPropertyOfType(from, asked.name), made = asked.valueDeclaration;
            if (!own && asked.flags & ts.SymbolFlags.Optional)
                continue;
            if (!own || own.flags & ts.SymbolFlags.Method || this.isGetter(own) || !made || !/^[A-Za-z_$][\w$]*$/.test(asked.name) || !this.isPlain(this.checker.getTypeOfSymbolAtLocation(asked, made)))
                return null;
            names.push({ name: asked.name, own });
        }
        return names.length ? names : null;
    }
    /** Whether reading it runs the game's own code. */
    isGetter(of) {
        return !!of && !!(of.flags & ts.SymbolFlags.Accessor) && !of.declarations?.every(d => d.getSourceFile().isDeclarationFile);
    }
    isPlain(type) {
        return (type.isUnion() ? type.types : [type]).every(t => !!(t.flags & PLAIN) || isValue(this.checker, t.getSymbol()));
    }
    /** `f`, and what may run for it: a method of a class under it. */
    standIns(f) {
        return ts.isMethodDeclaration(f) ? [...this.overrides.of(f)].filter((m) => ts.isMethodDeclaration(m) && !!m.body) : [f];
    }
    areOne(a, b) {
        const above = (cls, of, seen = new Set()) => cls === of || !seen.has(cls) && !!seen.add(cls)
            && !!cls.declarations?.some(d => ts.isClassLike(d) && d.heritageClauses?.some(h => h.types.some(t => {
                const over = this.checker.getTypeAtLocation(t).getSymbol();
                return !!over && above(over, of, seen);
            })));
        return above(a, b) || above(b, a);
    }
    // ---------------------------------------------------------------------------------------------------- what a function does
    /** Whether `f` does nothing with its parameter `at` but read what it has, itself and through those it hands it to. */
    onlyReads(f, at) {
        let known = this.read.get(f);
        if (!known)
            this.read.set(f, known = []);
        if (known[at] !== undefined)
            return known[at];
        known[at] = true; // (One that calls itself)
        const p = f.parameters[at];
        if (!p || p.dotDotDotToken || ts.getModifiers(p)?.length)
            return known[at] = false;
        if (ts.isObjectBindingPattern(p.name))
            return known[at] = !p.name.elements.some(b => b.dotDotDotToken);
        const symbol = ts.isIdentifier(p.name) ? this.checker.getSymbolAtLocation(p.name) : undefined;
        const visit = (n) => ts.isIdentifier(n) && this.symbolOf(n) === symbol ? this.isRead(n) : ts.forEachChild(n, c => visit(c) ? undefined : true) === undefined;
        return known[at] = !!symbol && visit(f.body);
    }
    symbolOf(n) {
        return ts.isShorthandPropertyAssignment(n.parent) ? this.checker.getShorthandAssignmentValueSymbol(n.parent) : this.checker.getSymbolAtLocation(n);
    }
    /** Whether `n`, a parameter's name, is only read there: `a.x`, `const { x, y } = a`, `a === null`, and `len(a)` of what only reads it too. */
    isRead(n) {
        let e = n;
        while (ts.isParenthesizedExpression(e.parent) || ts.isNonNullExpression(e.parent))
            e = e.parent;
        const up = e.parent;
        if (ts.isPropertyAccessExpression(up) && up.expression === e)
            return !isSet(up);
        if (ts.isVariableDeclaration(up))
            return up.initializer === e && ts.isObjectBindingPattern(up.name) && !up.name.elements.some(b => b.dotDotDotToken);
        if (ts.isPrefixUnaryExpression(up))
            return up.operator === ts.SyntaxKind.ExclamationToken;
        if (ts.isBinaryExpression(up))
            return /^[!=]==?$/.test(up.operatorToken.getText()) && /^(?:null|undefined)$/.test((up.left === e ? up.right : up.left).getText());
        if (!ts.isCallExpression(up) || up.expression === e)
            return false;
        const runs = this.checker.getResolvedSignature(up)?.declaration, at = up.arguments.indexOf(e);
        return !!runs?.body && this.own.has(runs.getSourceFile()) && !up.arguments.slice(0, at).some(ts.isSpreadElement) && this.standIns(runs).every(b => this.onlyReads(b, at));
    }
    /** What `f` does, by what it calls too. */
    does(f) {
        let found = this.done.get(f);
        if (!found)
            this.done.set(f, found = this.doesIn(f.body, f));
        return found;
    }
    doesIn(root, of = null) {
        const sets = [], seen = new Set(of ? [of] : []), next = [{ node: root, made: false }];
        let framework = false, unknown = false;
        const runs = (f, made = false) => {
            if (!f)
                return;
            for (const one of this.standIns(f)) {
                if (seen.has(one))
                    continue;
                seen.add(one);
                if (one.body)
                    next.push({ node: one.body, made });
                else
                    unknown = true;
            }
        };
        const calls = (n) => {
            const d = this.checker.getResolvedSignature(n)?.declaration, file = d?.getSourceFile();
            if (ts.isNewExpression(n)) {
                const cls = this.checker.getTypeAtLocation(n).getSymbol()?.valueDeclaration;
                if (!cls || !ts.isClassLike(cls) || !this.own.has(cls.getSourceFile()))
                    return; // (Of the language's or the framework's)
                for (const m of cls.members)
                    if (ts.isPropertyDeclaration(m) && m.initializer && !seen.has(m)) {
                        seen.add(m);
                        next.push({ node: m.initializer, made: false });
                    }
                if (d && ts.isConstructorDeclaration(d))
                    runs(d, true);
                else if (cls.heritageClauses?.some(h => h.token === ts.SyntaxKind.ExtendsKeyword))
                    unknown = true;
            }
            else if (!d || !file || ts.isPropertyAccessExpression(n.expression) && /^(?:Object|Reflect)$/.test(n.expression.expression.getText()) && /^(?:assign|set|define\w+)$/.test(n.expression.name.text))
                unknown = true;
            else if (this.own.has(file))
                runs(d);
            else if (FRAMEWORK.test(file.fileName) && !isValue(this.checker, d.parent && ts.isClassLike(d.parent) && d.parent.name ? this.checker.getSymbolAtLocation(d.parent.name) : undefined))
                framework = true;
        };
        for (let at = next.pop(); at && !unknown; at = next.pop()) {
            const { made } = at;
            const visit = (n) => {
                if (unknown || ts.isTypeNode(n))
                    return;
                if (ts.isAwaitExpression(n) || ts.isYieldExpression(n) || n.kind === ts.SyntaxKind.SuperKeyword)
                    unknown = true;
                else if (ts.isCallExpression(n) || ts.isNewExpression(n))
                    calls(n);
                else if (ts.isPropertyAccessExpression(n)) {
                    const symbol = this.checker.getSymbolAtLocation(n.name);
                    if (symbol && symbol.flags & ts.SymbolFlags.Accessor)
                        for (const d of symbol.declarations ?? [])
                            if (ts.isAccessor(d) && this.own.has(d.getSourceFile()))
                                runs(d);
                    if (isSet(n, true) && !(made && n.expression.kind === ts.SyntaxKind.ThisKeyword) && !this.isNew(n.expression)) {
                        const on = this.checker.getTypeAtLocation(n.expression).getSymbol();
                        sets.push({ name: n.name.text, on: on && on.flags & ts.SymbolFlags.Class ? on : null });
                    }
                }
                else if (ts.isElementAccessExpression(n) && isSet(n, true) && !(this.checker.getTypeAtLocation(n.argumentExpression).flags & ts.TypeFlags.NumberLike))
                    unknown = true;
                ts.forEachChild(n, visit);
            };
            visit(at.node);
        }
        return { sets, framework, unknown };
    }
    /** Whether `e` names an object that the function made itself: `const at = { x: 0, y: 0 };`. */
    isNew(e) {
        const made = ts.isIdentifier(e) ? this.checker.getSymbolAtLocation(e)?.valueDeclaration : undefined;
        return !!made && ts.isVariableDeclaration(made) && !!(ts.getCombinedNodeFlags(made) & ts.NodeFlags.Const) && !!made.initializer && (ts.isObjectLiteralExpression(made.initializer) || ts.isNewExpression(made.initializer));
    }
    /** Whether `e` can be worked out once for each value, for the same each time: `this`, `this.target!`, `this.position.add(this.speed)`. */
    isSteady(e) {
        if (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e))
            return this.isSteady(e.expression);
        if (ts.isIdentifier(e) || e.kind === ts.SyntaxKind.ThisKeyword || ts.isNumericLiteral(e))
            return true;
        if (ts.isPrefixUnaryExpression(e))
            return e.operator === ts.SyntaxKind.MinusToken && this.isSteady(e.operand);
        if (ts.isElementAccessExpression(e))
            return !e.questionDotToken && this.isSteady(e.expression) && this.isSteady(e.argumentExpression);
        if (ts.isPropertyAccessExpression(e))
            return !e.questionDotToken && !this.isGetter(this.checker.getSymbolAtLocation(e.name)) && this.isSteady(e.expression);
        if (ts.isBinaryExpression(e))
            return !isAssignment(e.operatorToken.kind) && this.isSteady(e.left) && this.isSteady(e.right);
        if (ts.isNewExpression(e))
            return isValue(this.checker, this.checker.getTypeAtLocation(e).getSymbol()) && !!e.arguments?.every(a => this.isSteady(a)); // new Vec3(0, 1, 0)
        if (!ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || e.questionDotToken)
            return false;
        return isValue(this.checker, this.checker.getTypeAtLocation(e.expression.expression).getSymbol()) && this.isSteady(e.expression.expression) && e.arguments.every(a => this.isSteady(a));
    }
}
const isValue = (checker, symbol) => VALUE.test(ownName(checker, symbol) ?? "");
/** Whether `e` is set: `a.x = 1`, `a.at.x += 1`, `a.n++`, `[a.x, a.y] = [1, 2]`. `itself`: and not what is in it. */
function isSet(e, itself = false) {
    for (let at = e;;) {
        const up = at.parent;
        if (ts.isBinaryExpression(up))
            return isAssignment(up.operatorToken.kind) && up.left === at;
        if (ts.isPrefixUnaryExpression(up) || ts.isPostfixUnaryExpression(up))
            return up.operator === ts.SyntaxKind.PlusPlusToken || up.operator === ts.SyntaxKind.MinusMinusToken;
        if (ts.isDeleteExpression(up))
            return true;
        if (ts.isForOfStatement(up) || ts.isForInStatement(up))
            return up.initializer === at;
        const inner = ts.isParenthesizedExpression(up) || ts.isNonNullExpression(up) || ts.isArrayLiteralExpression(up) || ts.isObjectLiteralExpression(up) || ts.isSpreadElement(up)
            || ts.isPropertyAssignment(up) && up.initializer === at || !itself && (ts.isPropertyAccessExpression(up) || ts.isElementAccessExpression(up)) && up.expression === at;
        if (!inner)
            return false;
        at = up;
    }
}
//# sourceMappingURL=given-as.js.map