// A class made simulated, and its tick: `update(dt)` becomes `@simulate update()`, with `const dt = Match.deltaTime;`. What the
// page handed it says whether that is in seconds or in milliseconds (units.ts). Where nothing says so, the parameter stays and
// the build asks for it.
import ts from "@typescript/typescript6";
import { TICKS } from "./classes.js";
import { isSupers } from "./units.js";
/** What a time is called. */
const TIMES = /^(?:_?time|now|_?delta\w*|_?dt|_?elapsed\w*|time_?step|seconds|ms|t)$/i;
const SAYS = { "step s": "deltaTime", "step ms": "deltaTime * 1000", "step frames": "deltaTime * 60", "now s": "time", "now ms": "time * 1000", "now frames": "time * 60" };
const UNITS = { s: "in seconds", ms: "in milliseconds", frames: "in frames, 60 a second" };
/**
 * The names of `line`'s ticks that the match calls: each, but for one that another of them calls, as an `update` that calls
 * `this.tick(dt)` does, and for the page's loop where it's called so: `tick() { this.update(dt); requestAnimationFrame(() => this.tick()); }`.
 */
export function ticksOf(line, calls, loops) {
    const named = TICKS.filter(name => line.ticks.some(m => m.body && m.name.getText() === name)), of = (name) => line.ticks.filter(m => m.name.getText() === name);
    const runs = new Map(named.map(name => [name, of(name).flatMap(m => calls.of(m).filter(call => !isSupers(call) && ts.findAncestor(call, n => line.all.some(one => one.node === n))).map(call => loops.of(call)))]));
    const nameOf = (tick) => tick.name.getText();
    const all = named.filter(name => !runs.get(name).some(by => by && by !== "page" && nameOf(by) !== name)
        && !(of(name).some(m => loops.isLoop(m)) && named.some(other => other !== name && runs.get(other).includes("page"))));
    return new Set(all.length ? all : named.slice(0, 1));
}
export function simulate(line, units, calls, loops, edits, checker) {
    const out = { changes: [], left: [], steps: [], names: ticksOf(line, calls, loops) }, { top } = line;
    extend(top, edits(top.file), out);
    for (const name of out.names) {
        const own = line.ticks.filter(m => m.name.getText() === name);
        // (A class that overrides one is one by what it overrides)
        const made = (m) => line.all.find(one => one.node === m.parent), over = (m) => {
            for (let at = made(m).above; at; at = at.above) {
                const has = own.find(o => o.parent === at.node);
                if (has)
                    return has;
            }
            return null;
        };
        for (const first of own.filter(m => !over(m))) {
            const under = (m) => !!m && (m === first || under(over(m)));
            tick(first, own.filter(under), { units, edits, checker, out });
        }
    }
    return out;
}
/** `class Player {` as `class Player extends Simulated {`, and `super()` in its constructor. */
function extend({ node, name, file }, own, out) {
    own.put(node.name.end, node.name.end, ` extends ${own.use("Simulated")}`);
    out.changes.push({ file, at: node.name.pos, step: "simulated", what: name, why: "" });
    const maker = node.members.find((m) => ts.isConstructorDeclaration(m) && !!m.body);
    if (maker?.body)
        own.first(maker.body, ["super()"]);
}
/** `first`, a tick, and all that override it. */
function tick(first, all, { units, edits, checker, out }) {
    const name = first.name.getText(), many = Math.max(...all.map(m => m.parameters.length)), isPlain = all.every(m => m.parameters.every(p => ts.isIdentifier(p.name) && !p.dotDotDotToken));
    const given = Array.from({ length: isPlain ? many : 0 }, (_, i) => {
        const of = all.flatMap(m => m.parameters[i] ? [m.parameters[i]] : []), isNumber = of.every(p => checker.getTypeAtLocation(p).flags & ts.TypeFlags.NumberLike);
        return of.every(p => !uses(p, checker).length) ? "unused" : isNumber ? units.ticks(all, i) : null;
    });
    for (const method of all) {
        const file = method.getSourceFile(), own = edits(file), at = method.getStart(file);
        if (method === first) {
            const mark = `@${own.use("simulate")} `;
            if (method.body)
                own.put(at, at, mark);
            else { // abstract update(dt: number): void; which every class under it would have to mark
                own.put(at, method.end, `${mark}${name}() {}`);
                out.changes.push({ file, at, step: "tick", what: name, why: "It was abstract, and a tick has a body." });
                continue;
            }
        }
        const gone = method.parameters.map((_, i) => given[i] ? i : -1).filter(i => i >= 0), lines = [], said = [];
        drop(method.parameters, gone, own);
        for (const i of gone) {
            const time = given[i], p = method.parameters[i];
            if (time === "unused" || !uses(p, checker).length)
                continue;
            lines.push(`${isPut(p, checker) ? "let" : "const"} ${p.name.getText(file)} = ${own.use("Match")}.${SAYS[`${time.of} ${time.in}`]}`);
            said.push(`${p.name.getText(file)} was ${UNITS[time.in]}`);
        }
        if (method.body)
            own.first(method.body, lines);
        for (const call of supers(method, name))
            drop(call.arguments, gone, own);
        out.changes.push({ file, at, step: "tick", what: name, why: said.join(", ") });
        method.parameters.forEach((p, i) => {
            if (!given[i] && TIMES.test(p.name.getText(file)))
                out.left.push({ file, at: p.getStart(file), name: p.name.getText(file),
                    message: `Nothing says if ${p.name.getText(file)} is in seconds or milliseconds. Take it out, and write const ${p.name.getText(file)} = Match.${/^(?:_?time|now|t|_?elapsed\w*)$/i.test(p.name.getText(file)) ? "time" : "deltaTime"}; for seconds.` });
        });
        if (method.body)
            out.steps.push(...steps(method.body, method.parameters).map(n => ({ file, at: n.getStart(file), message: "" })));
    }
}
/** The names of `p` in its function, but for what `super.update(dt)` hands on. */
function uses(p, checker) {
    const symbol = checker.getSymbolAtLocation(p.name), all = [], name = p.name.getText();
    const look = (n) => {
        if (ts.isCallExpression(n) && isSupers(n) && n.arguments.some(x => ts.isIdentifier(x) && x.text === name))
            return;
        if (ts.isIdentifier(n) && n.text === name && (checker.getSymbolAtLocation(n) === symbol || ts.isShorthandPropertyAssignment(n.parent) && checker.getShorthandAssignmentValueSymbol(n.parent) === symbol))
            all.push(n);
        ts.forEachChild(n, look);
    };
    const { body } = p.parent;
    if (body)
        look(body);
    return all;
}
/** Whether a line gives `p` another value. */
function isPut(p, checker) {
    return uses(p, checker).some(n => {
        const by = n.parent;
        return ts.isBinaryExpression(by) && by.left === n && by.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && by.operatorToken.kind <= ts.SyntaxKind.LastAssignment
            || (ts.isPrefixUnaryExpression(by) || ts.isPostfixUnaryExpression(by)) && (by.operator === ts.SyntaxKind.PlusPlusToken || by.operator === ts.SyntaxKind.MinusMinusToken);
    });
}
function supers(method, name) {
    const all = [];
    const look = (n) => {
        if (ts.isCallExpression(n) && isSupers(n) && n.expression.name.text === name)
            all.push(n);
        ts.forEachChild(n, look);
    };
    if (method.body)
        look(method.body);
    return all;
}
/** Takes those of a list out, with the commas between. */
function drop(list, gone, own) {
    if (!gone.length || !list.length)
        return;
    if (gone.length >= list.length) {
        own.put(list.pos, list.end, "");
        return;
    }
    for (const i of gone)
        if (list[i])
            own.put(i ? list[i - 1].end : list.pos, i ? list[i].end : list[1].getStart(own.file), "");
}
/** The fields that say where something is or how long it has been, by their names. */
const MOVES = /^(?:x|y|z|angle|rotation|frames?|timer?|ticks?|count(?:er)?|age|cooldown|alpha|scale)$/i;
/**
 * The lines of a tick that change a field by the same each time, as they go by frames: `this.frames++`, `this.x += this.speed`. In
 * a tick that is told the time, one that an `if` has says what happens once, and not how fast: `if (this.waited > 1) this.x += 1`.
 */
