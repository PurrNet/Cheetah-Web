// What a page's call hands a tick: how long it was since the last one, or what the time is, and in seconds or in milliseconds.
// Three.js's clock gives seconds, Phaser, requestAnimationFrame and performance.now() give milliseconds, and PixiJS's deltaTime
// counts frames of a sixtieth of a second, however many there are. A tick written with
// the wrong one runs a thousand times too slow or too fast and nothing says so, so it's followed from the call to where the
// value comes from. What can't be followed is null, and so is what two calls give in two ways.
import ts from "@typescript/typescript6";
import { memberDeclaration } from "./calls.js";
const STEP_S = { of: "step", in: "s" }, STEP_MS = { of: "step", in: "ms" }, NOW_S = { of: "now", in: "s" }, NOW_MS = { of: "now", in: "ms" }, STEP_FRAMES = { of: "step", in: "frames" };
/** What engines and the browser give, by the name of what has it and its own. */
const GIVEN = {
    "Clock.getDelta": STEP_S, "Timer.getDelta": STEP_S, "Clock.getElapsedTime": NOW_S, "Clock.elapsedTime": NOW_S, "Timer.getElapsed": NOW_S, // Three.js
    "TimeStep.delta": STEP_MS, "TimeStep.rawDelta": STEP_MS, "TimeStep.time": NOW_MS, "TimeStep.now": NOW_MS, "Clock.now": NOW_MS, // Phaser
    "Ticker.deltaMS": STEP_MS, "Ticker.elapsedMS": STEP_MS, "Ticker.lastTime": NOW_MS, "Ticker.deltaTime": STEP_FRAMES, // PixiJS
    "Engine.getDeltaTime": STEP_MS, "AbstractEngine.getDeltaTime": STEP_MS, "Scene.deltaTime": STEP_MS, "Scene.getAnimationRatio": STEP_FRAMES, // Babylon.js
    "Performance.now": NOW_MS, "DateConstructor.now": NOW_MS,
};
/** What a function given to one of these is called with, each in order. */
const HANDS = { requestAnimationFrame: [NOW_MS], setAnimationLoop: [NOW_MS], useFrame: [null, STEP_S] };
/** Phaser's events of a frame. */
const FRAMES = /^["'`]?(?:(?:pre|post)?update|(?:\w+\.)*(?:PRE_|POST_)?UPDATE)["'`]?$/;
function bare(e) {
    while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e))
        e = e.expression;
    return e;
}
const same = (a, b) => !!a && !!b && a.of === b.of && a.in === b.in;
export class Units {
    checker;
    calls;
    /** What is being followed. */
    going = new Set();
    known = new Map();
    constructor(checker, calls) {
        this.checker = checker;
        this.calls = calls;
    }
    /** What the calls of `methods`, a tick and those that override it, hand their parameter `index`. Null where nothing calls them, or a call hands them something else. */
    ticks(methods, index) {
        return this.parameter(methods, index) ?? null;
    }
    /** What `e` is, where that is known. */
    is(e) {
        return this.of(e) ?? null;
    }
    parameter(methods, index) {
        const all = [], calls = new Set(methods.flatMap(m => [...this.calls.of(m)]));
        for (const method of methods) {
            const own = this.engines(method, index);
            if (own)
                return own;
            for (const use of this.calls.handed(method))
                all.push(this.handed(use, index));
        }
        for (const call of calls) {
            if (isSupers(call))
                continue; // (Which hands on what it got)
            const given = call.arguments[index], otherwise = methods[0].parameters[index]?.initializer;
            all.push(given ? ts.isSpreadElement(given) ? null : this.of(given) : otherwise ? this.of(otherwise) : null);
        }
        return agreed(all);
    }
    /** What a method of a class that extends an engine's own is called with by the engine. */
    engines(method, index) {
        if (!ts.isMethodDeclaration(method) || !ts.isClassLike(method.parent))
            return null;
        const name = method.name.getText(), base = engineBase(this.checker, method.parent);
        if (!base?.startsWith("Phaser."))
            return null;
        return name === "update" && base === "Phaser.Scene" || name === "preUpdate" ? [NOW_MS, STEP_MS][index] ?? null : null;
    }
    /** What is called with a function that the argument `use` names: `requestAnimationFrame(this.loop)`, `this.events.on("update", this.step, this)`. */
    handed(use, index) {
        let at = use;
        if (ts.isPropertyAccessExpression(at.parent) && at.parent.name.text === "bind" && ts.isCallExpression(at.parent.parent))
            at = at.parent.parent;
        while (ts.isParenthesizedExpression(at.parent) || ts.isNonNullExpression(at.parent))
            at = at.parent;
        const call = at.parent;
        if (!ts.isCallExpression(call) || !call.arguments.includes(at))
            return null;
        const on = bare(call.expression), name = ts.isPropertyAccessExpression(on) ? on.name.text : on.getText();
        if (HANDS[name])
            return HANDS[name][index] ?? null;
        if ((name === "on" || name === "addListener") && call.arguments.length > 1 && FRAMES.test(call.arguments[0].getText())) {
            const from = this.checker.getResolvedSignature(call)?.declaration?.getSourceFile().fileName ?? "";
            if (/phaser|eventemitter3/i.test(from))
                return [NOW_MS, STEP_MS][index] ?? null;
        }
        return null;
    }
    /** What `e` is. */
    of(e) {
        e = bare(e);
        if (this.known.has(e))
            return this.known.get(e);
        if (this.going.has(e))
            return undefined;
        this.going.add(e);
        const is = this.isConstant(e) ? undefined : this.read(e);
        this.going.delete(e);
        if (!this.going.size)
            this.known.set(e, is);
        return is;
    }
    /** Whether `e` is made of numbers as written alone, and of a loop's count: `2.3 - i * 0.05`. */
    isConstant(e) {
        e = bare(e);
        if (ts.isBinaryExpression(e))
            return !isRate(e, this.checker) && e.operatorToken.kind !== ts.SyntaxKind.EqualsToken && this.isConstant(e.left) && this.isConstant(e.right);
        if (ts.isPrefixUnaryExpression(e))
            return this.isConstant(e.operand);
        const made = ts.isIdentifier(e) ? named(this.checker, e)?.valueDeclaration : undefined;
        if (!made || !ts.isVariableDeclaration(made) || !made.initializer)
            return ts.isNumericLiteral(e);
        return (!!(ts.getCombinedNodeFlags(made) & ts.NodeFlags.Const) || ts.isForStatement(made.parent.parent)) && this.isConstant(made.initializer);
    }
    read(e) {
        if (ts.isBinaryExpression(e))
            return this.binary(e);
        if (ts.isConditionalExpression(e))
            return agreed([this.of(e.whenTrue), this.of(e.whenFalse)]);
        if (ts.isCallExpression(e))
            return this.call(e);
        if (ts.isPropertyAccessExpression(e)) {
            const own = this.given(e);
            return own ?? this.stored(named(this.checker, e.name));
        }
        return ts.isIdentifier(e) ? this.stored(named(this.checker, e)) : null;
    }
    binary(e) {
        const op = e.operatorToken.kind, [a, b] = [e.left, e.right].map(x => number(x, this.checker));
        if (op === ts.SyntaxKind.SlashToken) {
            if (isRate(e, this.checker))
                return a === 1 ? STEP_S : STEP_MS;
            return b === 1000 ? turned(this.of(e.left), "ms") : null;
        }
        if (op === ts.SyntaxKind.AsteriskToken) {
            const by = a ?? b, of = a === null ? e.left : e.right;
            return by === 0.001 ? turned(this.of(of), "ms") : by === 1000 ? turned(this.of(of), "s") : null;
        }
        if (op === ts.SyntaxKind.MinusToken) {
            const from = this.of(e.left), last = this.of(e.right);
            if (from === undefined)
                return undefined;
            if (from?.of === "now" && same(from, last))
                return { of: "step", in: from.in };
            return from?.of === "now" && !last ? from : null; // (time - startTime is a time too)
        }
        if (op === ts.SyntaxKind.PlusToken) { // (this.updated + this.drawn, and now + 500)
            const [x, y] = [this.of(e.left), this.of(e.right)], now = [x, y].find(t => t?.of === "now"), step = [x, y].find(t => t?.of === "step");
            return now ? !step || step.in === now.in ? now : null : same(x, y) ? x : null;
        }
        if (op === ts.SyntaxKind.EqualsToken)
            return this.of(e.right);
        // (dt ?? 0.016)
        if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken)
            return agreed([this.of(e.left), this.of(e.right)]);
        return null;
    }
    call(e) {
        const on = bare(e.expression);
        if (ts.isPropertyAccessExpression(on)) {
            // Math.min(dt, 0.1), THREE.MathUtils.clamp(dt, 0, 0.1)
            if (/^(?:Math\.(?:min|max)|(?:\w+\.)*MathUtils\.clamp|Phaser\.Math\.Clamp)$/.test(on.getText()))
                return agreed(e.arguments.map(x => this.of(x)));
            const own = this.given(on);
            if (own)
                return own;
        }
        const declaration = this.checker.getResolvedSignature(e)?.declaration;
        if (!declaration || !ts.isFunctionLike(declaration) || !("body" in declaration) || !declaration.body)
            return null;
        if (!ts.isBlock(declaration.body))
            return this.of(declaration.body);
        const gives = [];
        const look = (n) => {
            if (ts.isFunctionLike(n))
                return;
            if (ts.isReturnStatement(n))
                gives.push(n.expression ? this.of(n.expression) : null);
            ts.forEachChild(n, look);
        };
        ts.forEachChild(declaration.body, look);
        return agreed(gives);
    }
    /** `this.clock.getDelta`, where the engine or the browser says what it gives. */
    given(on) {
        const declaration = memberDeclaration(this.checker, on);
        const of = declaration?.parent;
        if (!declaration?.getSourceFile().isDeclarationFile || !of || !(ts.isClassLike(of) || ts.isInterfaceDeclaration(of)) || !of.name)
            return null;
        return GIVEN[`${of.name.text}.${on.name.text}`] ?? null;
    }
    /** What `time = now` and `time += dt` make of it. */
    put(put) {
        const by = put && this.of(put.by);
        if (put?.op === ts.SyntaxKind.EqualsToken)
            return by;
        if (put?.op === ts.SyntaxKind.PlusEqualsToken && by?.of === "step")
            return { of: "now", in: by.in };
        return put && by === undefined && (put.op === ts.SyntaxKind.PlusEqualsToken || put.op === ts.SyntaxKind.MinusEqualsToken) ? undefined : null;
    }
    /** What a variable, a field or a parameter of the project's own always has. */
    stored(symbol) {
        const made = symbol?.valueDeclaration;
        if (!made || made.getSourceFile().isDeclarationFile)
            return null;
        if (this.going.has(made))
            return undefined;
        this.going.add(made);
        try {
            const first = ts.isParameter(made) && ts.isFunctionLike(made.parent) ? this.parameter([made.parent], made.parent.parameters.indexOf(made))
                : ts.isVariableDeclaration(made) || ts.isPropertyDeclaration(made) ? made.initializer ? this.of(made.initializer) : undefined : null;
            return agreed([first, ...this.calls.puts(symbol).map(put => this.put(put))]);
        }
        finally {
            this.going.delete(made);
        }
    }
}
/** What all of them are. Null for none, and where two differ. */
function agreed(all) {
    const told = all.filter(x => x !== undefined);
    return !told.length ? all.length ? undefined : null : told.every(x => same(x, told[0])) ? told[0] : null;
}
/** `super.update(dt)`. */
export function isSupers(call) {
    return ts.isPropertyAccessExpression(call.expression) && call.expression.expression.kind === ts.SyntaxKind.SuperKeyword;
}
/** A time divided or multiplied by 1,000: to seconds `from` ms, or the other way. */
function turned(time, from) {
    return time === undefined ? undefined : time?.in === from ? { of: time.of, in: from === "ms" ? "s" : "ms" } : null;
}
/** What `e` names, where it was made and not where it was imported. */
function named(checker, e) {
    const symbol = ts.isShorthandPropertyAssignment(e.parent) ? checker.getShorthandAssignmentValueSymbol(e.parent) : checker.getSymbolAtLocation(e);
    return symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
}
/** 1 / 60 and 1000 / 60, a step of so many a second. */
function isRate(e, checker) {
    const [of, by] = [number(e.left, checker), number(e.right, checker)];
    return e.operatorToken.kind === ts.SyntaxKind.SlashToken && (of === 1 || of === 1000) && by !== null && by >= 10 && by <= 480;
}
/** A number as written, or a constant's. */
export function number(e, checker) {
    e = bare(e);
    if (ts.isNumericLiteral(e))
        return Number(e.text);
    const made = ts.isIdentifier(e) ? named(checker, e)?.valueDeclaration : undefined;
    return made && ts.isVariableDeclaration(made) && made.initializer && ts.getCombinedNodeFlags(made) & ts.NodeFlags.Const && ts.isNumericLiteral(made.initializer) ? Number(made.initializer.text) : null;
}
/** The engine's class that `node`, or one it extends, extends: `Phaser.Scene`, `Object3D`. Null where there is none. */
export function engineBase(checker, node) {
    const from = engineClass(checker, node);
    return from && from.name ? checker.getFullyQualifiedName(checker.getSymbolAtLocation(from.name)).replace(/^".*"\./, "") : null;
}
/** ...as it's declared. */
export function engineClass(checker, node) {
    const seen = new Set();
    for (let at = node; !seen.has(at);) {
        seen.add(at);
        const base = at.heritageClauses?.find(c => c.token === ts.SyntaxKind.ExtendsKeyword)?.types[0];
        if (!base)
            return null;
        let symbol = checker.getSymbolAtLocation(base.expression) ?? checker.getTypeAtLocation(base).getSymbol();
        if (symbol && symbol.flags & ts.SymbolFlags.Alias)
            symbol = checker.getAliasedSymbol(symbol);
        const made = (symbol?.declarations ?? []).find(d => ts.isClassLike(d)) ?? checker.getTypeAtLocation(base).getSymbol()?.declarations?.find(d => ts.isClassLike(d) || ts.isInterfaceDeclaration(d));
        if (!made || !(ts.isClassLike(made) || ts.isInterfaceDeclaration(made)))
            return null;
        if (made.getSourceFile().isDeclarationFile || ts.isInterfaceDeclaration(made))
            return made;
        at = made;
    }
    return null;
}
//# sourceMappingURL=units.js.map