// Which variables may still have an object once the place that kept it has given it up. `this.low.push(this.bag[0]!);
// this.bag.splice(0, 1);` moves it, and the match's one copy with it, unless `const slot = this.bag[0]!` before that, here or
// in what called this, is read after: TypeScript has one object there and in `low`, and the match two.
import ts from "@typescript/typescript6";
import { runsAfter } from "./flow.js";
import { CHANGES, inside, onlyAsked } from "./helpers.js";
import { rootOf, usedAfter } from "./names.js";
import { sourcesOf } from "./picks.js";
import { bare, isKept, returnsOf } from "./sharing.js";
function some(n, is) {
    return is(n) || !!ts.forEachChild(n, c => some(c, is));
}
/** What gives a list of its own, with the same objects. */
const COPIES = new Set(["filter", "slice", "concat", "values", "toSorted", "toReversed", "toSpliced", "with", "map", "splice"]);
export class Havings {
    checker;
    classes;
    helpers;
    sources;
    /** The variables that may have an object, or a list of them, that each field or variable keeps. */
    known;
    calls = new Map();
    constructor(checker, classes, helpers, sources) {
        this.checker = checker;
        this.classes = classes;
        this.helpers = helpers;
        this.sources = sources;
    }
    /** The variables but `but` that may have the object the statement `by` takes out of `kept`, and are used after that. */
    after(by, kept, but) {
        const line = ts.isExpressionStatement(by) ? bare(by.expression) : by, length = ts.isBinaryExpression(line) && ts.isPropertyAccessExpression(line.left) && line.left.name.text === "length";
        const on = ts.isCallExpression(line) ? line.expression.expression : !ts.isBinaryExpression(line) ? null : length ? line.left.expression : line.left;
        const places = on ? this.helpers.naming.holders({ of: on, each: false }) : [];
        const found = [], through = on ? this.through(on) : [];
        this.known ??= this.find();
        for (const place of new Set([kept, ...places.map(p => p.kept)]))
            for (const v of this.known.get(place) ?? []) {
                if (v.name === but || through.includes(v.name) || this.sees(v, places, length || ts.isCallExpression(line)))
                    continue;
                const root = rootOf(v.made), uses = this.uses(v.name, root), runs = this.helpers.doing(root, n => n.getSourceFile() === by.getSourceFile() && n.pos >= by.pos && n.end <= by.end, []);
                const waits = (n) => {
                    if (ts.isAwaitExpression(n))
                        runs.push(n);
                    ts.forEachChild(n, waits);
                };
                if (kept.flags & ts.SymbolFlags.Property)
                    waits(root); // Other code runs meanwhile
                for (const at of runs) {
                    // (What `slot = this.take()` gives is another)
                    const use = at.pos >= v.made.end && !this.gives(at, v.name) ? usedAfter(at, root, uses) : undefined;
                    if (!use)
                        continue;
                    found.push({ name: v.name, use: use, copied: v.copied });
                    break;
                }
            }
        return found;
    }
    /** The variables that may have an object of what `kept` keeps, or have had since it was taken out. */
    haveHad(kept) {
        this.known ??= this.find();
        return this.known.get(kept) ?? [];
    }
    /** Whether what `v` has was out of its place already when `at` runs: `const slot = this.bag.pop()!;`. */
    goneBefore(v, at) {
        if (!ts.isVariableDeclaration(v.made))
            return false;
        const root = rootOf(v.made);
        if (!inside(at, root) || at.pos < v.made.end || runsAfter(at, root, [v.made]))
            return false;
        const e = v.made.initializer && bare(v.made.initializer);
        return !!e && ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && ["pop", "shift"].includes(e.expression.name.text) || this.helpers.naming.takenBefore(v.made, at);
    }
    /**
     * Where a variable that may have the object which `by` takes out of `kept` and hands on is used once that was changed where it
     * went: `const top = this.bag[0]!; const gone = this.bag.shift()!; gone.count = 0;`. The match's copy in `top` is from before.
     * `to`: the variable it went to.
     */
    changedSince(by, kept) {
        // (`splice` hands on a list of them)
        const given = this.checker.getNonNullableType(this.checker.getTypeAtLocation(by)), held = by.expression.name.text === "splice" ? this.checker.getTypeArguments(given)[0] : given;
        if (!this.classes.isKept(held))
            return null;
        const places = this.helpers.naming.holders({ of: by.expression.expression, each: false }), types = this.partsOf(held);
        let up = by;
        while (ts.isParenthesizedExpression(up.parent) || ts.isNonNullExpression(up.parent))
            up = up.parent;
        const made = ts.isVariableDeclaration(up.parent) && ts.isIdentifier(up.parent.name) ? up.parent : null, to = made && this.checker.getSymbolAtLocation(made.name);
        // One that only its variable has is changed by that, and by nothing else
        const only = made && this.uses(to, rootOf(made)).every(u => ts.isPropertyAccessExpression(u.parent) && !this.classes.isKept(this.checker.getTypeAtLocation(u.parent)));
        const changes = (n) => only ? !!this.helpers.changedAt(n, to)?.length : this.changesA(n, types);
        const waits = (root) => {
            const found = [];
            if (kept.flags & ts.SymbolFlags.Property)
                some(root, n => ts.isAwaitExpression(n) && !found.push(n));
            return found.length && this.sources.some(s => some(s, n => this.changesA(n, types))) ? found : [];
        };
        for (const place of new Set([kept, ...places.map(p => p.kept)]))
            for (const v of this.haveHad(place)) {
                if (v.name === to || this.sees(v, places, true) || this.isNew(v))
                    continue;
                const root = rootOf(v.made), uses = this.uses(v.name, root), waited = waits(root);
                const changed = this.helpers.doing(root, n => changes(n) && !this.helpers.changedAt(n, v.name), []);
                for (const out of [...this.helpers.doing(root, n => n === by, []), ...waited]) {
                    if (out.pos < v.made.end || this.gives(out, v.name) || this.goneBefore(v, out))
                        continue;
                    // (A method that takes it out may change it too)
                    const then = [...changed.filter(n => n === out || runsAfter(out, root, [n])), ...waited.filter(n => n === out || !only && runsAfter(out, root, [n]))];
                    const use = then.map(n => usedAfter(n, root, uses)).find(u => u);
                    if (use)
                        return { name: v.name, use: use, copied: v.copied, to: made && inside(use, rootOf(made)) ? to : null };
                }
            }
        return null;
    }
    /** What an object of `held` is or has in it that a variable could name: itself, its lists, the structs in those. */
    partsOf(held) {
        const found = new Set();
        const add = (type) => {
            type = this.checker.getNonNullableType(type);
            const key = this.keyOf(type);
            if (!key || found.has(key))
                return;
            found.add(key);
            if (typeof key === "string")
                this.checker.getTypeArguments(type).forEach(add);
            else
                type.getProperties().forEach(p => add(this.checker.getTypeOfSymbol(p)));
        };
        add(held);
        return found;
    }
    keyOf(type) {
        return this.classes.structOfType(type) ?? (this.classes.isKept(type) ? this.checker.typeToString(type) : null);
    }
    /** Whether `n` changes something that is one of `types` or in one: `card.count -= 1`, `card.tags.push(1)`. */
    changesA(n, types, from = this.classes.changed(n, name => CHANGES.has(name))) {
        const place = this.classes.changed(n, name => CHANGES.has(name));
        if (!place || !from)
            return false;
        for (let at = from; at;) {
            at = bare(at);
            if (at.kind === ts.SyntaxKind.ThisKeyword && ts.findAncestor(at, ts.isFunctionLike)?.kind === ts.SyntaxKind.Constructor)
                return false; // A new one's
            // (`this.best = card` has another there, and changes neither)
            if ((at !== bare(place) || ts.isCallExpression(n)) && types.has(this.keyOf(this.checker.getNonNullableType(this.checker.getTypeAtLocation(at)))))
                return true;
            if (ts.isPropertyAccessExpression(at) && this.classes.isReference(at.expression))
                return false;
            if (ts.isPropertyAccessExpression(at) || ts.isElementAccessExpression(at))
                at = at.expression;
            else if (ts.isCallExpression(at) && ts.isPropertyAccessExpression(at.expression))
                at = at.expression.expression;
            else {
                at = this.classes.named(at)?.of;
                const listed = at && sourcesOf(at);
                if (listed)
                    return listed.some(one => this.changesA(n, types, one));
            }
        }
        return false;
    }
    /** Whether what `v` has was in no place any more when it got it: `const slot = this.bag.pop()!;`, a parameter that only gets such. */
    isNew(v) {
        const seen = new Set();
        const isNew = (e) => {
            const at = e && bare(e);
            if (!at)
                return false;
            if (!this.classes.isKept(this.checker.getTypeAtLocation(at)) || at.kind === ts.SyntaxKind.NullKeyword)
                return true; // null, a number it's made with
            if (ts.isNewExpression(at))
                return (at.arguments ?? []).every(isNew);
            if (ts.isBinaryExpression(at))
                return [at.left, at.right].every(isNew);
            if (ts.isConditionalExpression(at))
                return [at.whenTrue, at.whenFalse].every(isNew);
            if (ts.isArrayLiteralExpression(at))
                return at.elements.every(x => isNew(ts.isSpreadElement(x) ? x.expression : x));
            if (ts.isObjectLiteralExpression(at))
                return at.properties.every(p => ts.isPropertyAssignment(p) && isNew(p.initializer) || ts.isShorthandPropertyAssignment(p) && isNew(p.name));
            if (ts.isCallExpression(at))
                return ts.isPropertyAccessExpression(at.expression) && ["pop", "shift", "splice"].includes(at.expression.name.text);
            const made = ts.isIdentifier(at) ? this.symbolOf(at)?.valueDeclaration : undefined;
            return !!made && of(made);
        };
        const of = (made) => {
            if (seen.has(made))
                return true;
            seen.add(made);
            if (ts.isVariableDeclaration(made) && !ts.isForOfStatement(made.parent.parent)) { // let last: Slot | null = null; ... last = slot;
                const name = this.checker.getSymbolAtLocation(made.name);
                return (!made.initializer || isNew(made.initializer)) && !some(rootOf(made), n => !this.putIn(n, name).every(isNew));
            }
            const calls = ts.isParameter(made) ? this.calls.get(made.parent) ?? [] : [], at = ts.isParameter(made) ? made.parent.parameters.indexOf(made) : -1;
            return calls.length > 0 && calls.every(c => isNew(c.arguments?.[at]));
        };
        return of(v.made);
    }
    /** Where `root` uses the variable `name`, but to ask whether it has one. */
    uses(name, root) {
        const found = [];
        const visit = (n) => {
            if (ts.isIdentifier(n) && n.text === name.name && n !== n.parent.name && this.symbolOf(n) === name && !onlyAsked(n))
                found.push(n);
            ts.forEachChild(n, visit);
        };
        visit(root);
        return found;
    }
    /** Whether `v` names what the object was taken out of, or what that is in, and so has it no more either: `const bag = this.bag;`. */
    sees(v, places, within) {
        const named = ts.isParameter(v.made) ? null : this.classes.named(v.made.name), of = named && !named.each ? this.helpers.naming.holders(named)[0] : undefined;
        return !!of && places.some(p => p.kept === of.kept && of.path.every((step, i) => p.path[i] === step) && (within || p.path.length > of.path.length));
    }
    /** The variables that `place` is found by: `row`, of `row.slots` in `for (const row of this.rows)`. */
    through(place, found = []) {
        for (let at = place; at;) {
            at = bare(at);
            if (ts.isPropertyAccessExpression(at) || ts.isElementAccessExpression(at))
                at = at.expression;
            else {
                const name = ts.isIdentifier(at) ? this.symbolOf(at) : undefined;
                if (!name || found.includes(name))
                    break;
                found.push(name);
                at = this.classes.named(at)?.of;
                const listed = at && sourcesOf(at);
                if (!listed)
                    continue;
                for (const one of listed)
                    this.through(one, found);
                break;
            }
        }
        return found;
    }
    /** Whether the variable `name` is given what `n` is in. */
    gives(n, name) {
        for (let at = n; at.parent && !ts.isStatement(at); at = at.parent) {
            if (ts.isBinaryExpression(at.parent) && at.parent.right === at && at.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(at.parent.left) && this.symbolOf(at.parent.left) === name)
                return true;
        }
        return false;
    }
    find() {
        const known = new Map(), all = [];
        const visit = (n) => {
            if ((ts.isVariableDeclaration(n) || ts.isBindingElement(n) || ts.isParameter(n)) && ts.isIdentifier(n.name) && this.classes.isKept(this.checker.getTypeAtLocation(n.name))) {
                all.push({ name: this.checker.getSymbolAtLocation(n.name), made: n });
            }
            else if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
                for (const method of this.helpers.callees(n))
                    this.calls.set(method, [...this.calls.get(method) ?? [], n]);
            }
            ts.forEachChild(n, visit);
        };
        this.sources.forEach(visit);
        for (const v of all) {
            const from = new Map();
            this.ofVariable(v.name, from, false);
            from.delete(v.name);
            for (const [kept, copied] of from)
                known.set(kept, [...known.get(kept) ?? [], { ...v, copied }]);
        }
        return known;
    }
    /** Adds what keeps an object that the value `node` may be or have in it: fields, and variables by which it got there. `copied`: only what is in it. */
    of(node, from, copied) {
        const e = bare(node), type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(e));
        if (!this.classes.isKept(type))
            return;
        const makes = ts.isArrayLiteralExpression(e) || ts.isNewExpression(e) || ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && COPIES.has(e.expression.name.text) && !this.helpers.callees(e).length;
        if (makes && !this.classes.structOfType(type)) {
            // ([...this.scores] is a list of numbers of its own)
            if (!this.checker.getTypeArguments(type).some(held => this.classes.isKept(held)))
                return;
            copied = true;
        }
        const all = (list) => list.forEach(x => this.of(x, from, copied));
        if (ts.isIdentifier(e)) {
            const symbol = this.symbolOf(e);
            if (symbol)
                this.ofVariable(symbol, from, copied);
        }
        else if (ts.isConditionalExpression(e))
            all([e.whenTrue, e.whenFalse]);
        else if (ts.isBinaryExpression(e))
            all([e.left, e.right]);
        else if (ts.isArrayLiteralExpression(e))
            all(e.elements.map(x => ts.isSpreadElement(x) ? x.expression : x));
        else if (ts.isElementAccessExpression(e))
            this.of(e.expression, from, false);
        else if (ts.isObjectLiteralExpression(e)) {
            for (const p of e.properties) {
                if (ts.isPropertyAssignment(p))
                    this.of(p.initializer, from, false);
                else if (ts.isShorthandPropertyAssignment(p))
                    this.of(p.name, from, false);
                // ({ ...slot } has nothing of slot's but the lists and the structs in it)
                else if (ts.isSpreadAssignment(p) && this.classes.structOfType(this.checker.getTypeAtLocation(p.expression))?.fields.some(f => isKept(f.type)))
                    this.of(p.expression, from, false);
            }
        }
        else if (ts.isPropertyAccessExpression(e) || ts.isCallExpression(e) || ts.isNewExpression(e)) {
            const methods = this.helpers.callees(e), on = ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) ? e.expression : null, field = ts.isPropertyAccessExpression(e) ? this.checker.getSymbolAtLocation(e.name) : undefined;
            if (methods.length)
                for (const method of methods)
                    all(returnsOf(method));
            else if (field)
                from.set(field, copied && from.get(field) !== false);
            if (ts.isPropertyAccessExpression(e))
                return;
            const [f] = e.arguments ?? [], made = on?.name.text === "map" && f ? bare(f) : null;
            if (made && ts.isArrowFunction(made))
                all(returnsOf(made));
            else if (on && !methods.length)
                this.of(on.expression, from, copied);
            all(e.arguments ?? []);
        }
    }
    ofVariable(name, from, copied) {
        const made = name.valueDeclaration;
        if (!made || from.has(name) && (copied || !from.get(name)))
            return;
        from.set(name, copied);
        if (ts.isParameter(made)) {
            const f = made.parent, call = f.parent, at = f.parameters.indexOf(made);
            if (ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression))
                this.of(call.expression.expression, from, false); // cells.map(c => ...)
            for (const by of this.calls.get(f) ?? [])
                if (by.arguments?.[at])
                    this.of(by.arguments[at], from, copied);
        }
        let whole = made;
        while (ts.isBindingElement(whole) || ts.isArrayBindingPattern(whole) || ts.isObjectBindingPattern(whole))
            whole = whole.parent;
        if (ts.isVariableDeclaration(whole)) {
            const loop = whole.parent.parent, given = ts.isForOfStatement(loop) ? loop.expression : whole.initializer;
            if (given)
                this.of(given, from, !ts.isForOfStatement(loop) && copied);
        }
        some(rootOf(made), n => {
            this.putIn(n, name).forEach(x => this.of(x, from, copied));
            return false;
        });
    }
    /** What `n` puts in the variable `name`: `slot = other;`, `mine.push(other);`, `pair.a = other;`. */
    putIn(n, name) {
        const into = ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken ? n.left : ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) ? n.expression.expression : null;
        return !into || !this.isIn(into, name) ? [] : ts.isBinaryExpression(n) ? [n.right] : n.arguments;
    }
    isIn(place, name) {
        let at = bare(place);
        while (ts.isPropertyAccessExpression(at) || ts.isElementAccessExpression(at))
            at = bare(at.expression);
        return ts.isIdentifier(at) && this.symbolOf(at) === name;
    }
    symbolOf(n) {
        return ts.isShorthandPropertyAssignment(n.parent) ? this.checker.getShorthandAssignmentValueSymbol(n.parent) : this.checker.getSymbolAtLocation(n);
    }
}
//# sourceMappingURL=having.js.map