function steps(body, times) {
    const all = [], names = new Set(times.map(p => p.name.getText()));
    const isTimedName = (n) => ts.isIdentifier(n) && names.has(n.text) || !!ts.forEachChild(n, isTimedName);
    const isTimed = (n) => ts.isIdentifier(n) && (names.has(n.text) || /delta|^dt$|elapsed|^step$/i.test(n.text)) || ts.isCallExpression(n) || !!ts.forEachChild(n, isTimed);
    const isByTime = times.length > 0 && !!ts.forEachChild(body, isTimedName), leaves = (n) => ts.isReturnStatement(n) || !ts.isFunctionLike(n) && !!ts.forEachChild(n, leaves);
    const look = (n, always) => {
        if (ts.isFunctionLike(n))
            return;
        const e = ts.isExpressionStatement(n) ? n.expression : null;
        const to = e && (ts.isPrefixUnaryExpression(e) || ts.isPostfixUnaryExpression(e)) ? e.operand
            : e && ts.isBinaryExpression(e) && (e.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken || e.operatorToken.kind === ts.SyntaxKind.MinusEqualsToken) && !isTimed(e.right) ? e.left : null;
        if (to && ts.isPropertyAccessExpression(to) && (always || !isByTime && MOVES.test(to.name.text))) {
            let of = to;
            while (ts.isPropertyAccessExpression(of))
                of = of.expression;
            if (of.kind === ts.SyntaxKind.ThisKeyword)
                all.push(n);
        }
        ts.forEachChild(n, c => look(c, always && !(ts.isIfStatement(n) || ts.isIterationStatement(n, false) || ts.isSwitchStatement(n) || ts.isConditionalExpression(n))));
    };
    let always = true;
    for (const s of body.statements) {
        look(s, always);
        if (leaves(s))
            always = false; // if (this.waited < 1) return;
    }
    return all;
}
//# sourceMappingURL=ticks.js.map