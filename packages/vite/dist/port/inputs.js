// What a class of the match's reads of this machine's devices: a `Keys` that listens to the page's keydown, Phaser's cursors, or a
// record of keys that a listener of the page's writes. In a match that's an Input, which each player sends, and nothing else says so
// where the class has it: each line that reads a key would be looked into by itself.
import ts from "@typescript/typescript6";
import { engineBase } from "./units.js";
const KEYBOARD = "keyboard", MOUSE = "mouse", TOUCH = "touch screen", GAMEPAD = "gamepad";
const EVENTS = [[/^(?:on)?key(?:down|up|press)$/, KEYBOARD], [/^(?:on)?gamepad/, GAMEPAD], [/^(?:on)?(?:mouse|pointer|wheel|click|dblclick|contextmenu)/, MOUSE], [/^(?:on)?touch/, TOUCH]];
/** Phaser's own, by their names. */
const PHASER = [[/^(?:CursorKeys|Key|KeyCombo|KeyboardPlugin|KeyboardManager)$/, KEYBOARD], [/^Gamepad(?:Plugin)?$/, GAMEPAD], [/^(?:Pointer|MouseManager)$/, MOUSE], [/^(?:InputPlugin|InputManager)$/, "devices"]];
/** A class that shows things listens to a device for the page's sake. */
const SHOWS = /camera|hud|\bui\b|menu|render|scene|screen|^app$|^game$|world|level/i;
const deviceOf = (event) => EVENTS.find(([is]) => is.test(event))?.[1] ?? null;
export class Inputs {
    checker;
    calls;
    classes = new Map();
    /** The variables and fields that a listener writes, with what it listens to. */
    written;
    constructor(checker, calls) {
        this.checker = checker;
        this.calls = calls;
    }
    /** What the field or the parameter `node` has of a device. */
    of(node) {
        if (!ts.isIdentifier(node.name))
            return null;
        const type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(node)), cls = type.getSymbol()?.declarations?.find(ts.isClassLike);
        if (cls && !cls.getSourceFile().isDeclarationFile) {
            const is = this.reads(cls);
            return is ? { name: cls.name?.text ?? node.name.text, is, by: cls } : null;
        }
        const own = this.checker.getSymbolAtLocation(node.name), is = own && this.listened().get(own) || this.phasers(type) || (type.flags & ts.TypeFlags.Object ? this.from(own, new Set()) : type.flags & ts.TypeFlags.Any ? this.asked(own) : null);
        return is ? { name: node.name.text, is, by: null } : null;
    }
    /** The names of `node` that are variables of the page's which a listener writes, each where it's first read. */
    readIn(node) {
        const names = new Set([...this.listened().keys()].map(s => s.name)), all = new Map();
        const look = (n) => {
            if (ts.isIdentifier(n) && names.has(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) {
                const symbol = this.symbolOf(n), is = symbol && this.listened().get(symbol);
                if (is && !all.has(symbol) && symbol.valueDeclaration && ts.isVariableDeclaration(symbol.valueDeclaration))
                    all.set(symbol, { at: n, device: { name: n.text, is, by: null } });
            }
            ts.forEachChild(n, look);
        };
        if (names.size)
            look(node);
        return [...all.values()];
    }
    /** The device that `cls`, or a class above it, listens to. */
    reads(cls) {
        const kept = this.classes.get(cls);
        if (kept !== undefined)
            return kept;
        this.classes.set(cls, null);
        const found = new Set(), look = (n) => {
            const is = this.listens(n)?.is;
            if (is)
                found.add(is);
            ts.forEachChild(n, look);
        };
        if (!SHOWS.test(cls.name?.text ?? "") && !engineBase(this.checker, cls))
            for (const m of cls.members)
                look(m);
        const base = cls.heritageClauses?.find(c => c.token === ts.SyntaxKind.ExtendsKeyword)?.types[0], above = base && this.checker.getTypeAtLocation(base).getSymbol()?.declarations?.find(ts.isClassLike);
        const is = [KEYBOARD, GAMEPAD, MOUSE, TOUCH].find(one => found.has(one)) ?? (above && !above.getSourceFile().isDeclarationFile ? this.reads(above) : null);
        this.classes.set(cls, is);
        return is;
    }
    /** `addEventListener("keydown", on)`, `window.onkeydown = on` and `navigator.getGamepads()`: what is listened to, and by what. */
    listens(n) {
        if (ts.isCallExpression(n)) {
            const name = (ts.isPropertyAccessExpression(n.expression) ? n.expression.name : n.expression).getText(), [event, on] = n.arguments;
            if (name === "getGamepads")
                return { is: GAMEPAD, on: null };
            const is = name === "addEventListener" && event && ts.isStringLiteralLike(event) ? deviceOf(event.text) : null;
            return is ? { is, on: on ?? null } : null;
        }
        if (!ts.isBinaryExpression(n) || n.operatorToken.kind !== ts.SyntaxKind.EqualsToken || !ts.isPropertyAccessExpression(n.left))
            return null;
        const is = /^on/.test(n.left.name.text) ? deviceOf(n.left.name.text) : null;
        return is ? { is, on: n.right } : null;
    }
    /** What of Phaser's own `type` is, or has in it: `{ jump: Key }`. */
    phasers(type, inside = true) {
        for (const symbol of [type.aliasSymbol, type.getSymbol()]) {
            const is = symbol?.declarations?.some(d => /[\\/]phaser[\\/]/.test(d.getSourceFile().fileName)) && PHASER.find(([name]) => name.test(symbol.name));
            if (is)
                return is[1];
        }
        if (!inside || type.flags & ts.TypeFlags.Union)
            return null;
        const own = [...type.aliasTypeArguments ?? [], ...type.getSymbol()?.name === "__type" || type.getSymbol()?.name === "__object" ? type.getProperties().slice(0, 8).map(p => this.checker.getTypeOfSymbol(p)) : []];
        for (const one of own) {
            const is = this.phasers(one, false);
            if (is)
                return is;
        }
        return null;
    }
    /** Phaser's own that lines put in `symbol`, a field of no type: `private cursors: any`, with `this.scene.input.keyboard.createCursorKeys()` in it. */
    asked(symbol) {
        for (const put of symbol ? this.calls.puts(symbol) : []) {
            const e = put?.by, on = e && ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) ? e.expression.expression : undefined;
            const is = e && (this.phasers(this.checker.getTypeAtLocation(e)) ?? (on && this.phasers(this.checker.getNonNullableType(this.checker.getTypeAtLocation(on)))));
            if (is)
                return is;
        }
        return null;
    }
    /** The device of what `symbol` is given: itself, or what its calls hand it and its lines put in it. */
    from(symbol, seen) {
        if (!symbol || seen.has(symbol))
            return null;
        seen.add(symbol);
        const is = this.listened().get(symbol), made = symbol.valueDeclaration;
        if (is)
            return is;
        const given = this.calls.puts(symbol).map(put => put?.by);
        if (made && (ts.isPropertyDeclaration(made) || ts.isVariableDeclaration(made)))
            given.push(made.initializer);
        if (made && ts.isParameter(made)) {
            const f = made.parent, i = f.parameters.indexOf(made);
            const calls = ts.isConstructorDeclaration(f) ? this.calls.made(f.parent) : this.calls.of(f);
            given.push(...calls.map(call => call.arguments?.[i]));
        }
        for (let e of given) {
            while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e)))
                e = e.expression;
            if (!e || !ts.isIdentifier(e) && !ts.isPropertyAccessExpression(e))
                continue;
            const found = this.from(this.symbolOf(ts.isIdentifier(e) ? e : e.name), seen);
            if (found)
                return found;
        }
        return null;
    }
    listened() {
        if (this.written)
            return this.written;
        const all = this.written = new Map();
        const names = ["addEventListener", "onkeydown", "onkeyup", "onmousemove", "onmousedown", "onmouseup", "onpointerdown", "onpointermove", "onpointerup"];
        for (const at of names.flatMap(name => this.calls.named(name))) {
            const e = ts.isPropertyAccessExpression(at.parent) ? at.parent : at, heard = this.listens(e.parent), on = heard?.on;
            if (!on)
                continue;
            const f = ts.isFunctionLike(on) ? on : this.functionOf(on);
            if (f)
                this.writes(f, heard.is, all, 2);
        }
        return all;
    }
    /** Puts in `all` what `f` writes of its event, and what the functions that it hands it to do. What it does for it, `this.jump()`, is the game's. */
    writes(f, is, all, deep) {
        const given = new Set(f.parameters.flatMap(p => ts.isIdentifier(p.name) ? [p.name.text] : ts.isObjectBindingPattern(p.name) ? p.name.elements.map(e => e.name.getText()) : []));
        const isEvents = (n) => ts.isIdentifier(n) && given.has(n.text) || n.kind === ts.SyntaxKind.TrueKeyword || n.kind === ts.SyntaxKind.FalseKeyword || !!ts.forEachChild(n, isEvents);
        const put = (e) => {
            while (ts.isElementAccessExpression(e) || ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isPropertyAccessExpression(e) && !this.isThis(e.expression))
                e = e.expression;
            const symbol = this.symbolOf(ts.isPropertyAccessExpression(e) ? e.name : e);
            if (symbol && !all.has(symbol))
                all.set(symbol, is);
        };
        const look = (n) => {
            if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && isEvents(n))
                put(n.left);
            if (ts.isDeleteExpression(n) && isEvents(n))
                put(n.expression);
            if (ts.isCallExpression(n) && n.arguments.some(isEvents)) {
                if (ts.isPropertyAccessExpression(n.expression) && /^(?:add|delete|set)$/.test(n.expression.name.text))
                    put(n.expression.expression);
                const called = deep > 0 ? this.functionOf(n.expression) : undefined;
                if (called)
                    this.writes(called, is, all, deep - 1);
            }
            ts.forEachChild(n, look);
        };
        if (f.body)
            look(f.body);
    }
    isThis(e) {
        return e.kind === ts.SyntaxKind.ThisKeyword;
    }
    /** The project's function that `e` names. */
    functionOf(e) {
        if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === "bind")
            e = e.expression.expression;
        const made = (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e) ? this.symbolOf(ts.isIdentifier(e) ? e : e.name) : undefined)?.valueDeclaration;
        if (!made || made.getSourceFile().isDeclarationFile)
            return undefined;
        const f = (ts.isVariableDeclaration(made) || ts.isPropertyDeclaration(made)) && made.initializer ? made.initializer : made;
        return ts.isFunctionLike(f) ? f : undefined;
    }
    symbolOf(n) {
        const symbol = this.checker.getSymbolAtLocation(n);
        return symbol && symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol;
    }
}
//# sourceMappingURL=inputs.js.map