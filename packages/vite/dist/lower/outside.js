// What a class reads from outside it: `const TAU = Math.PI * 2;`, `const SPEEDS = [4, 6, 9];`, `const CONST = { ship: { size: 20 } };`,
// a static readonly of a class of the page's. The match can't run the page's code, but what is worked out of constants alone is known as the
// game is built: the number is written where it's read, and a list or a struct is a constant of Purr's. That holds while nothing changes it:
// TypeScript has one object of it, and a line that changes what is read of that is found (changes.ts). Of the ones that none finds, the
// page's bundle locks what the match reads: `reads` is that.
import ts from "@typescript/typescript6";
import { bare, Changes, isOf, keyOf, outer, stepOf } from "./changes.js";
import { THREE_MATHS, THREE_NUMBERS, threeMath } from "./three-math.js";
/** Whether `n` asks for `this`. */
export function saysThis(n) {
    return n.kind === ts.SyntaxKind.ThisKeyword || !!ts.forEachChild(n, saysThis);
}
/** All of it. */
const ALL = [[]];
/** Of Math's, those that aren't worked out of what they're given alone. */
const CHANCE = new Set(["random"]);
export class Outside {
    checker;
    sources;
    memberOf;
    simulates;
    known = new Map();
    found = new Map();
    changes = new Map();
    anywhere = new Map();
    /** What the match reads of each constant that has an object. */
    reads = new Map();
    follows;
    /**
     * `sources`: every file of the project's own. `memberOf`: what an enum's member is. `simulates`: whether a class is the match's,
     * whose own code the lowering follows an object through.
     */
    constructor(checker, sources, memberOf, simulates) {
        this.checker = checker;
        this.sources = sources;
        this.memberOf = memberOf;
        this.simulates = simulates;
        this.follows = new Changes(checker, sources, simulates);
    }
    /** The constant that `e` names: `TAU`, `Config.SPEED` of an `import * as Config` or of a class's static. Null for anything else. */
    named(e) {
        e = bare(e);
        const name = ts.isIdentifier(e) ? e : ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name) && ts.isIdentifier(bare(e.expression)) ? e.name : null;
        let symbol = !name ? undefined : ts.isShorthandPropertyAssignment(name.parent) ? this.checker.getShorthandAssignmentValueSymbol(name.parent) : this.checker.getSymbolAtLocation(name);
        if (symbol && symbol.flags & ts.SymbolFlags.Alias)
            symbol = this.checker.getAliasedSymbol(symbol);
        if (!symbol)
            return null;
        let found = this.found.get(symbol);
        if (found === undefined) {
            this.found.set(symbol, null); // (`const { a } = a`)
            this.found.set(symbol, found = this.constantOf(symbol));
        }
        return found;
    }
    constantOf(symbol) {
        const node = symbol.valueDeclaration ?? symbol.declarations?.[0], file = node?.getSourceFile();
        if (!node || !file || ts.isSourceFile(node) || file.isDeclarationFile || !this.sources.includes(file))
            return null;
        const as = (start) => !start ? null
            : { name: ts.isExportAssignment(node) ? "default" : symbol.name, symbol, node: node, start };
        if (ts.isExportAssignment(node))
            return as(node.expression);
        if (ts.isPropertyDeclaration(node)) {
            const flags = ts.getCombinedModifierFlags(node), cls = node.parent;
            return flags & ts.ModifierFlags.Static && ts.isClassDeclaration(cls) && !this.simulates(cls) ? as(node.initializer) : null;
        }
        for (let around = node.parent; !ts.isSourceFile(around); around = around.parent)
            if (ts.isFunctionLike(around) || ts.isClassLike(around))
                return null;
        if (ts.isVariableDeclaration(node))
            return ts.isVariableStatement(node.parent.parent) ? as(node.initializer) : null;
        return ts.isBindingElement(node) ? as(this.taken(node)) : null;
    }
    /** `SPEED` of `const { SPEED } = CONFIG;`, as CONFIG has it. */
    taken(e) {
        const pattern = e.parent, on = pattern.parent, from = ts.isVariableDeclaration(on) ? on.initializer : ts.isBindingElement(on) ? this.taken(on) : undefined;
        const key = ts.isArrayBindingPattern(pattern) ? pattern.elements.indexOf(e) : keyOf(e.propertyName ?? e.name);
        const whole = from && key !== null && !e.dotDotDotToken && !e.initializer ? this.literal(from, [[typeof key === "string" ? key : null]]) : undefined;
        return whole && this.member(whole, key, ALL);
    }
    /** What `e` gives, where that is worked out of constants alone: a number, a text or a boolean. Undefined for anything else. */
    value(e) {
        e = bare(e);
        const had = this.known.get(e);
        if (had !== undefined)
            return had ?? undefined;
        this.known.set(e, null); // One that needs itself has none
        const value = this.worked(e);
        this.known.set(e, value ?? null);
        return value;
    }
    worked(e) {
        if (ts.isNumericLiteral(e))
            return Number(e.text.replace(/_/g, ""));
        if (ts.isIdentifier(e) && e.text === "Infinity")
            return Infinity; // The match's largest number
        if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e))
            return e.text;
        if (e.kind === ts.SyntaxKind.TrueKeyword)
            return true;
        if (e.kind === ts.SyntaxKind.FalseKeyword)
            return false;
        if (ts.isTemplateExpression(e)) {
            let text = e.head.text;
            for (const span of e.templateSpans) {
                const value = this.value(span.expression);
                if (value === undefined)
                    return undefined;
                text += `${value}${span.literal.text}`;
            }
            return text;
        }
        if (ts.isPrefixUnaryExpression(e)) {
            const value = this.value(e.operand);
            if (value === undefined)
                return undefined;
            switch (e.operator) {
                case ts.SyntaxKind.MinusToken: return typeof value === "number" ? -value : undefined;
                case ts.SyntaxKind.PlusToken: return Number(value);
                case ts.SyntaxKind.TildeToken: return typeof value === "number" ? ~value : undefined;
                case ts.SyntaxKind.ExclamationToken: return !value;
            }
            return undefined;
        }
        if (ts.isConditionalExpression(e)) {
            const test = this.value(e.condition);
            return test === undefined ? undefined : this.value(test ? e.whenTrue : e.whenFalse);
        }
        if (ts.isBinaryExpression(e))
            return this.sum(e);
        const member = this.memberOf(e);
        if (member !== undefined)
            return member;
        const three = threeMath(this.checker, ts.isCallExpression(e) ? e.expression : e);
        if (three) {
            const given = ts.isCallExpression(e) ? e.arguments.map(a => this.value(a)) : [];
            if (!ts.isCallExpression(e))
                return THREE_NUMBERS.get(three);
            return given.every(a => typeof a === "number") ? THREE_MATHS.get(three)?.gives(...given) : undefined;
        }
        if (ts.isPropertyAccessExpression(e) && this.isMath(e.expression)) {
            const value = Math[e.name.text];
            return typeof value === "number" ? value : undefined;
        }
        if (ts.isCallExpression(e)) {
            if (!ts.isPropertyAccessExpression(e.expression) || !this.isMath(e.expression.expression) || CHANCE.has(e.expression.name.text))
                return undefined;
            const work = Math[e.expression.name.text];
            const given = e.arguments.flatMap((a) => {
                if (!ts.isSpreadElement(a))
                    return [this.value(a)];
                const list = this.literal(a.expression);
                return list && ts.isArrayLiteralExpression(list) && this.items(list)?.map(i => this.value(i)) || [undefined];
            });
            return typeof work === "function" && given.every(a => typeof a === "number") ? work(...given) : undefined;
        }
        if (ts.isPropertyAccessExpression(e) && e.name.text === "length") {
            const text = this.value(e.expression), list = text === undefined ? this.literal(e.expression) : undefined;
            if (typeof text === "string")
                return text.length;
            if (list && ts.isArrayLiteralExpression(list))
                return this.items(list)?.length;
        }
        const start = this.read(e, this.parts(e));
        return start && this.value(start);
    }
    sum(e) {
        const a = this.value(e.left), op = e.operatorToken.kind;
        if (a === undefined)
            return undefined;
        if (op === ts.SyntaxKind.AmpersandAmpersandToken)
            return a ? this.value(e.right) : a;
        if (op === ts.SyntaxKind.BarBarToken)
            return a ? a : this.value(e.right);
        if (op === ts.SyntaxKind.QuestionQuestionToken)
            return a;
        const b = this.value(e.right);
        if (b === undefined)
            return undefined;
        if (op === ts.SyntaxKind.PlusToken)
            return typeof a === "number" && typeof b === "number" ? a + b : typeof a === "string" || typeof b === "string" ? `${a}${b}` : undefined;
        if (op === ts.SyntaxKind.EqualsEqualsEqualsToken)
            return a === b;
        if (op === ts.SyntaxKind.ExclamationEqualsEqualsToken)
            return a !== b;
        if (typeof a !== "number" || typeof b !== "number")
            return undefined;
        switch (op) {
            case ts.SyntaxKind.MinusToken: return a - b;
            case ts.SyntaxKind.AsteriskToken: return a * b;
            case ts.SyntaxKind.SlashToken: return a / b;
            case ts.SyntaxKind.PercentToken: return a % b;
            case ts.SyntaxKind.AsteriskAsteriskToken: return a ** b;
            case ts.SyntaxKind.LessThanLessThanToken: return a << b;
            case ts.SyntaxKind.GreaterThanGreaterThanToken: return a >> b;
            case ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken: return a >>> b;
            case ts.SyntaxKind.BarToken: return a | b;
            case ts.SyntaxKind.AmpersandToken: return a & b;
            case ts.SyntaxKind.CaretToken: return a ^ b;
            case ts.SyntaxKind.LessThanToken: return a < b;
            case ts.SyntaxKind.LessThanEqualsToken: return a <= b;
            case ts.SyntaxKind.GreaterThanToken: return a > b;
            case ts.SyntaxKind.GreaterThanEqualsToken: return a >= b;
        }
        return undefined;
    }
    isMath(e) {
        return ts.isIdentifier(e) && e.text === "Math" && !!this.checker.getSymbolAtLocation(e)?.declarations?.every(d => d.getSourceFile().isDeclarationFile);
    }
    /**
     * What the constant or the part of one that `e` names is written as: `20` for CONST.ship.size. Undefined where `e` names none, or one
     * that a line changes in the `parts` that are read of it.
     */
    read(e, parts) {
        const constant = this.named(e);
        if (constant)
            return this.changed(constant, parts) ? undefined : constant.start;
        if (!ts.isPropertyAccessExpression(e) && !ts.isElementAccessExpression(e))
            return undefined;
        const key = ts.isPropertyAccessExpression(e) ? e.name.text : this.value(e.argumentExpression);
        const of = key === undefined || typeof key === "boolean" ? undefined : this.literal(e.expression, parts.map(p => [typeof key === "string" ? key : null, ...p]));
        return of && this.member(of, key, parts);
    }
    /**
     * What is read of `e` where it's written: ["ship", "size"] of CONFIG in `CONFIG.ship.size`, a list's place as null, each name of
     * `const { speed, lives } = RULES`, and [] where it's all of it, as for a method's call.
     */
    parts(e) {
        const at = [], names = (name) => !ts.isObjectBindingPattern(name) || name.elements.some(b => b.dotDotDotToken) ? ALL
            : name.elements.flatMap(b => names(b.name).map(to => [keyOf(b.propertyName ?? b.name), ...to]));
        for (;;) {
            e = outer(e);
            const up = e.parent;
            if (!(ts.isPropertyAccessExpression(up) || ts.isElementAccessExpression(up)) || up.expression !== e || ts.isCallExpression(up.parent) && up.parent.expression === up) {
                return ts.isVariableDeclaration(up) && up.initializer === e ? names(up.name).map(to => [...at, ...to]) : [at];
            }
            at.push(stepOf(up));
            e = up;
        }
    }
    /** The constant that `e` names or is a part of, and the way to `e` from there: CONST of `CONST.ship.size`. */
    rooted(e) {
        const at = [];
        for (e = bare(e);; e = bare(e.expression)) {
            const constant = this.named(e);
            if (constant)
                return { constant, at };
            if (!ts.isPropertyAccessExpression(e) && !ts.isElementAccessExpression(e))
                return null;
            at.unshift(stepOf(e));
        }
    }
    root(e) {
        return this.rooted(e)?.constant ?? null;
    }
    /** ...that has the object `e` gives, by a search or by a variable's name too: `LEVELS.find(l => l.hp > 1)`, `level` of `for (const level of LEVELS)`. */
    source(e) {
        const seen = new Set();
        let at = [];
        for (e = bare(e); !seen.has(e); e = bare(e)) {
            seen.add(e);
            const root = this.rooted(e);
            if (root)
                return { constant: root.constant, at: [...root.at, ...at] };
            if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e))
                [e, at] = [e.expression, [stepOf(e), ...at]];
            else if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && /^(?:find|findLast|at)$/.test(e.expression.name.text))
                [e, at] = [e.expression.expression, [null, ...at]];
            else {
                let made = ts.isIdentifier(e) ? this.checker.getSymbolAtLocation(e)?.valueDeclaration : undefined;
                for (; made && ts.isBindingElement(made); made = made.parent.parent)
                    at = [ts.isArrayBindingPattern(made.parent) ? null : keyOf(made.propertyName ?? made.name), ...at];
                if (!made || !ts.isVariableDeclaration(made) || !(ts.getCombinedNodeFlags(made) & ts.NodeFlags.Const))
                    return null;
                const loop = made.parent.parent, from = ts.isForOfStatement(loop) ? loop.expression : made.initializer;
                if (!from)
                    return null;
                if (ts.isForOfStatement(loop))
                    at = [null, ...at];
                e = from;
            }
        }
        return null;
    }
    /** `e` itself, or what the constant it names is written as, through every name on the way. */
    follow(e, parts = this.parts(e)) {
        const seen = new Set();
        for (e = bare(e); !seen.has(e);) {
            seen.add(e);
            const next = this.read(e, parts) ?? this.frozen(e);
            if (!next)
                return e;
            e = bare(next);
        }
        return e;
    }
    /** `{ ... }` of `Object.freeze({ ... })`. */
    frozen(e) {
        return ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === "freeze" && e.expression.expression.getText() === "Object" ? e.arguments[0] : undefined;
    }
    /** The list or the object that `e` is or names. */
    literal(e, parts) {
        const at = this.follow(e, parts);
        return ts.isArrayLiteralExpression(at) || ts.isObjectLiteralExpression(at) ? at : undefined;
    }
    /** The items of a list, those of `...OTHER` too, of which `parts` are read. Undefined where some aren't known. */
    items(list, parts = ALL) {
        const items = [];
        for (const e of list.elements) {
            if (ts.isOmittedExpression(e))
                return undefined;
            if (!ts.isSpreadElement(e)) {
                items.push(e);
                continue;
            }
            const of = this.literal(e.expression, parts), more = of && ts.isArrayLiteralExpression(of) ? this.items(of, parts) : undefined;
            if (!more)
                return undefined;
            items.push(...more);
        }
        return items;
    }
    /** What each name of an object is, those of `...BASE` too, the last of a name's. Undefined where some aren't known. */
    fields(object, parts = ALL) {
        const fields = new Map();
        for (const p of object.properties) {
            if (ts.isSpreadAssignment(p)) {
                const of = this.literal(p.expression, parts), more = of && ts.isObjectLiteralExpression(of) ? this.fields(of, parts) : undefined;
                if (!more)
                    return undefined;
                for (const [name, value] of more)
                    fields.set(name, value);
                continue;
            }
            const name = ts.isComputedPropertyName(p.name) ? this.value(p.name.expression) : ts.isPrivateIdentifier(p.name) ? undefined : p.name.text;
            // (What a method does is its own, but for one that may change the object by `this`)
            if (ts.isMethodDeclaration(p) && name !== undefined && !saysThis(p)) {
                fields.delete(`${name}`);
                continue;
            }
            if (name === undefined || !ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p))
                return undefined;
            fields.set(`${name}`, ts.isPropertyAssignment(p) ? p.initializer : p.name);
        }
        return fields;
    }
    member(of, key, parts) {
        if (ts.isArrayLiteralExpression(of))
            return typeof key === "number" ? this.items(of, parts.map(p => [null, ...p]))?.[key] : undefined;
        return this.fields(of, parts.map(p => [`${key}`, ...p]))?.get(`${key}`);
    }
    /**
     * Whether a line changes one of these `parts` of `constant`, or what is in one. `everywhere`: by what the match's own code puts it in
     * too, which `Sharing` asks of where it's put there. Where not even that changes it, the match's copy is as good as the one TypeScript has.
     */
    changed(constant, parts, everywhere = false) {
        if (!parts.length)
            return false;
        const { symbol, node } = constant, changes = everywhere ? this.anywhere : this.changes;
        let found = changes.get(symbol);
        if (!found) {
            changes.set(symbol, []);
            const holds = this.follows.holds(this.checker.getTypeOfSymbol(symbol)), fixed = ts.isExportAssignment(node)
                || ts.isPropertyDeclaration(node) && (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Readonly) !== 0 || (ts.getCombinedNodeFlags(node) & ts.NodeFlags.Const) !== 0;
            changes.set(symbol, found = !holds && fixed ? [] : this.follows.of(symbol, everywhere));
        }
        return found.some(change => parts.some(read => isOf(change, read)));
    }
    /** ...of the constant that `e` is or is a part of, in what is read of it there. */
    isChanged(e) {
        const root = this.rooted(e);
        return !!root && this.changed(root.constant, this.parts(e).map(to => [...root.at, ...to]));
    }
    /** The match has what `e` reads of constants, as it's written: `parts` of the one that `e` is, or each that it names. */
    use(e, parts) {
        const constant = this.named(e);
        if (!constant)
            return void ts.forEachChild(e, n => { if (!ts.isTypeNode(n))
                this.use(n, parts); });
        if (!ts.isPropertyDeclaration(constant.node) && !this.follows.holds(this.checker.getTypeOfSymbol(constant.symbol)))
            return;
        const reads = this.reads.get(constant) ?? new Map();
        this.reads.set(constant, reads);
        for (const at of this.parts(e).flatMap(at => (parts ?? ALL).map(to => [...at, ...to])))
            reads.set(JSON.stringify(at), at);
    }
}
//# sourceMappingURL=outside.js.map