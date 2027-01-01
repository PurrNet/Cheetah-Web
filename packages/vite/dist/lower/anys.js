// What to say of an `any`, which the match can't hold: `length has the type any. Write length: i32.` where all that the code
// gives it is of one type, and `Give it one.` where it isn't. The type is said and never taken: one that came of every line that
// gives the field something would change with a line elsewhere, and what is wrong then would be said far from there.
import ts from "@typescript/typescript6";
import { listed } from "./literals.js";
import { returnsOf } from "./sharing.js";
import { Whole } from "./whole.js";
const SETS = new Set([ts.SyntaxKind.EqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken, ts.SyntaxKind.BarBarEqualsToken]);
const ADDS = new Set(["push", "unshift"]);
export class Anys {
    checker;
    sources;
    /** What each variable, parameter and field is given, and the calls of each name: found once, when the first `any` is refused. */
    found = null;
    /** ...and those of a name by what they call. */
    calledBy = new Map();
    whole;
    constructor(checker, sources) {
        this.checker = checker;
        this.sources = sources;
        this.whole = new Whole(checker);
    }
    /** What to say of `node`, an `any` or an `unknown`, and what to write in its place where that is known. */
    said(node) {
        const isIn = (up) => ts.isParenthesizedTypeNode(up) || ts.isTypeNode(up) && listed(up) === node;
        let at = node;
        while (isIn(at.parent))
            at = at.parent;
        const made = at.parent, written = textOf(at);
        if (made.type !== at || !made.name) {
            while (ts.isTypeNode(at.parent) || ts.isNewExpression(at.parent))
                at = at.parent;
            if (at === node)
                at = at.parent; // [key: string]: any
            return { message: `${textOf(at)} holds ${node.getText()}. Write a type in its place.` };
        }
        const name = made.name.getText(), isRun = ts.isFunctionLike(made), all = isRun ? returnsOf(made).map(value => ({ value, of: "value" })) : this.givenTo(made);
        const isList = listed(at) === node, one = all && this.oneOf(isList ? all.flatMap(g => this.itemsOf(g)) : all, node);
        const said = one && made.questionToken ? one.replace(" | undefined", "") : one;
        const as = said && isList && said.includes(" | ") ? `(${said})` : said, whole = as && written.replace(node.getText(), as);
        return { message: isRun ? `${name} gives ${written}. Write what it gives${whole ? `: ${whole}` : ""}.`
                : `${name} has the type ${written}. ${whole ? `Write ${name}: ${whole}.` : "Give it one."}`, ...as ? { as } : {} };
    }
    /** All that `made` is given, by its start, by each line that sets it and by each call: null where that isn't known. */
    givenTo(made) {
        const { given } = this.look(), all = [];
        const start = made.initializer;
        if (start)
            all.push({ value: start, of: "value" });
        const symbols = ts.isParameter(made) && ts.isIdentifier(made.name) && ts.isParameterPropertyDeclaration(made, made.parent)
            ? this.checker.getSymbolsOfParameterPropertyDeclaration(made, made.name.text) : [this.checker.getSymbolAtLocation(made.name)];
        for (const symbol of symbols)
            all.push(...symbol && given.get(symbol) || []);
        if (!ts.isParameter(made))
            return all;
        const place = made.parent.parameters.indexOf(made);
        for (const { arguments: args = [] } of this.callsOf(made.parent)) {
            if (args.slice(0, place + 1).some(ts.isSpreadElement))
                return null;
            const value = args[place];
            if (value)
                all.push({ value, of: "value" });
        }
        return all;
    }
    /** The calls that run `runs`. */
    callsOf(runs) {
        const names = ts.isConstructorDeclaration(runs) ? [runs.parent.name?.text, "super"] : [(runs.name ?? runs.parent.name)?.getText()];
        return names.flatMap(name => {
            if (!name)
                return [];
            let by = this.calledBy.get(name);
            if (!by) {
                this.calledBy.set(name, by = new Map());
                for (const call of this.look().calls.get(name) ?? []) {
                    const made = this.checker.getResolvedSignature(call)?.declaration;
                    if (made)
                        by.set(made, [...by.get(made) ?? [], call]);
                }
            }
            return by.get(runs) ?? [];
        });
    }
    look() {
        if (this.found)
            return this.found;
        const given = new Map(), calls = new Map(), { checker } = this;
        const put = (symbol, value, of) => {
            const had = symbol && given.get(symbol);
            if (had)
                had.push({ value, of });
            else if (symbol)
                given.set(symbol, [{ value, of }]);
        };
        const at = (e) => ts.isIdentifier(e) ? checker.getSymbolAtLocation(e) : ts.isPropertyAccessExpression(e) ? checker.getSymbolAtLocation(e.name) : undefined;
        const visit = (n) => {
            if (ts.isBinaryExpression(n) && SETS.has(n.operatorToken.kind)) {
                if (ts.isElementAccessExpression(n.left))
                    put(at(n.left.expression), n.right, "item");
                else
                    put(at(n.left), n.right, "value");
            }
            else if (ts.isPropertyAssignment(n) || ts.isShorthandPropertyAssignment(n)) {
                const of = checker.getContextualType(n.parent)?.getProperty(n.name.getText());
                put(of, ts.isPropertyAssignment(n) ? n.initializer : n.name, "value");
            }
            else if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
                const called = n.expression, name = ts.isPropertyAccessExpression(called) ? called.name.text : ts.isIdentifier(called) ? called.text : called.kind === ts.SyntaxKind.SuperKeyword ? "super" : "";
                const had = calls.get(name);
                if (had)
                    had.push(n);
                else
                    calls.set(name, [n]);
                if (ADDS.has(name) && ts.isPropertyAccessExpression(called))
                    for (const e of n.arguments ?? [])
                        put(at(called.expression), ts.isSpreadElement(e) ? e.expression : e, ts.isSpreadElement(e) ? "list" : "item");
            }
            ts.forEachChild(n, visit);
        };
        this.sources.forEach(visit);
        return this.found = { given, calls };
    }
    /** The items of what a list is given: `[a, ...more]` gives it a and each of more. */
    itemsOf({ value, of }) {
        if (of !== "value")
            return [{ value, of }];
        while (ts.isParenthesizedExpression(value))
            value = value.expression;
        if (!ts.isArrayLiteralExpression(value))
            return [{ value, of: "list" }];
        return value.elements.map(e => ts.isSpreadElement(e) ? { value: e.expression, of: "list" } : { value: e, of: "item" });
    }
    /** The one type of all of `given`, as the code would write it at `at`: null where they have several, or one that has no name. */
    oneOf(given, at) {
        const names = new Set(), nones = new Set();
        let isWhole = true;
        for (const { value, of } of given.flatMap(eachOf)) {
            const whole = this.checker.getTypeAtLocation(value), type = of === "list" ? this.checker.getIndexTypeOfType(whole, ts.IndexKind.Number) : whole;
            if (!type)
                return null;
            for (const one of type.isUnion() ? type.types : [type]) {
                if (one.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined)) {
                    nones.add(one.flags & ts.TypeFlags.Null ? "null" : "undefined");
                    continue;
                }
                const name = this.nameOf(one, at);
                if (!name)
                    return null;
                names.add(name);
                if (name === "number")
                    isWhole &&= of === "list" ? this.whole.list(value) : this.whole.number(value);
                if (name === "number[]")
                    isWhole &&= this.whole.list(value);
            }
        }
        const [name] = names;
        return !name || names.size > 1 ? null : [isWhole ? name.replace(/^number\b/, "i32") : name, ...nones].join(" | ");
    }
    /** What the code calls `type`. */
    nameOf(type, at) {
        const { checker } = this;
        if (type.flags & ts.TypeFlags.TypeParameter)
            type = checker.getBaseConstraintOfType(type) ?? type; // (`this`)
        if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never | ts.TypeFlags.Void | ts.TypeFlags.TypeParameter))
            return null;
        if (type.flags & ts.TypeFlags.EnumLike)
            return checker.typeToString(checker.getBaseTypeOfLiteralType(type), at);
        if (type.flags & ts.TypeFlags.NumberLike)
            return "number";
        if (type.flags & ts.TypeFlags.StringLike)
            return "string";
        if (type.flags & ts.TypeFlags.BooleanLike)
            return "boolean";
        if (checker.isArrayType(type)) {
            const of = this.nameOf(checker.getTypeArguments(type)[0], at);
            return of && `${of}[]`;
        }
        const symbol = type.aliasSymbol ?? type.getSymbol(); // (Object_n_gap is one that objects.ts made)
        if (!symbol || symbol.name.startsWith("Object_") || !(symbol.flags & (ts.SymbolFlags.Class | ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias)))
            return null;
        const name = checker.typeToString(type, at, ts.TypeFormatFlags.NoTruncation), made = symbol.declarations?.[0];
        // (Object3D<Object3DEventMap>, which is written Object3D)
        return made?.typeParameters?.every(p => p.default) ? name.replace(/<.*>$/, "") : name;
    }
}
/** `up ? 1 : undefined` gives either. */
function eachOf(given) {
    let { value } = given;
    while (ts.isParenthesizedExpression(value))
        value = value.expression;
    return ts.isConditionalExpression(value) ? [value.whenTrue, value.whenFalse].flatMap(value => eachOf({ ...given, value })) : [given];
}
function textOf(node) {
    const text = node.getText().replace(/\s+/g, " ");
    return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}
//# sourceMappingURL=anys.js.map