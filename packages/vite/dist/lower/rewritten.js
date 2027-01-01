/**
 * Lines the lowering reads as others that do the same: `const { x, y } = this.at;` as `const x = this.at.x, y = this.at.y;`,
 * `[a, b] = [b, a];` as the lines that swap them, and `list.forEach(v => { ... })` as a loop. They're written before
 * anything else looks at the code, in memory alone, so what is asked of a loop or a variable is asked in one place. The page
 * keeps the file as it is, every line stays where it was, and what is said of the code is said of the developer's own (Written).
 * A class's getters, setters and `#` names are read as methods and fields so too (accessors.ts), in what the page does as well.
 * A function that a method makes is read as a method after the class's own (lifted.ts), and one outside the classes that
 * simulated code calls as `function clamp(...) { ... }`, whatever it's written as (modules.ts). An object whose type has no
 * name is one of a type that is declared at the file's end (objects.ts).
 */
import ts from "@typescript/typescript6";
import { Accessors, decorated, marked, unmarked } from "./accessors.js";
import { oneField } from "./again.js";
import { CUT, cutOf, isCut } from "./cuts.js";
import { writesIn } from "./effects.js";
import { Forms, goesOn, hides, NAME } from "./forms.js";
import { GivenAs } from "./given-as.js";
import { Gives } from "./gives.js";
import { changesIn, isMade, pickedBy } from "./kept-first.js";
import { functionOf, LocalFunctions, madeText, onOneLine } from "./lifted.js";
import { isApart, isLeft, isLoopStep, loopNamed, loopOf, mayBeNone, partsOf } from "./loops.js";
import { functionIn, isOutside, ModuleFunctions } from "./modules.js";
import { Objects } from "./objects.js";
import { mapCopied } from "./picks.js";
import { Overrides } from "./overrides.js";
import { Rests } from "./rests.js";
import { WHOLE } from "./whole.js";
/** Before what a loop is over that goes no further than the list had as it began, as `forEach` doesn't. */
const NO_FURTHER = "/*purr:forEach*/";
/** A count's type, in a file that may import no i32. */
const COUNT = 'import("@purrnet/cheetah").i32';
const PAGES = /\b(view|viewCall|local)\b/;
/** A list's methods that only ask what their function gives whether it's true. */
const TESTS = new Set(["filter", "find", "findIndex", "findLast", "findLastIndex", "some", "every"]);
/** Whether the loop `node` goes over what its list had as it began, and no further. */
export function goesNoFurther(node) {
    return node.getSourceFile().text.slice(node.expression.pos, node.expression.getStart()).includes(NO_FURTHER);
}
/** A file as the lowering reads it, and where each place in it is in the developer's. */
export class Written {
    file;
    pieces;
    lines;
    names;
    members;
    renamed;
    text;
    starts = [];
    /** What `lines` are read as, the longest first, once a problem is said. */
    said;
    /** `lines`: what is read as another that does the same, `members`: the names a setter or a `#` one is read as, each with the developer's. */
    constructor(file, pieces, lines, names, members, renamed) {
        this.file = file;
        this.pieces = pieces;
        this.lines = lines;
        this.names = names;
        this.members = members;
        this.renamed = renamed;
        let at = 0;
        for (const piece of pieces) {
            this.starts.push(at);
            at += piece.text.length;
        }
        this.text = pieces.map(p => p.text).join("");
    }
    /** Where `at` in this text is in the developer's. */
    place(at) {
        let low = 0, high = this.starts.length - 1;
        while (low < high) {
            const middle = (low + high + 1) >> 1;
            if (this.starts[middle] <= at)
                low = middle;
            else
                high = middle - 1;
        }
        const piece = this.pieces[low];
        return piece.own ? piece.from + Math.min(at - this.starts[low], piece.text.length) : piece.from;
    }
    /** `said` of what is at `at` in the developer's file, with what is written there for each line and name that is only here: `list.at(-1)`, and `x` for `given1.x`. */
    named(said, at) {
        this.said ??= this.lines.map(({ of, as }) => {
            const text = as.map(p => p.text).join("").trim(), by = ts.findAncestor(of, ts.isStatement) ?? of;
            // (One that is somewhere in the file as it is may be that one, but for what is said of its own line)
            return { as: text, own: of.getText(this.file), ...this.file.text.includes(text) ? { start: by.getStart(this.file), end: by.end } : { start: 0, end: Infinity } };
        }).sort((a, b) => b.as.length - a.as.length);
        for (const { as, own, start, end } of this.said)
            if (at >= start && at <= end)
                said = said.replaceAll(as, () => own);
        if (this.names.size)
            for (const [as, own] of [...this.names].sort((a, b) => b[0].length - a[0].length))
                said = said.replaceAll(as, () => own);
        return this.members.size ? unmarked(said).replace(/[A-Za-z_$][\w$]*/g, word => this.members.get(word) ?? word) : unmarked(said);
    }
}
const readAs = new WeakMap();
/** `file` is what `as` is read as. */
export function isReadAs(file, as) {
    readAs.set(file, as);
}
/** The line of `node` in the developer's file, 1 on: a function made in a method is read elsewhere. */
export function lineOf(node) {
    const file = node.getSourceFile(), as = readAs.get(file), at = node.getStart(file);
    return (as ? as.file.getLineAndCharacterOfPosition(as.place(at)) : file.getLineAndCharacterOfPosition(at)).line + 1;
}
/** What `from` and the files of `sources` they import are read as, by their names: only those that are read otherwise. */
export function rewritten(program, from, sources) {
    const checker = oneField(program.getTypeChecker()), files = new Map(), all = new Set(sources), asked = new Set(from), members = new Accessors(checker, sources);
    for (let before = 0; before < asked.size;) { // (Which grows as it goes)
        before = asked.size;
        for (const file of asked)
            for (const s of file.statements) {
                const of = (ts.isImportDeclaration(s) || ts.isExportDeclaration(s)) && s.moduleSpecifier ? checker.getSymbolAtLocation(s.moduleSpecifier)?.valueDeclaration : undefined;
                if (of && ts.isSourceFile(of) && all.has(of))
                    asked.add(of);
            }
        // (A class under one of those is one of its kinds, in whatever file it is)
        for (const file of sources) {
            if (!asked.has(file) && members.above(file).some(of => asked.has(of)))
                asked.add(file);
        }
    }
    // (One name for each method that was a function, whatever class is under which)
    const taken = new Set(), isTaken = (name) => taken.has(name) || sources.some(f => f.text.includes(name)) || !taken.add(name);
    const modules = new ModuleFunctions(checker, sources), reached = modules.reached(asked);
    const objects = new Objects(checker, asked, node => isMatchs(node, reached), isPages, isTaken);
    const overrides = new Overrides(checker, asked), rests = new Rests(checker, asked, overrides, f => (ts.isMethodSignature(f) ? ts.isInterfaceDeclaration(f.parent)
        : isMatchs(f, reached) && (reached.has(f) ? modules.isSeen(f) : !ts.isArrowFunction(f) && !ts.isFunctionExpression(f) || isConstant(f))));
    const gives = new Gives(checker, asked, overrides, f => ts.isMethodSignature(f) || isMatchs(f, reached)), functions = new LocalFunctions(checker, isTaken, modules, reached, objects, rests, gives), given = new GivenAs(checker, sources);
    for (const file of asked) {
        const written = new Rewriter(checker, file, members, false, functions, objects, rests, gives, given).written();
        if (written)
            files.set(file.fileName, written);
    }
    // (The page's other files: only what they read and set of the match's)
    for (const file of sources) {
        const written = !asked.has(file) && [...members.all].some(name => file.text.includes(name)) ? new Rewriter(checker, file, members, true).written() : null;
        if (written)
            files.set(file.fileName, written);
    }
    return { files, said: members.said };
}
/** Whether `f` is what a constant is, which says no other type of it: `const add = (...more: i32[]) => ...`. */
function isConstant(f) {
    return ts.isVariableDeclaration(f.parent) && !f.parent.type && functionOf(f.parent) === f;
}
/** Whether `node` is the page's own: a View's, or a method's that runs on it. */
function isPages(node) {
    if (ts.isClassElement(node) && ts.canHaveDecorators(node))
        return !!ts.getDecorators(node)?.some(d => PAGES.test(d.getText()));
    return ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "View";
}
/** Whether `node` is in what a class does, or a function outside them that one calls, but for what is the page's. */
function isMatchs(node, reached) {
    return !ts.findAncestor(node, isPages) && !!ts.findAncestor(node, n => ts.isClassLike(n) || !!reached?.has(n));
}
class Rewriter {
    checker;
    file;
    members;
    pages;
    functions;
    objects;
    rests;
    untyped;
    names = new Map();
    lines = [];
    known = new Map();
    eachs = new Map();
    /** The parameter that a destructured one is read as. */
    taken = new Map();
    /** What the names of a function that is one expression are read as in it: `given1.x` */
    read = new Map();
    /** The variable that what a loop goes over is kept in first. */
    keptAs = new Map();
    /** The returns of the `forEach` being written, which only end its turn. */
    turns = new Set();
    /** The functions made in a class's methods, which are written after them. */
    made = new Map();
    /** The type that is written after a name, or before a method's body. */
    typed = new Map();
    /** What is after a loop or a `switch` that a `continue outer;` in it leaves, and what that is itself: `{ given1 = true; break; }`. */
    leftBy = new Map();
    jumps = new Map();
    count = 0;
    forms;
    constructor(checker, file, members, pages = false, functions = null, objects = null, rests = null, untyped = null, given = null) {
        this.checker = checker;
        this.file = file;
        this.members = members;
        this.pages = pages;
        this.functions = functions;
        this.objects = objects;
        this.rests = rests;
        this.untyped = untyped;
        this.forms = new Forms(checker, e => this.stays(e), e => this.isLine(e), given);
    }
    written() {
        const hashed = [], names = new Map(), look = (n) => {
            if (ts.isClassLike(n))
                this.members.check(n);
            const as = ts.isPrivateIdentifier(n) ? this.members.hash(n) : null;
            if (as) {
                const isAsked = ts.isBinaryExpression(n.parent) && n.parent.left === n; // (#hp in unit)
                hashed.push({ start: n.getStart(this.file), end: n.end, text: isAsked ? JSON.stringify(as.name) : as.name, of: as.of.end });
                names.set(as.name, n.text);
            }
            ts.forEachChild(n, look);
        };
        if (!this.pages)
            look(this.file);
        const shapes = this.objects?.of(this.file) ?? [];
        if (!this.changes(this.file) && !shapes.length)
            return null;
        const pieces = this.of(this.file);
        for (const shape of shapes) {
            pieces.push(...this.objects.declares(shape).flatMap((p, i) => this.put(i ? p.text : `\n${p.text}`, p.at)));
        }
        for (const shape of this.objects?.all() ?? [])
            this.names.set(shape.name, shape.said).set(this.objects.nameIn(shape, this.file), shape.said);
        for (const [as, own] of this.members.settersSaid())
            names.set(as, names.get(own) ?? own);
        return new Written(this.file, pieces, this.lines, this.names, names, hashed);
    }
    // ---------------------------------------------------------------------------------------------------- what is read otherwise
    /** Whether anything in `node` is: only in what a class does, and of the page's its getters, setters and `#` names alone. */
    changes(node) {
        let known = this.known.get(node);
        if (known === undefined) {
            known = !(ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node)) ? this.isOther(node) || this.isSure(node) || this.isOpen(node) || !!ts.forEachChild(node, n => this.changes(n))
                : ts.isTypeLiteralNode(node) && !!this.objects?.typed(node) || !!ts.forEachChild(node, n => this.changes(n));
            this.known.set(node, known);
        }
        return known;
    }
    /** What is written with the type `node` has, which it doesn't say: after its name, or before a method's body. */
    typeOfOwn(node) {
        const { objects, untyped, functions } = this, orNone = (type, is) => type && is && !/\bundefined\b/.test(type) ? `${type} | undefined` : type;
        if (!objects || !untyped || !functions)
            return null;
        if ((ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node) || ts.isParameter(node)) && ts.isIdentifier(node.name))
            return orNone(objects.declared(node), untyped.isUnsure(node, functions));
        if (!ts.isMethodDeclaration(node) && !(ts.isGetAccessor(node) && !this.isMember(node)) || !node.body || functions.reached.has(node))
            return null;
        return orNone(objects.given(node), untyped.isAsked(node, functions)) ?? untyped.of(node, functions);
    }
    /** Whether nothing asks here if what the call or the getter `node` gives is there, and its type says that it may not be: `this.first()!`. */
    isSure(node) {
        if (ts.isIdentifier(node))
            return !!this.functions && !!this.untyped?.isSureOf(node, this.functions);
        return (ts.isCallExpression(node) || ts.isPropertyAccessExpression(node)) && !ts.isExpressionStatement(node.parent) && !!this.functions && this.untyped?.isAskedAt(node, this.functions) === false && isMatchs(node, this.functions.reached);
    }
    /** Whether `node` is the type of a method that says it always gives one, or the `!` of what that gives, where some line asks if it's there: `: string | undefined`. */
    isOpen(node) {
        if (!this.functions || !this.untyped || this.pages)
            return false;
        return ts.isNonNullExpression(node) ? this.untyped.isLoose(node, this.functions) : (ts.isMethodDeclaration(node) || ts.isMethodSignature(node) || ts.isGetAccessor(node)) && this.untyped.isOpen(node, this.functions);
    }
    isOther(node) {
        if (this.isMember(node))
            return true;
        if (this.pages)
            return false;
        if (this.typeOfOwn(node) || (ts.isObjectLiteralExpression(node) || ts.isArrayLiteralExpression(node)) && this.objects?.said(node))
            return true;
        if (this.outerAt(node) || node.kind === ts.SyntaxKind.ThisKeyword && this.selfAt(node))
            return true;
        if (ts.isParameter(node) ? this.rests?.of(node.parent) === node : (ts.isCallExpression(node) || ts.isNewExpression(node)) && this.rests?.in(node))
            return true;
        const is = ts.isVariableDeclaration(node) ? !ts.isIdentifier(node.name) && !!node.initializer && ts.isVariableStatement(node.parent.parent) && this.canRead(node.name)
            : ts.isForOfStatement(node) ? this.canLoop(node) || this.takesObjects(node.expression, loopsBy(node), node.statement)
                : ts.isExpressionStatement(node) ? !!this.eachOf(node) || this.canSet(node) || !!this.pickIn(node)
                    : ts.isVariableStatement(node) ? this.putIn(node).length > 0 || !!this.cutAt(node)
                        : ts.isFunctionDeclaration(node) ? !!this.functions?.of(node)
                            : ts.isCallExpression(node) ? !!this.functions?.called(node) || !!this.forms.of(node)
                                : ts.isDoStatement(node) ? true
                                    : ts.isForStatement(node) ? isApart(this.checker, node)
                                        : ts.isLabeledStatement(node) ? !!loopOf(node)
                                            : ts.isBreakOrContinueStatement(node) ? !!loopNamed(node)
                                                : ts.isForInStatement(node) ? this.forms.isOver(node)
                                                    : ts.isIdentifier(node) || ts.isPropertyAccessExpression(node) ? !!this.functions?.handed(node)
                                                        : ts.isBinaryExpression(node) ? !!typeAsked(node) || this.isThere(node) || !!this.forms.has(node)
                                                            : ts.isVoidExpression(node) ? ts.isCallExpression(bare(node.expression))
                                                                : ts.isReturnStatement(node) ? !!this.leavesWith(node)
                                                                    : ts.isParameter(node) && !ts.isIdentifier(node.name) && this.canTake(node);
        return is && isMatchs(node, this.functions?.reached);
    }
    /** The line that a `return` which gives nothing is, but for leaving: a call, or a `?:` of two. */
    leavesWith({ expression: e }) {
        if (!e)
            return null;
        const at = bare(e), gives = ts.isCallExpression(at) || ts.isConditionalExpression(at) ? this.checker.getTypeAtLocation(at).flags : 0;
        return gives & ts.TypeFlags.Void ? at : unasked(e);
    }
    /** What `this` is in a function outside the classes: `Tools` of `Tools.half(3)`. */
    selfAt(node) {
        const f = ts.findAncestor(node, n => ts.isFunctionLike(n) && !ts.isArrowFunction(n) || ts.isPropertyDeclaration(n) || ts.isClassLike(n));
        const outer = f && (ts.isPropertyDeclaration(f) ? this.outerAt(f) : f);
        return outer && this.functions?.reached.has(outer) ? this.functions.modules.selfOf(outer) : null;
    }
    /** The function outside the classes that `node` makes, where simulated code calls it. */
    outerAt(node) {
        const f = ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) ? node : ts.isVariableStatement(node) ? node.declarationList.declarations.length === 1 ? functionOf(node.declarationList.declarations[0]) : null
            : (ts.isPropertyAssignment(node) || ts.isPropertyDeclaration(node)) && node.initializer ? functionIn(node.initializer) : null;
        return f && this.functions?.reached.has(f) ? f : null;
    }
    // ---------------------------------------------------------------------------------------------------- text
    own(from, to) {
        return from < to ? [{ text: this.file.text.slice(from, to), from, own: true }] : [];
    }
    put(text, at) {
        return text ? [{ text, from: at.getStart(this.file), own: false }] : [];
    }
    /** ...and what ends where `at` does. */
    close(text, at) {
        return [{ text, from: at.end - 1, own: false }];
    }
    /** The line ends between two places, which what is written for them has too. */
    ends(from, to) {
        const count = this.file.text.slice(from, to).split("\n").length - 1;
        return count ? [{ text: "\n".repeat(count), from, own: false }] : [];
    }
    /** `node` as it's read, with what is before it, `from` there on. */
    of(node, from = node.pos) {
        if (!this.changes(node) && !this.read.size && !this.turns.size && !this.keptAs.size)
            return this.own(from, node.end);
        return [...this.own(from, node.getStart(this.file)), ...this.bare(node)];
    }
    bare(node) {
        if (ts.isIdentifier(node))
            return this.changes(node) && this.isOther(node) && !this.isMember(node) ? this.hands(node, this.functions.handed(node)) : [...this.identifier(node), ...this.isSure(node) ? this.close(`${ts.isShorthandPropertyAssignment(node.parent) && !this.read.size ? `: ${node.text}` : ""}!`, node) : []];
        if (this.turns.has(node))
            return this.turnEnds(node);
        const kept = this.keptAs.get(node);
        if (kept)
            return [...this.put(kept, node), ...this.ends(node.getStart(this.file), node.end)];
        const other = this.changed(node), all = other ?? this.within(node), made = ts.isStatement(node) ? this.made.get(node) : undefined;
        if (other && (ts.isCallExpression(node) || ts.isNewExpression(node) || ts.isBinaryExpression(node) || ts.isObjectLiteralExpression(node)))
            this.lines.push({ of: node, as: [...all] });
        for (let i = 0; made && i < made.length; i++)
            all.push(...this.madeMethod(made[i])); // (Which may make more)
        const left = this.leftBy.get(node);
        if (left)
            return [...this.put("{ ", node), ...all, ...this.close(` ${left.join(" ")} }`, node)];
        if (this.isSure(node))
            all.push(...this.close("!", node));
        return all;
    }
    changed(node) {
        if (ts.isNonNullExpression(node) && this.isOpen(node))
            return this.bare(node.expression);
        const shape = ts.isTypeLiteralNode(node) && this.objects?.typed(node);
        if (shape)
            return this.put(this.objects.nameIn(shape, this.file), node);
        if (this.changes(node) && this.isOther(node)) {
            const pick = ts.isExpressionStatement(node) && this.pickIn(node);
            if (pick)
                return this.inVariable(node, pick, () => this.bare(node));
            if (this.isMember(node))
                return this.ofMember(node);
            const outer = this.outerAt(node), type = this.typeOfOwn(node);
            if (outer)
                return this.outer(node, outer);
            if (type) {
                this.typed.set(ts.isMethodDeclaration(node) || ts.isGetAccessor(node) ? node.body : node.name, type);
                return this.within(node);
            }
            const said = (ts.isObjectLiteralExpression(node) || ts.isArrayLiteralExpression(node)) && this.objects?.said(node);
            const isAlone = ts.isParenthesizedExpression(node.parent) || ts.isArrayLiteralExpression(node.parent) || ts.isPropertyAssignment(node.parent) || ts.isReturnStatement(node.parent);
            if (said)
                return [...isAlone ? [] : this.put("(", node), ...this.within(node), ...this.close(` as ${said}${isAlone ? "" : ")"}`, node)];
            if (node.kind === ts.SyntaxKind.ThisKeyword)
                return this.put(this.selfAt(node), node);
            if (ts.isPropertyAccessExpression(node))
                return this.hands(node, this.functions.handed(node));
            if (ts.isVariableDeclaration(node))
                return this.declared(node);
            if (ts.isForOfStatement(node))
                return this.keptFirst(node, node.expression, loopsBy(node), node.statement, () => this.canLoop(node) ? this.loop(node) : this.within(node));
            if (ts.isParameter(node))
                return ts.isIdentifier(node.name) ? [...this.own(node.name.getStart(this.file), node.type.pos), ...this.of(node.type)] : this.parameter(node);
            const has = ts.isBinaryExpression(node) ? this.forms.has(node) : null;
            if (has)
                return this.formed(node, has);
            if (ts.isForInStatement(node))
                return [...this.own(node.getStart(this.file), node.initializer.end), ...this.put(" of Object.keys(", node.expression), ...this.ends(node.initializer.end, node.expression.getStart(this.file)),
                    ...this.bare(node.expression), ...this.put(")", node.expression), ...this.own(node.expression.end, node.statement.pos), ...this.of(node.statement)];
            if (ts.isBinaryExpression(node))
                return typeAsked(node) ? this.isUndefined(node, typeAsked(node)) : this.there(node);
            const cut = ts.isVariableStatement(node) && this.cutAt(node);
            if (cut)
                return this.cuts(node, cut);
            if (ts.isVariableStatement(node))
                return this.declaresLess(node);
            // `void this.later();` is the call, and `return void this.later();` and `return this.lose();` the call and a return
            if (ts.isVoidExpression(node))
                return [...this.ends(node.getStart(this.file), node.expression.getStart(this.file)), ...this.bare(node.expression)];
            if (ts.isReturnStatement(node)) {
                const call = this.leavesWith(node);
                return [...this.put("{ ", node), ...this.ends(node.getStart(this.file), call.getStart(this.file)), ...this.bare(call), ...this.close("; return; }", node), ...this.ends(call.end, node.end)];
            }
            if (ts.isFunctionDeclaration(node)) {
                this.lifts(node);
                return this.ends(node.getStart(this.file), node.end);
            }
            const form = ts.isCallExpression(node) ? this.forms.of(node) : null;
            if (form)
                return this.formed(node, form);
            if (ts.isDoStatement(node))
                return this.again(node);
            if (ts.isForStatement(node))
                return this.steps(node);
            if (ts.isLabeledStatement(node))
                return this.leaving(node, loopOf(node));
            if (ts.isBreakOrContinueStatement(node))
                return this.put(this.jumps.get(node), node);
            if (ts.isCallExpression(node) || ts.isNewExpression(node))
                return this.callsMade(node, ts.isCallExpression(node) ? this.functions.called(node) : null);
            if (ts.isExpressionStatement(node))
                return this.eachOf(node) ? this.each(node, this.eachOf(node)) : this.sets(node);
        }
        return null;
    }
    /** `node` with each thing in it as that is read. */
    within(node, start = node.getStart(this.file)) {
        const all = [];
        let at = start;
        ts.forEachChild(node, child => {
            all.push(...this.own(at, child.pos));
            at = Math.max(at, child.pos); // (What is before the first thing in it is before it too)
            const type = this.typed.get(child);
            if (type && ts.isBlock(child))
                all.push(...this.put(`: ${type}`, child));
            const apart = ts.isFunctionLike(node) && ts.isBlock(child) ? node.parameters.filter(p => this.taken.has(p)) : [];
            all.push(...apart.length ? [...this.own(at, child.getStart(this.file)),
                ...this.block(child, apart.flatMap(p => this.starts(p.name, this.taken.get(p), child)))] : this.of(child, at));
            if (type && !ts.isBlock(child))
                all.push(...this.close(`: ${type}`, child));
            if (child === node.type && this.isOpen(node))
                all.push(...this.close(" | undefined", child));
            at = child.end;
        });
        if (ts.isFunctionLike(node))
            for (const p of node.parameters)
                if (this.taken.has(p))
                    for (const n of namesIn(p.name))
                        this.read.delete(this.checker.getSymbolAtLocation(n));
        const made = this.made.get(node);
        if (!made || !ts.isClassLike(node))
            return [...all, ...this.own(at, node.end)];
        all.push(...this.own(at, node.end - 1));
        for (let i = 0; i < made.length; i++)
            all.push(...this.madeMethod(made[i])); // (Which may make more)
        return [...all, ...this.own(node.end - 1, node.end)];
    }
    /** The call `node` as another form of what it does (forms.ts). */
    formed(node, form) {
        const all = [], name = form.some(part => typeof part === "string" && part.includes(NAME)) ? this.name(node) : "";
        let at = node.getStart(this.file);
        for (const part of form) {
            if (typeof part === "string")
                all.push(...this.put(part.replaceAll(NAME, name), node));
            else {
                all.push(...this.ends(at, part.getStart(this.file)), ...this.bare(part));
                at = part.end;
            }
        }
        return [...all, ...this.ends(at, node.end)];
    }
    /**
     * `do { body } while (c);` as `while (true) { body if (!(c)) break; }`. A `continue` goes to what the loop asks, so with
     * one in it, it's `{ let first = true; while (first || (c)) { first = false; body } }`.
     */
    again(node) {
        const { statement: body, expression: asks } = node, start = node.getStart(this.file), from = body.getStart(this.file), to = asks.getStart(this.file), open = ts.isBlock(body) && !hides(body, asks);
        const lines = () => {
            if (!open)
                return this.bare(body);
            const all = [];
            let at = from + 1;
            for (const s of body.statements) {
                all.push(...this.own(at, s.pos), ...this.of(s));
                at = s.end;
            }
            return [...all, ...this.own(at, body.end - 1)];
        };
        if (goesOn(body)) {
            const first = this.name(asks);
            return [...this.put(`{ let ${first} = true; while (${first} || (`, node), ...this.bare(asks), ...this.put(`)) { ${first} = false; `, node), ...this.ends(start, from), ...this.bare(body), ...this.put(" } }", node), ...this.ends(body.end, to), ...this.ends(asks.end, node.end)];
        }
        const stop = asks.kind === ts.SyntaxKind.TrueKeyword ? [] : asks.kind === ts.SyntaxKind.FalseKeyword ? this.put(" break;", asks) : [...this.put(" if (!(", asks), ...this.bare(asks), ...this.put(")) break;", asks)];
        return [...this.put("while (true) { ", node), ...this.ends(start, from), ...lines(), ...this.ends(body.end, to), ...stop, ...this.put(" }", node), ...this.ends(asks.end, node.end)];
    }
    /**
     * `for (let i = 0, j = 9; i < j; i++, j--) { body }` as `{ let i = 0, j = 9; for (; i < j; j--) { body i++; } }`. With a `continue`
     * in it, each turn but the first begins with the steps: `while (true) { if (first) first = false; else { i++; j--; } if (!(i < j)) break; body }`.
     */
    steps(node) {
        const { initializer: first, condition: asks, statement: body } = node, steps = partsOf(node.incrementor), last = steps.at(-1), start = node.getStart(this.file);
        const isStepped = !!last && isLoopStep(this.checker, last), before = isStepped ? steps.slice(0, -1) : steps, turns = before.length > 0 && goesOn(body);
        const isOut = !!first && (turns || !(ts.isVariableDeclarationList(first) && first.declarations.length === 1) || mayBeNone(this.checker.getTypeAtLocation(first.declarations[0].name)));
        const gaps = [], lines = (all) => all.flatMap(s => [...this.bare(s), ...this.put("; ", s)]);
        let at = start;
        for (const n of [first, asks, ...steps, body]) {
            if (!n)
                continue;
            gaps.push(...this.ends(at, n.getStart(this.file)));
            at = n.end;
        }
        const begins = [...this.put("{ ", node), ...gaps, ...first ? [...this.bare(first), ...this.put("; ", first)] : []];
        if (turns) {
            const one = this.name(node.incrementor);
            return [...begins, ...this.put(`let ${one} = true; while (true) { if (${one}) ${one} = false; else { `, node), ...lines(steps), ...this.put("} ", node),
                ...asks ? [...this.put("if (!(", asks), ...this.bare(asks), ...this.put(")) break; ", asks)] : [], ...this.bare(body), ...this.put(" } }", node)];
        }
        const all = isOut ? [...begins, ...this.put("for (; ", node)] : [...this.put("for (", node), ...gaps, ...first ? this.bare(first) : [], ...this.put("; ", node)];
        all.push(...asks ? this.bare(asks) : [], ...this.put("; ", node), ...isStepped ? this.bare(last) : [], ...this.put(") ", node));
        const ended = ts.isBlock(body) ? body.statements.at(-1) : body, isOver = !!ended && (ts.isReturnStatement(ended) || ts.isBreakStatement(ended) || ts.isThrowStatement(ended));
        all.push(...!before.length || isOver ? this.bare(body) : [...this.put("{ ", body), ...this.bare(body), ...this.put(" ", body), ...lines(before), ...this.put("}", body)]);
        return [...all, ...isOut ? this.put(" }", node) : []];
    }
    /**
     * `outer: for (...) { for (...) { continue outer; } }` with no name: what goes on with it, or leaves it, sets a variable and leaves the
     * loop it's in, and after each of those that is asked: `{ given1 = true; break; } ... if (given1) { given1 = false; continue; }`.
     */
    leaving(node, loop) {
        const flags = new Map(), visit = (n) => {
            if (ts.isFunctionLike(n) || ts.isClassLike(n))
                return;
            if (ts.isBreakOrContinueStatement(n) && n.label && loopNamed(n) === loop) {
                const isNext = ts.isContinueStatement(n), word = isNext ? "continue" : "break", around = [];
                for (let up = n.parent; up !== loop; up = up.parent)
                    if (isLeft(up))
                        around.push(up);
                if (!around.length || isNext && !around.some(a => !ts.isSwitchStatement(a)))
                    this.jumps.set(n, `${word};`);
                else {
                    let flag = flags.get(n.kind);
                    if (!flag)
                        flags.set(n.kind, flag = this.name(n));
                    this.jumps.set(n, `{ ${flag} = true; break; }`);
                    around.forEach((a, i) => {
                        const line = i < around.length - 1 ? `if (${flag}) break;` : `if (${flag}) { ${flag} = false; ${word}; }`, had = this.leftBy.get(a) ?? [];
                        if (!had.includes(line))
                            this.leftBy.set(a, [...had, line]);
                    });
                }
            }
            ts.forEachChild(n, visit);
        };
        visit(loop.statement);
        const names = [...flags.values()], all = [...this.ends(node.getStart(this.file), loop.getStart(this.file)), ...this.bare(loop)];
        return names.length ? [...this.put(`{ ${names.map(n => `let ${n} = false;`).join(" ")} `, node), ...all, ...this.put(" }", node)] : all;
    }
    // ---------------------------------------------------------------------------------------------------- functions made in a method
    /** The function that `made` makes is a method of the class after it, or a function after the line of the one outside them. */
    lifts(made) {
        const l = this.functions.of(made), after = ts.findAncestor(made, n => ts.isClassLike(n) || isOutside(n)), all = this.made.get(after) ?? [];
        if (l)
            all.push(l);
        this.made.set(after, all);
    }
    /**
     * `const half = (x: f32) => x / 2;` as `function half(x: f32): f32 { return x / 2; }`, and `half: (x) => ...` of an object
     * as a method: what it gives and which of its parameters are whole numbers is written where it isn't.
     */
    outer(node, f) {
        const name = (ts.isVariableStatement(node) ? node.declarationList.declarations[0] : node).name;
        const start = node.getStart(this.file), at = name.getStart(this.file), isAsync = !!f.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword);
        const line = ts.isVariableStatement(node) ? node.declarationList.getStart(this.file) : at, first = [...this.own(start, line), ...this.put(f === node ? "" : `${isAsync ? "async " : ""}${ts.isVariableStatement(node) ? "function" : ""}${f.asteriskToken ? "* " : " "}`, name)];
        const { wholes, gives } = this.functions.head(f), body = f.body, isAsked = !!this.untyped?.isAsked(f, this.functions), all = [...first, ...this.ends(line, at), ...this.own(at, name.end)];
        let from = name.end;
        if (f.typeParameters) {
            all.push(...this.put("<", f), ...this.own(f.typeParameters.pos, f.typeParameters.end), ...this.put(">", f));
            from = f.typeParameters.end;
        }
        all.push(...this.put("(", f));
        for (const p of f.parameters) {
            const typed = p.type || p.initializer || wholes.has(p) ? null : this.functions.typeOfParameter(p);
            all.push(...this.ends(from, p.getStart(this.file)), ...this.put(p === f.parameters[0] ? "" : ", ", p), ...this.takes(p, wholes), ...typed ? this.put(`: ${typed}`, p) : []);
            from = p.end;
        }
        all.push(...this.put(")", f));
        if (f.type)
            all.push(...this.ends(from, f.type.getStart(this.file)), ...this.put(": ", f.type), ...this.own(f.type.getStart(this.file), f.type.end), ...isAsked ? this.put(" | undefined", f.type) : this.functions.isWhole(f) ? this.put(WHOLE, f.type) : []);
        else if (gives)
            all.push(...this.put(`: ${gives}`, name));
        return [...all, ...this.put(" ", body), ...this.ends(f.type?.end ?? from, body.getStart(this.file)), ...this.does(f, gives === null), ...this.ends(body.end, node.end)];
    }
    /** A parameter, and that it's a whole number where it is. */
    takes(p, wholes) {
        if (!wholes.has(p))
            return this.bare(p);
        return [...this.own(p.name.getStart(this.file), p.name.end), ...this.put(`: ${p.type?.getText(this.file) ?? "number"}${WHOLE}`, p), ...p.initializer ? [...this.put(" = ", p), ...this.bare(p.initializer)] : []];
    }
    /** The body of a function, as a method has it. `isLine`: what it works out is nobody's. */
    does(f, isLine) {
        const body = f.body, apart = f.parameters.filter(p => this.taken.has(p));
        const all = !ts.isBlock(body) ? [...this.put(isLine ? "{ " : "{ return ", body), ...this.bare(body), ...this.put("; }", body)]
            : apart.length ? this.block(body, apart.flatMap(p => this.starts(p.name, this.taken.get(p), body))) : this.of(body, body.getStart(this.file));
        for (const p of apart)
            for (const n of namesIn(p.name))
                this.read.delete(this.checker.getSymbolAtLocation(n));
        return all;
    }
    /** What of the line `node` is read elsewhere: such functions, and the constants that only they read, which have what each is. */
    putIn(node) {
        const { functions } = this;
        return functions ? node.declarationList.declarations.filter(d => functions.of(d) || functions.isPutIn(d)) : [];
    }
    /** The line without those: `purrc` would say that nothing reads such a constant. */
    declaresLess(node) {
        const { declarations } = node.declarationList, none = this.putIn(node), kept = declarations.filter(d => !none.includes(d));
        none.forEach(d => this.lifts(d));
        if (!kept.length)
            return this.ends(node.getStart(this.file), node.end);
        const all = this.own(node.getStart(this.file), declarations[0].pos);
        let at = declarations[0].pos;
        for (const d of declarations) {
            all.push(...this.ends(at, d.pos), ...!kept.includes(d) ? this.ends(d.pos, d.end) : [...this.put(d === kept[0] ? "" : ",", d), ...this.of(d)]);
            at = d.end;
        }
        return [...all, ...this.own(at, node.end)];
    }
    cutAt(node) {
        const cut = cutOf(node);
        return cut && this.checker.isArrayType(this.checker.getTypeAtLocation(cut.list)) && this.isFound(cut.list) && (cut.one || ts.isIdentifier(cut.made.name) || this.canRead(cut.made.name)) ? cut : null;
    }
    /** Whether `e` is a place that is the same one once its indexes are worked out: `this.hands[i++]!.cards`. */
    isFound(e) {
        while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isElementAccessExpression(e) && !e.questionDotToken)
            e = e.expression;
        if (isChoice(e))
            return true;
        if (ts.isCallExpression(e))
            return !ts.isOptionalChain(e) && (!this.isGotten(e) || this.isFound(e.expression.expression));
        return this.stays(e) || ts.isPropertyAccessExpression(e) && !e.questionDotToken && !this.asksGetter(e) && this.isFound(e.expression);
    }
    /** `this.bags.get(k)` of a Map. */
    isGotten(e) {
        return ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === "get" && e.arguments.length === 1 && /^(Readonly)?Map$/.test(this.checker.getTypeAtLocation(e.expression.expression).getSymbol()?.name ?? "");
    }
    /**
     * `const [card] = this.deck.splice(i, 1);` as `const card = this.deck[i]; this.deck.splice(i, 1);`, and `const hand = this.deck.splice(i, 3);`
     * as `const hand = this.deck.slice(i, i + 3); this.deck.splice(i, 3);`. A place under 0 counts from the end, and what runs something is worked out first, once.
     */
    cuts(node, { made, call, list, one, or, isSure }) {
        const [from, some, ...more] = call.arguments, all = [];
        let at = node.getStart(this.file), begun = false;
        const goes = (to) => {
            all.push(...this.ends(at, to));
            at = Math.max(at, to);
        };
        const begins = () => {
            all.push(...this.put(begun ? ", " : `${node.declarationList.flags & ts.NodeFlags.Const ? "const" : "let"} `, node));
            begun = true;
        };
        // (Each in the order it's given in: `given1 = this.roll()`. And what one after it could change)
        const lastRun = call.arguments.map(e => this.runs(e)).lastIndexOf(true);
        const keeps = (e) => {
            goes(e.getStart(this.file));
            at = e.end;
            if (isLiteral(e) || call.arguments.indexOf(e) > lastRun)
                return this.bare(e);
            const name = this.name(e);
            begins();
            const isMore = ts.isSpreadElement(e); // (...this.more, as it is before the next one runs)
            all.push(...this.put(`${name} = ${isMore ? "[" : ""}`, e), ...this.bare(e), ...this.put(isMore ? "]" : "", e));
            return this.put(`${isMore ? "..." : ""}${name}`, e);
        };
        // (`this.hands[i]!.splice(i++, 1)`: which list it is comes before all of them)
        const held = (e) => {
            if (ts.isNonNullExpression(e) || ts.isParenthesizedExpression(e))
                return held(e.expression);
            if (ts.isPropertyAccessExpression(e))
                return [...held(e.expression), ...this.own(e.name.getStart(this.file) - 1, e.name.end)];
            const gets = ts.isCallExpression(e) && this.isGotten(e), key = gets ? e.arguments[0] : ts.isElementAccessExpression(e) ? e.argumentExpression : ts.isCallExpression(e) || isChoice(e) ? e : null;
            if (!key)
                return this.bare(e);
            const of = key === e ? [] : held((gets ? e.expression : e).expression);
            let as = this.bare(key);
            if (!isLiteral(key)) {
                const name = this.name(key);
                begins();
                all.push(...this.put(`${name} = `, key), ...as);
                as = this.put(name, key);
            }
            return key === e ? as : [...of, ...this.put(gets ? ".get(" : "[", key), ...as, ...this.put(gets ? ")!" : "]!", key)];
        };
        const isCount = (e) => !!e && ts.isNumericLiteral(e) && Number.isInteger(Number(e.text));
        const on = lastRun < 0 && this.stays(list) ? this.bare(list) : held(list), first = keeps(from), count = some && keeps(some), puts = more.map(keeps);
        let place = first;
        if (!isCount(from)) {
            const name = this.name(from), near = ts.isBinaryExpression(from) || ts.isConditionalExpression(from) ? [...this.put("(", from), ...first, ...this.put(")", from)] : first;
            const as = [...near, ...this.put(" < 0 ? Math.max(", from), ...on, ...this.put(".length + ", from), ...near, ...this.put(", 0) : ", from), ...first];
            begins();
            all.push(...this.put(`${name}: ${COUNT} = `, from), ...as);
            this.lines.push({ of: from, as });
            place = this.put(name, from);
        }
        begins();
        const { name } = made, type = made.type ? flat(made.type.getText(this.file)) : ts.isIdentifier(name) ? this.typeOfOwn(made) : null, kept = one ?? (ts.isIdentifier(name) ? name : null);
        let end = count ? [...place, ...this.put(" + ", some), ...count] : null;
        if (count && !isCount(some)) {
            const name = this.name(some), as = [...place, ...this.put(" + Math.min(Math.max(", some), ...count, ...this.put(", 0), ", some), ...on, ...this.put(".length)", some)];
            all.push(...this.put(`${name}: ${COUNT} = `, some), ...as);
            this.lines.push({ of: some, as });
            begins();
            end = this.put(name, some);
        }
        const items = one ? [...on, ...this.put("[", call), ...place, ...this.put(`]${isSure ? "!" : ""}`, call)]
            : [...on, ...this.put(".slice(", call), ...place, ...end ? [...this.put(", ", call), ...end] : [], ...this.put(")", call)];
        if (kept)
            all.push(...this.own(kept.getStart(this.file), kept.end), ...this.put(`${type && kept === name ? `: ${type}` : ""} = `, kept), ...or ? this.or(items, or) : items);
        else {
            const whole = this.name(call), parts = this.list(this.parts(name, this.put(whole, call)));
            all.push(...this.put(`${whole} = `, call), ...items, ...this.put(parts.length ? ", " : "", call), ...parts);
        }
        const takes = [...on, ...this.put(`.splice(${CUT}`, call), ...place, ...count ? [...this.put(", ", call), ...count] : [], ...puts.flatMap(p => [...this.put(", ", call), ...p]), ...this.put(")", call)];
        this.lines.push({ of: made.initializer, as: items }, { of: call, as: takes });
        all.push(...this.put("; ", call), ...takes);
        goes(made.end);
        return [...all, ...this.own(made.end, node.end)];
    }
    /** `twice(3)` as `this.run_twice(w, 3)`: what the function reads of the variables around it goes first. `add(1, 2, 3)` as `add(1, [2, 3])`, where that is how it takes them. */
    callsMade(node, l) {
        const rest = this.rests?.in(node), args = node.arguments, start = node.getStart(this.file), begins = args?.pos ?? node.expression.end;
        const all = l ? this.put(this.headOf(node, l, rest ? 1 : args.length), node) : [...this.own(start, node.expression.getStart(this.file)), ...this.bare(node.expression), ...this.own(node.expression.end, begins)];
        const list = rest ? `${"undefined, ".repeat(rest.without)}[` : "", isEmpty = !!rest && rest.from === (args?.length ?? 0);
        let at = begins;
        args?.forEach((arg, i) => {
            all.push(...this.own(at, arg.pos), ...rest?.from === i ? this.put(list, arg) : [], ...this.of(arg));
            at = arg.end;
        });
        if (isEmpty)
            all.push(...this.close(`${args ? "" : "("}${args?.length ? ", " : ""}${list}]${args ? "" : ")"}`, node), ...this.own(args?.hasTrailingComma ? args.end : at, node.end));
        else
            all.push(...rest ? this.close("]", args.at(-1)) : [], ...this.own(at, node.end));
        return all;
    }
    headOf(node, l, count) {
        const on = !l.on ? "" : l.on === "class" ? `${ts.findAncestor(node, ts.isClassLike).name.text}.` : "this.", given = l.given.map(g => g.name).join(", ");
        const head = `${on}${l.name}(${given}${given && count ? ", " : ""}`;
        for (const as of [head, `${on}${l.name}(`, l.name])
            this.names.set(as, as === l.name ? l.own.text : `${l.own.text}(`);
        return head;
    }
    /** `odd` of `this.list.filter(odd)` as `(x) => this.run_odd(x)`, with as many as it takes. */
    hands(node, l) {
        const names = l.f.parameters.map(p => this.name(p.name)).join(", ");
        return this.put(`(${names}) => ${this.headOf(node, l, l.f.parameters.length)}${names})${this.untyped?.isAsked(l.f, this.functions) ? "!" : ""}`, node);
    }
    /** The function `l` as a method, on one line, so that each line of the file stays where it was. */
    madeMethod(l) {
        const { f } = l, start = f.getStart(this.file), text = onOneLine(f, this.file);
        for (const [symbol, constant] of l.constants)
            this.read.set(symbol, this.put(constant, l.own));
        const all = this.put(madeText(l) + l.given.map(g => `${g.name}: ${g.type}`).join(", ") + (l.given.length && f.parameters.length ? ", " : ""), l.own);
        f.parameters.forEach((p, i) => {
            all.push(...this.put(i ? ", " : "", p), ...this.takes(p, l.wholes));
        });
        all.push(...this.put(`)${l.gives === null ? "" : `: ${l.gives}`} `, l.own), ...this.does(f, l.gives === null));
        for (const symbol of l.constants.keys())
            this.read.delete(symbol);
        return all.map(p => p.own ? { ...p, text: text.slice(p.from - start, p.from - start + p.text.length) } : { ...p, text: p.text.replace(/\n/g, " ") });
    }
    identifier(node) {
        const start = node.getStart(this.file), up = node.parent;
        if (this.read.size && !(ts.isPropertyAssignment(up) && up.name === node)) {
            const short = ts.isShorthandPropertyAssignment(up), symbol = short ? this.checker.getShorthandAssignmentValueSymbol(up) : this.checker.getSymbolAtLocation(node);
            const as = symbol && this.read.get(symbol);
            if (as)
                return [...short ? [...this.own(start, node.end), ...this.put(": ", node)] : [], ...as.map(p => ({ ...p, from: p.own ? p.from : start }))];
        }
        return this.own(start, node.end);
    }
    /** The lines of `body` after `first`, which come before them: after a constructor's `super(...)`. */
    block(body, first) {
        const start = body.getStart(this.file), above = body.statements[0], after = above && ts.isExpressionStatement(above) && ts.isCallExpression(above.expression)
            && above.expression.expression.kind === ts.SyntaxKind.SuperKeyword ? above : undefined;
        const all = [...this.own(start, start + 1), ...after ? [] : [...this.put(" ", body), ...first]];
        let at = start + 1;
        for (const s of body.statements) {
            all.push(...this.own(at, s.pos), ...this.of(s), ...s === after ? [...this.put(" ", s), ...first] : []);
            at = s.end;
        }
        return [...all, ...this.own(at, body.end)];
    }
    /** The body of a loop, after `first`. */
    turn(body, first) {
        if (ts.isBlock(body))
            return this.block(body, first);
        const more = ts.isExpression(body) ? this.eachOf(body) : null; // units.forEach(u => u.guns.forEach(...))
        return [...this.put("{ ", body), ...first, ...more ? this.each(body, more) : this.bare(body), ...this.put(ts.isExpression(body) && !more ? "; }" : " }", body)];
    }
    /** A name for a value that is worked out once, said as what it's of. */
    name(of) {
        let name;
        do
            name = `given${++this.count}`;
        while (this.file.text.includes(name));
        const said = of.getText(this.file).replace(/\s+/g, " ");
        this.names.set(name, ts.isAsExpression(of) || ts.isBinaryExpression(of) || ts.isConditionalExpression(of) ? `(${said})` : said); // What is said of it has more after it
        return name;
    }
    // ---------------------------------------------------------------------------------------------------- { x, y }
    /** Whether each name in `pattern` is a field's or an item's: no `...rest`, no `[key]`, and no fallback for what may be null too. */
    canRead(pattern) {
        const type = this.typeOf(pattern), list = ts.isArrayBindingPattern(pattern), whole = this.wholeOf(pattern);
        if (list && !this.isList(type) && !whole)
            return false;
        return pattern.elements.every((e, i) => {
            if (ts.isOmittedExpression(e))
                return !whole;
            if (e.dotDotDotToken || e.propertyName && !ts.isIdentifier(e.propertyName) || !ts.isIdentifier(e.name) && !this.canRead(e.name))
                return false;
            if (whole)
                return ts.isIdentifier(e.name) && !e.initializer && i < whole.length;
            return !e.initializer || ts.isIdentifier(e.name) && (list || !this.mayBe(type, nameOf(e), ts.TypeFlags.Null));
        });
    }
    /** The values of `const [a, b] = [1, 2]`, each of which is one name's. */
    wholeOf(pattern) {
        const from = ts.isArrayBindingPattern(pattern) && ts.isVariableDeclaration(pattern.parent) ? pattern.parent.initializer : undefined;
        return from && ts.isArrayLiteralExpression(from) && from.elements.length === pattern.elements.length && !from.elements.some(e => ts.isSpreadElement(e) || ts.isOmittedExpression(e)) ? from.elements : null;
    }
    /** Whether `type` is a list. One with a fixed length is too (`[[1, 0], [0, 1]] as const`), where what's in it is all of one kind. */
    isList(type) {
        return (type.isUnion() ? type.types : [type]).every(t => this.checker.isArrayType(t)
            || this.checker.isTupleType(t) && new Set(this.checker.getTypeArguments(t).map(of => this.isList(of) ? "list" : this.checker.typeToString(this.checker.getBaseTypeOfLiteralType(of)))).size < 2);
    }
    typeOf(node) {
        return this.checker.getNonNullableType(this.checker.getTypeAtLocation(node));
    }
    mayBe(type, field, flag) {
        const symbol = type.getProperty(field), of = symbol && this.checker.getTypeOfSymbol(symbol);
        return !!of && (flag === ts.TypeFlags.Undefined && !!(symbol.flags & ts.SymbolFlags.Optional) || this.isMaybe(of, flag));
    }
    isMaybe(type, flag) {
        return (type.isUnion() ? type.types : [type]).some(t => !!(t.flags & (flag | ts.TypeFlags.Any)));
    }
    /** Every name in `pattern` with what it's read as, where what it takes apart is `from`. */
    parts(pattern, from) {
        const type = this.typeOf(pattern), list = ts.isArrayBindingPattern(pattern);
        return pattern.elements.flatMap((e, i) => {
            if (ts.isOmittedExpression(e))
                return [];
            const got = list ? null : this.members.of(type.getProperty(nameOf(e)), type);
            if (got)
                this.gives(got, e);
            const as = [...from, ...this.put(list ? `[${i}]` : `.${got && this.fieldAt(e, got) || `${nameOf(e)}${got ? this.members.read(got) : ""}`}`, e)];
            if (!ts.isIdentifier(e.name)) {
                if (!got || this.members.isCalm(got) || namesIn(e.name).length === 1)
                    return this.parts(e.name, as);
                const name = e.propertyName, made = this.name(name); // const { next: { x, y } } = unit, where next runs something: once
                return [{ name, made, as }, ...this.parts(e.name, this.put(made, name))];
            }
            return [{ name: e.name, as: e.initializer && (list || this.mayBe(type, nameOf(e), ts.TypeFlags.Undefined)) ? this.or(as, e.initializer) : as }];
        });
    }
    or(value, other) {
        // ({ hp = this.on ? 3 : 1 }: what is written with less than a ?? holds is one value beside it)
        const loose = ts.isConditionalExpression(other) || ts.isBinaryExpression(other) || ts.isArrowFunction(other);
        return [...this.put("(", other), ...value, ...this.put(loose ? " ?? (" : " ?? ", other), ...this.bare(other), ...this.put(loose ? "))" : ")", other)];
    }
    /** Whether `e` is the same each time it's worked out, where nothing runs in between: a variable, a field of it. */
    stays(e) {
        while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e))
            e = e.expression;
        if (ts.isIdentifier(e) || e.kind === ts.SyntaxKind.ThisKeyword || ts.isNumericLiteral(e))
            return true;
        if (ts.isElementAccessExpression(e))
            return !e.questionDotToken && this.stays(e.expression) && this.stays(e.argumentExpression);
        return ts.isPropertyAccessExpression(e) && !e.questionDotToken && this.stays(e.expression)
            && !((this.checker.getSymbolAtLocation(e.name)?.flags ?? 0) & ts.SymbolFlags.Accessor);
    }
    /** Whether working `node` out runs something, a getter too. */
    runs(node) {
        return runsIn(node) || this.asksGetter(node);
    }
    asksGetter(node) {
        return ts.isPropertyAccessExpression(node) && !!((this.checker.getSymbolAtLocation(node.name)?.flags ?? 0) & ts.SymbolFlags.Accessor) || !!ts.forEachChild(node, n => this.asksGetter(n));
    }
    /** `const { x, y: up = 1 } = this.at`, a variable for each. */
    declared(d) {
        const pattern = d.name, from = d.initializer, open = this.ends(pattern.getStart(this.file), from.getStart(this.file)), whole = this.wholeOf(pattern);
        if (whole)
            return [...open, ...this.list(pattern.elements.map((e, i) => ({ name: e.name, as: this.bare(whole[i]) }))), ...this.ends(from.getStart(this.file), from.end)];
        if (!runsIn(pattern) && !d.type && (this.stays(from) && this.isCalm(pattern) || namesIn(pattern).length === 1 && ts.isObjectBindingPattern(pattern)))
            return [...open, ...this.list(this.parts(pattern, this.held(from)))];
        const name = this.name(from), rest = this.list(this.parts(pattern, this.put(name, from)));
        return [...open, ...this.put(name + (d.type ? `: ${flat(d.type.getText(this.file))}` : "") + " = ", d), ...this.bare(from), ...this.put(rest.length ? ", " : "", d), ...rest];
    }
    /** `e` for a dot after it. */
    held(e) {
        const tight = ts.isIdentifier(e) || ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isCallExpression(e) || ts.isNonNullExpression(e) || ts.isParenthesizedExpression(e) || e.kind === ts.SyntaxKind.ThisKeyword;
        return tight ? this.bare(e) : [...this.put("(", e), ...this.bare(e), ...this.put(")", e)];
    }
    list(parts) {
        return parts.flatMap(({ name, made, as }, i) => [...this.put(i ? ", " : "", name), ...made ? this.put(made, name) : this.own(name.getStart(this.file), name.end), ...this.put(" = ", name), ...as]);
    }
    /** `const x = given1.x, y = given1.y; `: what a function's or a loop's lines start with, where it has `pattern` in `name`. */
    starts(pattern, name, body) {
        const parts = this.parts(pattern, this.put(name, pattern));
        return parts.length ? [...this.put(parts.some(p => !p.made && this.isSet(p.name, body)) ? "let " : "const ", pattern), ...this.list(parts), ...this.put("; ", pattern)] : [];
    }
    /** Whether `body` gives the variable `name` another value. */
    isSet(name, body) {
        const symbol = this.checker.getSymbolAtLocation(name);
        const names = (t) => ts.isIdentifier(t)
            ? (ts.isShorthandPropertyAssignment(t.parent) ? this.checker.getShorthandAssignmentValueSymbol(t.parent) : this.checker.getSymbolAtLocation(t)) === symbol
            : !ts.isPropertyAccessExpression(t) && !ts.isElementAccessExpression(t) && !!ts.forEachChild(t, names);
        const sets = (n) => {
            const to = ts.isBinaryExpression(n) && isAssignment(n.operatorToken.kind) ? n.left : (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && isStep(n.operator) ? n.operand : null;
            return !!to && names(to) || !!ts.forEachChild(n, sets);
        };
        return sets(body);
    }
    /** Whether the lines of `body` make a variable of one of `names`, as only a loop's own lines can. */
    makes(body, names) {
        return ts.isBlock(body) && body.statements.some(s => ts.isVariableStatement(s) && s.declarationList.declarations.some(d => namesIn(d.name).some(n => names.some(o => o.text === n.text))));
    }
    // ---------------------------------------------------------------------------------------------------- a function's parameters
    canTake(p) {
        const { body } = p.parent, pattern = p.name;
        if (!body || p.dotDotDotToken || !this.canRead(pattern))
            return false;
        // (Read where they're used, so once each time: a fallback that runs something, or a name that is set, can't be)
        return ts.isBlock(body) || !runsIn(pattern) && !namesIn(pattern).some(n => this.isSet(n, body)) && (this.isCalm(pattern) && !runsIn(body) || !this.gets(pattern));
    }
    /** Whether `pattern` names a getter. */
    gets(pattern) {
        const type = this.typeOf(pattern);
        return pattern.elements.some(e => !ts.isOmittedExpression(e) && (ts.isObjectBindingPattern(pattern) && !!((type.getProperty(nameOf(e))?.flags ?? 0) & ts.SymbolFlags.GetAccessor) || !ts.isIdentifier(e.name) && this.gets(e.name)));
    }
    /** ...and none that runs or changes something, so that it's the same whenever it's read. */
    isCalm(pattern) {
        const type = this.typeOf(pattern);
        return pattern.elements.every(e => {
            if (ts.isOmittedExpression(e))
                return true;
            const of = ts.isObjectBindingPattern(pattern) ? this.members.of(type.getProperty(nameOf(e)), type) : null;
            return (!of || this.members.isCalm(of)) && (ts.isIdentifier(e.name) || this.isCalm(e.name));
        });
    }
    /** `({ x, y }: Cell)` is `(given1: Cell)`, whose names are the first lines of its body, or are read where they're used. */
    parameter(p) {
        const { body } = p.parent, name = this.name(p.name), pattern = p.name, start = pattern.getStart(this.file);
        this.taken.set(p, name);
        if (!ts.isBlock(body))
            for (const part of this.parts(pattern, this.put(name, pattern))) {
                this.read.set(this.checker.getSymbolAtLocation(part.name), part.as);
                this.names.set(part.as.map(p => p.text).join(""), part.name.text);
            }
        return [...this.own(p.getStart(this.file), start), ...this.put(name, pattern), ...this.ends(start, pattern.end), ...this.own(pattern.end, p.type?.end ?? p.questionToken?.end ?? pattern.end),
            ...p.initializer ? [...this.put(" = ", p.initializer), ...this.bare(p.initializer)] : []];
    }
    // ---------------------------------------------------------------------------------------------------- loops
    /** What a loop's one variable is, where it has one. */
    turned(node) {
        const made = ts.isVariableDeclarationList(node.initializer) && node.initializer.declarations.length === 1 ? node.initializer.declarations[0].name : null;
        return made && !ts.isIdentifier(made) ? made : null;
    }
    canLoop(node) {
        const pattern = this.turned(node);
        if (!pattern || node.awaitModifier || this.makes(node.statement, namesIn(pattern)))
            return false;
        if (ts.isObjectBindingPattern(pattern))
            return this.canRead(pattern);
        if (this.isOfLists(node))
            return this.canRead(pattern);
        const [, second] = pattern.elements, apart = second && ts.isBindingElement(second) && !ts.isIdentifier(second.name) ? second.name : null;
        return this.isPair(pattern) && !!this.forms.entries(node) && (!apart || this.canRead(apart)) || this.isPair(pattern) && (!apart || this.canRead(apart)) && (!!apart && this.kindOf(this.mapOf(node.expression)) === "map" || !!this.entriesOf(node.expression));
    }
    /** Whether a loop goes over lists, each with what `[a, b]` names in it. */
    isOfLists(node) {
        if (this.copiesMap(node))
            return false;
        const each = this.kindOf(node.expression) === "list" ? this.checker.getIndexTypeOfType(this.typeOf(node.expression), ts.IndexKind.Number) : undefined;
        return !!each && !(each.flags & ts.TypeFlags.Never) && this.isList(each);
    }
    /** Whether a loop goes over a copy of a Map's pairs: `for (const [id, unit] of [...this.byId])`. */
    copiesMap(node) {
        const pairs = mapCopied(node.expression);
        return pairs?.mode === "entries" && this.kindOf(pairs.target) === "map";
    }
    /** `[key, value]`, both or one of them. */
    isPair(pattern) {
        const [first] = pattern.elements;
        return pattern.elements.length <= 2 && pattern.elements.every(e => ts.isOmittedExpression(e) || !e.dotDotDotToken && !e.initializer) && !!first && (ts.isOmittedExpression(first) || ts.isIdentifier(first.name));
    }
    /** The list of `list.entries()`. */
    entriesOf(e) {
        return ts.isCallExpression(e) && !e.arguments.length && ts.isPropertyAccessExpression(e.expression) && !e.expression.questionDotToken && e.expression.name.text === "entries"
            && this.kindOf(e.expression.expression) === "list" ? e.expression.expression : null;
    }
    mapOf(e) {
        const pairs = mapCopied(e);
        return pairs?.mode === "entries" ? pairs.target : ts.isCallExpression(e) && !e.arguments.length && ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === "entries" ? e.expression.expression : e;
    }
    kindOf(e) {
        const type = this.typeOf(e), name = type.getSymbol()?.getName() ?? "";
        return this.isList(type) ? "list" : /^(Readonly)?Map$/.test(name) ? "map" : /^(Readonly)?Set$/.test(name) ? "set" : null;
    }
    /** Whether `list` is objects that a `splice` takes out, each of which a loop may change: `for (const hit of this.hits.splice(0))`. Or new ones that its lines do change, by the variable `by`. */
    takesObjects(list, by, body) {
        const isNew = !isCut(list) && !!by && isMade(list, call => this.checker.getResolvedSignature(call)?.declaration?.getSourceFile().isDeclarationFile === false);
        if (!isNew && !isCut(list) || this.kindOf(list) !== "list")
            return false;
        const of = this.checker.getIndexTypeOfType(this.typeOf(list), ts.IndexKind.Number);
        if (!of || !this.isObjects(this.checker.getNonNullableType(of)))
            return false;
        return !isNew || this.isPlain(of) && changesIn(body, new Set(namesIn(by).map(n => this.checker.getSymbolAtLocation(n))), this.checker);
    }
    /** Whether `type` is objects or lists that are the match's as they are, and no entity, which is the same one wherever it is. */
    isPlain(type) {
        const t = this.checker.getNonNullableType(type), by = t.getSymbol()?.valueDeclaration;
        return t.isUnion() ? t.types.every(one => this.isPlain(one)) : this.isList(t) || !!(t.flags & ts.TypeFlags.Object) && (!by || !ts.isClassLike(by) || this.members.kindOf(by) === "plain");
    }
    /** The object that the line `node` changes which a list's `sort` or `filter` picks: `[...this.units].sort(byHp)[0]!` */
    pickIn(node) {
        const pick = this.pages || this.eachOf(node) ? null : pickedBy(node);
        return pick && !this.keptAs.has(pick) && this.isPlain(this.checker.getTypeAtLocation(pick)) ? pick : null;
    }
    /** The loop `node` over `list`, which is in a variable of its own where a `splice` gives it: `{ const given1 = this.hits.splice(0); for (const hit of given1) ... }`. */
    keptFirst(node, list, by, body, loop) {
        return this.takesObjects(list, by, body) ? this.inVariable(node, list, loop) : loop();
    }
    /** ...and any other line `node`, with what it has of `list` in a variable. */
    inVariable(node, list, loop) {
        const name = this.name(list), made = [...this.put(`{ const ${name} = `, node), ...this.bare(list), ...this.put("; ", node)];
        this.keptAs.set(list, name);
        const all = [...made.map(p => p.own ? p : { ...p, text: p.text.replace(/\n/g, " ") }), ...loop(), ...this.close(" }", node)];
        this.keptAs.delete(list);
        return all;
    }
    loop(node) {
        const pattern = this.turned(node), start = node.getStart(this.file), at = pattern.getStart(this.file), object = ts.isArrayBindingPattern(pattern) ? this.forms.entries(node) : null;
        if (object) { // for (const [kind, stat] of Object.entries(STATS))
            const [first, second] = pattern.elements.map(e => ts.isBindingElement(e) ? e.name : undefined), key = this.oneOf(first, node.statement, pattern), value = second && this.oneOf(second, node.statement, pattern), of = object.getText(this.file);
            return [...this.own(start, at), ...key.name, ...this.ends(at, pattern.end), ...this.put(" of Object.keys(", object), ...this.ends(pattern.end, object.getStart(this.file)), ...this.bare(object), ...this.ends(object.end, node.expression.end), ...this.put(")", object),
                ...this.own(node.expression.end, node.statement.getStart(this.file)), ...this.turn(node.statement, [...value ? [...this.put("const ", second), ...value.name, ...this.put(` = ${of}[`, second), ...key.name, ...this.put(` as keyof typeof ${of}]; `, second)] : [], ...key.first, ...value?.first ?? []])];
        }
        const list = ts.isArrayBindingPattern(pattern) ? this.entriesOf(node.expression) : null;
        if (list) { // for (const [i, unit] of this.units.entries())
            const [first, second] = pattern.elements.map(e => ts.isBindingElement(e) ? e.name : undefined);
            const value = this.oneOf(second, node.statement, pattern), count = this.countOf(first, node.statement);
            return [...count.before, ...this.own(start, at), ...value.name, ...this.ends(at, pattern.end), ...this.own(pattern.end, node.expression.getStart(this.file)), ...this.bare(list), ...this.ends(list.end, node.expression.end),
                ...this.own(node.expression.end, node.statement.getStart(this.file)), ...this.turn(node.statement, [...count.first, ...value.first]), ...count.after];
        }
        const apart = ts.isArrayBindingPattern(pattern) && !this.isOfLists(node) ? pattern.elements[1].name : pattern, from = apart.getStart(this.file), name = this.name(apart);
        return [...this.own(start, from), ...this.put(name, apart), ...this.ends(from, apart.end), ...this.own(apart.end, node.expression.pos), ...this.of(node.expression),
            ...this.own(node.expression.end, node.statement.getStart(this.file)), ...this.turn(node.statement, this.starts(apart, name, node.statement))];
    }
    /** The name a loop has its value by, and the lines that say `given`'s own names first: one that is set is each turn's own. */
    oneOf(given, body, at) {
        if (!given)
            return { name: this.put(this.name(at), at), first: [] };
        if (ts.isIdentifier(given) && !this.isSet(given, body))
            return { name: this.own(given.getStart(this.file), given.end), first: [] };
        const name = this.name(given);
        return { name: this.put(name, given), first: ts.isIdentifier(given) ? [...this.put("let ", given), ...this.list([{ name: given, as: this.put(name, given) }]), ...this.put("; ", given)] : this.starts(given, name, body) };
    }
    /** The count of a loop's turns, `given`. */
    countOf(given, body) {
        if (!given)
            return { before: [], first: [], after: [] };
        const { name, first } = this.oneOf(given, body, given);
        return { before: [...this.put("{ let ", given), ...name, ...this.put(`: ${COUNT} = -1; `, given)], first: [...name, ...this.put("++; ", given), ...first], after: this.put(" }", given) };
    }
    /** `this.items.forEach((item, i) => { ... });`, where a loop does the same: a line, or all that the function of another one does. */
    eachOf(node) {
        let known = this.eachs.get(node);
        if (known === undefined)
            this.eachs.set(node, known = this.eachRead(node));
        return known;
    }
    eachRead(node) {
        const call = bare(ts.isExpressionStatement(node) ? node.expression : node);
        if (!ts.isCallExpression(call) || call.questionDotToken || call.arguments.length !== 1 || !ts.isPropertyAccessExpression(call.expression) || call.expression.name.text !== "forEach")
            return null;
        const f = bare(call.arguments[0]), list = call.expression.expression, over = this.kindOf(list), maybe = !!call.expression.questionDotToken;
        const runs = over && (ts.isIdentifier(f) || ts.isPropertyAccessExpression(f)) && (!maybe || this.stays(list)) ? this.functions?.handed(f) : null;
        if (runs)
            return { over: over, list, maybe, body: f, runs, value: undefined, key: undefined, leaves: [] };
        if (!over || !ts.isArrowFunction(f) && !(ts.isFunctionExpression(f) && !f.name && !f.asteriskToken && !asksItself(f.body)) || f.modifiers?.length || maybe && !this.stays(list))
            return null;
        const [value, key, more] = f.parameters;
        if (more || f.parameters.some(p => p.dotDotDotToken || p.initializer || p.questionToken) || key && (over === "set" || !ts.isIdentifier(key.name)))
            return null;
        // ([...this.byId].forEach(([id, unit]) => ...) is a loop over the Map's pairs)
        const pairs = !key && value && ts.isArrayBindingPattern(value.name) && this.isPair(value.name) ? mapCopied(list) : null, [id, of] = pairs?.mode === "entries" && this.kindOf(pairs.target) === "map" ? value.name.elements.filter(ts.isBindingElement) : [];
        const pair = !!id && !!of && ts.isIdentifier(id.name) && (ts.isIdentifier(of.name) || this.canRead(of.name));
        if (!pair && value && !ts.isIdentifier(value.name) && !this.canRead(value.name))
            return null;
        // (`units.forEach(units => ...)`: the loop's own name would be the one it's over)
        const names = f.parameters.flatMap(p => namesIn(p.name)), leaves = this.leavesOf(f.body);
        if (!leaves || this.uses(list, names))
            return null;
        if (pair)
            return { over: "map", list, maybe, body: f.body, value: of.name, key: id.name, leaves };
        return { over, list, maybe, body: f.body, value: value?.name, key: key?.name, leaves };
    }
    /** Whether `list` reads a variable that has one of `names`, and isn't its own (`list.filter(v => v > 1)`). */
    uses(list, names) {
        const of = (n) => {
            if (!ts.isIdentifier(n))
                return !!ts.forEachChild(n, of);
            if (ts.isPropertyAccessExpression(n.parent) && n.parent.name === n || !names.some(o => o.text === n.text))
                return false;
            const made = this.checker.getSymbolAtLocation(n)?.valueDeclaration;
            return !made || !(made.pos >= list.pos && made.end <= list.end);
        };
        return of(list);
    }
    /** The returns in `body`, each of which ends the turn: null where one is in another loop, which it would go on with. */
    leavesOf(body) {
        const found = [];
        const look = (n, looped) => {
            if (ts.isFunctionLike(n) || ts.isClassLike(n))
                return true;
            if (ts.isReturnStatement(n)) {
                found.push(n);
                return !looped;
            }
            // (A forEach in it is one more: its returns are its own function's)
            return !ts.forEachChild(n, c => !look(c, looped || ts.isIterationStatement(n, false)));
        };
        return look(body, false) ? found : null;
    }
    /** `this.items.forEach(show)`: each turn calls it, with as many as it takes. */
    eachRuns(node, { over, list, maybe, body }, l) {
        const [one, by] = [0, 1].map(i => l.f.parameters[i] ? this.name(l.f.parameters[i].name) : null), value = one ?? this.name(list), isMap = over === "map", counts = by && !isMap;
        const turn = `${this.headOf(node, l, l.f.parameters.length)}${[one, by].filter(n => n).join(", ")}); }`;
        return [...this.put(`${maybe ? "{ if (" : ""}`, node), ...maybe ? [...this.bare(list), ...this.put(" != null) ", node)] : [],
            ...this.put(`${counts ? `{ let ${by}: ${COUNT} = -1; ` : ""}for (const ${by && isMap ? `[${by}, ${value}]` : value} of ${over === "list" ? NO_FURTHER : ""}`, node), ...this.bare(list),
            ...this.put(`${isMap && !by ? ".values()" : ""}) { ${counts ? `${by}++; ` : ""}${turn}${counts ? " }" : ""}${maybe ? " }" : ""}`, body), ...this.ends(list.end, node.end)];
    }
    each(node, each) {
        const { list, maybe } = each;
        return maybe ? this.eachLoop(node, each) : this.keptFirst(node, list, each.value, each.body, () => this.eachLoop(node, each));
    }
    eachLoop(node, each) {
        const { over, list, maybe, body, value, key, leaves } = each;
        if (each.runs)
            return this.eachRuns(node, each, each.runs);
        const one = this.oneOf(value, body, list), count = this.countOf(over === "list" ? key : undefined, body);
        const by = over === "map" && key ? this.oneOf(key, body, key) : null;
        for (const r of leaves)
            this.turns.add(r);
        const turn = this.turn(body, [...count.first, ...by?.first ?? [], ...one.first]);
        for (const r of leaves)
            this.turns.delete(r);
        // (`{`: an `else` after it is of the `if` around it)
        return [...maybe ? [...this.put("{ if (", node), ...this.bare(list), ...this.put(" != null) ", node)] : [], ...count.before, ...this.put(by ? "for (const [" : "for (const ", node), ...by ? [...by.name, ...this.put(", ", node)] : [],
            ...one.name, ...this.put(`${by ? "]" : ""} of ${over === "list" ? NO_FURTHER : ""}`, node), ...this.bare(list), ...this.put(over === "map" && !by ? ".values()) " : ") ", node),
            ...this.ends(list.end, body.getStart(this.file)), ...turn, ...count.after, ...maybe ? this.put(" }", node) : [], ...this.ends(body.end, node.end)];
    }
    /** `return;` in a `forEach`: on with the next. What it gives is nobody's, and is worked out where it runs something. */
    turnEnds(node) {
        const { expression: gives } = node;
        return gives && runsIn(gives) ? [...this.put("{ ", node), ...this.of(gives), ...this.put("; continue; }", node)] : [...this.put("continue;", node), ...this.ends(node.getStart(this.file), node.end)];
    }
    // ---------------------------------------------------------------------------------------------------- getters, setters and # names
    /** Whether `node` is one, or reads or sets one. */
    isMember(node) {
        if (this.pages) {
            const place = setIn(node), read = !place && ts.isPropertyAccessExpression(node) && !isPlaceOf(node) ? node : null;
            const of = place || read ? this.members.at((place ?? read)) : null;
            return !!of?.simulated && (place ? of.set : of.get);
        }
        if (ts.isPrivateIdentifier(node))
            return !!this.members.hash(node);
        if (ts.isAccessor(node)) {
            const kind = ts.isClassLike(node.parent) && !decorated(node) ? this.members.kindOf(node.parent) : null;
            return kind === "simulated" || kind === "plain" && ts.isSetAccessor(node);
        }
        if (ts.isBinaryExpression(node) && ts.isPrivateIdentifier(node.left))
            return !!this.members.hash(node.left);
        if (ts.isExpressionStatement(node))
            return this.lineOf(node) !== null;
        if (ts.isPropertySignature(node))
            return this.members.isFaced(node);
        const set = setIn(node);
        if (set)
            return !!this.members.at(set);
        if (!ts.isPropertyAccessExpression(node))
            return false;
        const of = this.members.at(node);
        return !!of && (!of.get || !!of.unread || !!this.members.read(of) || !!this.fieldAt(node, of)) && !isPlaceOf(node);
    }
    /** The field that the match reads for the getter `of`. (`super.items` is no field) */
    fieldAt(at, of) {
        return isMatchs(at, this.functions?.reached) && !(ts.isPropertyAccessExpression(at) && at.expression.kind === ts.SyntaxKind.SuperKeyword) ? this.members.fieldOf(of) : null;
    }
    /** Whether a getter gives something here, which is said at `at` where it doesn't. */
    gives(of, at) {
        const why = of.unread ?? (of.get ? "" : `${of.own} can only be set. Add get ${of.own}().`);
        if (!why || of.get && !isMatchs(at, this.functions?.reached))
            return true;
        this.members.say(at, why);
        return false;
    }
    ofMember(node) {
        const start = node.getStart(this.file);
        if (ts.isPrivateIdentifier(node)) {
            const { name } = this.members.hash(node);
            // (Before the name alone: `static #count`)
            return [...this.put(`${ts.isClassElement(node.parent) ? `private ${marked("#", name)}` : ""}${name[0]}`, node), ...this.close(name.slice(1), node)];
        }
        if (ts.isAccessor(node))
            return this.method(node);
        if (ts.isPropertySignature(node)) { // up: boolean; of an interface whose classes have a setter for it
            const text = this.own(start, node.end), ended = /[;,]$/.test(node.getText(this.file));
            return [...text, ...this.close(`${ended ? "" : ";"} ${this.members.setter(node.name.getText(this.file))}(v: ${flat(node.type.getText(this.file))}): void;`, node)];
        }
        if (ts.isExpressionStatement(node))
            return this.line(node);
        const place = setIn(node);
        if (place)
            return this.setter(node, place, this.members.at(place));
        if (ts.isBinaryExpression(node)) { // #hp in unit
            this.members.say(node, `The match can't ask for ${node.left.getText(this.file)}. Use instanceof.`);
            return this.put("true", node);
        }
        const read = node, of = this.members.at(read);
        if (!this.gives(of, read.name))
            return this.own(start, node.end);
        const field = this.fieldAt(read, of);
        return field ? [...this.of(read.expression, start), ...this.own(read.expression.end, read.name.getStart(this.file)), ...this.put(field, read.name)] : this.reads(read);
    }
    /** `unit.hp()` for `unit.hp`, and what TypeScript knows it to be there where that is less than what the getter gives. */
    reads(node) {
        const gives = this.checker.getTypeOfSymbol(this.checker.getSymbolAtLocation(node.name)), is = this.checker.getTypeAtLocation(node);
        const sure = this.members.at(node).simulated && !isAsked(node) && !(is.flags & ts.TypeFlags.Never) && this.checker.getNonNullableType(gives) !== gives && this.checker.getNonNullableType(is) === is;
        return [...this.within(node), ...this.close(`${this.members.read(this.members.at(node))}${sure ? "!" : ""}`, node)];
    }
    /** `get hp(): i32 { ... }` as a method hp(), and `set hp(v: i32) { ... }` as set_hp(v: i32). */
    method(node) {
        const start = node.getStart(this.file), at = node.name.getStart(this.file), isGet = ts.isGetAccessor(node), name = this.members.nameOf(node.name);
        const word = this.keyword(node), hidden = ts.isPrivateIdentifier(node.name) ? "private " : word.start === start ? "public " : "";
        const first = [...this.own(start, word.start), ...hidden ? [{ text: hidden, from: word.start, own: false }] : [], ...this.ends(word.end, at)];
        const as = isGet ? name : this.members.setter(name), named = [...this.put(`${marked(isGet ? "get" : "set", name)}${isGet && ts.isIdentifier(node.name) ? "" : as}`, node.name),
            ...isGet && ts.isIdentifier(node.name) ? this.own(at, node.name.end) : []];
        const body = [...first, ...named];
        let from = node.name.end;
        for (const p of node.parameters) {
            body.push(...this.own(from, p.pos), ...this.of(p));
            // set hp(v) { ... }: TypeScript has the getter's type for it
            const get = !p.type && ts.isClassLike(node.parent) ? node.parent.members.find((m) => ts.isGetAccessor(m) && this.members.nameOf(m.name) === name) : undefined;
            const type = get?.type ? flat(get.type.getText(this.file)) : get && this.functions && this.untyped?.of(get, this.functions);
            if (type)
                body.push(...this.close(`: ${type}`, p));
            from = p.end;
        }
        if (node.type) {
            body.push(...this.own(from, node.type.end), ...this.isOpen(node) ? this.close(" | undefined", node.type) : []);
            from = node.type.end;
        }
        if (!node.body)
            return [...body, ...isGet ? [] : this.nothing(from), ...this.own(isGet ? from : this.after(from), node.end)];
        // (Its parameter may be taken apart: a method's is, as its first line)
        const apart = node.parameters.filter(p => this.taken.has(p)), open = node.body.getStart(this.file), given = isGet && this.functions ? this.untyped?.of(node, this.functions) : null;
        return [...body, ...this.own(from, open), ...given ? this.put(`: ${given} `, node.name) : [], ...apart.length ? this.block(node.body, apart.flatMap(p => this.starts(p.name, this.taken.get(p), node.body))) : this.bare(node.body), ...this.own(node.body.end, node.end)];
    }
    /** After an abstract setter's `)`: it gives nothing. */
    nothing(from) {
        const to = this.after(from);
        return [...this.own(from, to), { text: ": void", from: to - 1, own: false }];
    }
    after(from) {
        return this.file.text.indexOf(")", from) + 1;
    }
    /** Where an accessor's `get` or `set` is. */
    keyword(node) {
        const word = node.getChildren(this.file).find(c => c.kind === ts.SyntaxKind.GetKeyword || c.kind === ts.SyntaxKind.SetKeyword);
        return { start: word.getStart(this.file), end: word.end };
    }
    /** `unit.set_hp(value)` */
    calls(place, of, value) {
        const { expression: on, name } = place;
        return [...this.bare(on), ...this.own(on.end, name.getStart(this.file)), ...this.put(`${this.members.setter(of.name)}(`, name), ...value, ...this.close(")", place)];
    }
    /** What a place that is set has before: `unit.hp()`. */
    had(place, of) {
        return this.gives(of, place.name) ? this.reads(place) : this.within(place);
    }
    setter(node, place, of) {
        const isPages = !isMatchs(node, this.functions?.reached) || !this.ofMatch(node);
        if (!of.set || of.mixed && !isPages) { // (Where it has a getter alone TypeScript says so)
            this.members.say(place.name, of.mixed ?? `${of.own} has no setter. Add set ${of.own}(v).`, !of.mixed);
            return ts.isBinaryExpression(node) ? this.bare(node.right) : this.within(place);
        }
        const value = this.valueOf(node, place, of, isPages);
        if (value && (isPages || this.isUnused(node)))
            return isPages ? [...this.put("(", node), ...this.calls(place, of, value), ...this.close(" as any)", node)] : this.calls(place, of, value);
        this.members.say(node, `${place.name.text} has a setter. Set it on a line of its own.`);
        return ts.isBinaryExpression(node) ? this.bare(node.right) : this.had(place, of);
    }
    /** Whether the class `node` is in is one the match may have. */
    ofMatch(node) {
        const of = ts.findAncestor(node, ts.isClassLike);
        return of ? !!this.members.kindOf(of) : isMatchs(node, this.functions?.reached);
    }
    /** What `unit.hp += 2` or `unit.hp++` sets: null where only a line of its own can say it. */
    valueOf(node, place, of, isPages) {
        if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken)
            return [...this.ends(place.end, node.right.getStart(this.file)), ...this.bare(node.right)];
        if (!isPages && (!this.isSteady(place) || isShort(node)))
            return null;
        return [...this.had(place, of), ...this.more(node)];
    }
    /** ` + (2)` of `unit.hp += 2`, and ` + 1` of `unit.hp++`. */
    more(node) {
        if (!ts.isBinaryExpression(node))
            return this.put(node.operator === ts.SyntaxKind.PlusPlusToken ? " + 1" : " - 1", node);
        const { operatorToken, right } = node, simple = ts.isNumericLiteral(right) || ts.isIdentifier(right) || ts.isPropertyAccessExpression(right) || ts.isCallExpression(right);
        return [...this.put(` ${operatorToken.getText(this.file).slice(0, -1)} ${simple ? "" : "("}`, operatorToken), ...this.ends(operatorToken.end, right.getStart(this.file)), ...this.bare(right), ...simple ? [] : this.close(")", right)];
    }
    /** Whether what `place` is on is the same each time it's worked out. */
    isSteady(place) {
        return place.expression.kind === ts.SyntaxKind.SuperKeyword || this.stays(place.expression);
    }
    /** Whether nothing asks for the value of an assignment. */
    isUnused(node) {
        let at = node;
        while (ts.isParenthesizedExpression(at.parent))
            at = at.parent;
        const up = at.parent;
        if (ts.isExpressionStatement(up))
            return true;
        if (ts.isForStatement(up))
            return up.initializer === at || up.incrementor === at;
        if (ts.isBinaryExpression(up) && up.operatorToken.kind === ts.SyntaxKind.CommaToken)
            return up.left === at || this.isUnused(up);
        if (!ts.isArrowFunction(up) || up.body !== at)
            return false;
        const type = this.checker.getContextualType(up), gives = type?.getCallSignatures()[0]?.getReturnType();
        return !!gives && !!(gives.flags & ts.TypeFlags.Void);
    }
    /** `unit.hp ??= 3;` and `next().hp += 1;`, which are more lines than one. */
    lineOf(node) {
        const set = bare(node.expression), place = setIn(set), of = place && this.members.at(place);
        if (!place || !of?.set || of.mixed || !isMatchs(node, this.functions?.reached) || !this.ofMatch(node))
            return null;
        const e = set;
        if (ts.isBinaryExpression(set) && e.operatorToken.kind === ts.SyntaxKind.EqualsToken || this.isSteady(place) && !isShort(set))
            return null;
        return { set: e, place, of };
    }
    line(node) {
        const { set, place, of } = this.lineOf(node), on = place.expression, dot = this.own(on.end, place.name.getStart(this.file));
        const steady = this.isSteady(place), name = steady ? "" : this.name(on), its = steady ? this.bare(on) : this.put(name, on);
        this.gives(of, place.name);
        const had = [...its, ...dot, ...this.put(`${of.name}${this.members.read(of)}`, place.name)];
        const calls = (value) => [...its, ...dot, ...this.put(`${this.members.setter(of.name)}(`, place.name), ...value, ...this.close(");", node)];
        const op = ts.isBinaryExpression(set) ? set.operatorToken.kind : null, right = ts.isBinaryExpression(set) ? [...this.ends(place.end, set.right.getStart(this.file)), ...this.bare(set.right)] : [];
        const line = op === ts.SyntaxKind.QuestionQuestionEqualsToken ? [...this.put("if (", node), ...had, ...this.put(" == null) ", node), ...calls(right)]
            : op === ts.SyntaxKind.BarBarEqualsToken ? [...this.put("if (!", node), ...had, ...this.put(") ", node), ...calls(right)]
                : op === ts.SyntaxKind.AmpersandAmpersandEqualsToken ? [...this.put("if (", node), ...had, ...this.put(") ", node), ...calls(right)]
                    : calls([...had, ...this.more(set)]);
        return [...this.put("{ ", node), ...steady ? [] : [...this.put(`const ${name} = `, on), ...this.bare(on), ...this.put("; ", on)], ...line, ...this.close(" }", node)];
    }
    // ---------------------------------------------------------------------------------------------------- typeof unit === "undefined"
    isUndefined(node, asked) {
        const { operatorToken: op } = node, is = op.kind === ts.SyntaxKind.EqualsEqualsToken || op.kind === ts.SyntaxKind.EqualsEqualsEqualsToken;
        return [...this.bare(asked.expression), ...this.ends(node.getStart(this.file), node.end), ...this.close(` ${is ? "===" : "!=="} undefined`, node)];
    }
    // ---------------------------------------------------------------------------------------------------- a || b and a && b of objects
    /** Whether `node` is `a || b`, `a ||= b` or `a && b` of objects alone, which JavaScript takes for true wherever there is one, and gives one of them. */
    isThere(node) {
        const { left, right, operatorToken: { kind } } = node, or = kind === ts.SyntaxKind.BarBarToken;
        if (kind === ts.SyntaxKind.BarBarEqualsToken)
            return this.isObjects(this.typeOf(left));
        if (kind === ts.SyntaxKind.QuestionQuestionToken)
            return this.isLine(node);
        return (or || kind === ts.SyntaxKind.AmpersandAmpersandToken) && !this.isTruth(node) && (or ? this.orNone(left) && this.areOne(left, right) : this.isObjects(this.typeOf(right)) && !!this.noneOf(left));
    }
    /** Whether all that is true of `e` is an object: what `||` goes on from it with is what `??` does. */
    orNone(e) {
        const at = bare(e), kind = ts.isBinaryExpression(at) ? at.operatorToken.kind : undefined;
        if (kind === ts.SyntaxKind.AmpersandAmpersandToken)
            return this.orNone(at.right);
        if (kind === ts.SyntaxKind.BarBarToken)
            return this.orNone(at.left) && this.orNone(at.right);
        // (One that TypeScript knows to have none here is what it's declared as still: the match's `this.n = 0` in a method it calls)
        const type = this.typeOf(at), name = type.flags & ts.TypeFlags.Never ? this.checker.getSymbolAtLocation(ts.isPropertyAccessExpression(at) ? at.name : at) : undefined;
        return this.isObjects(name ? this.checker.getNonNullableType(this.checker.getTypeOfSymbol(name)) : type);
    }
    isObjects(type) {
        return !(type.flags & ts.TypeFlags.Never) && (type.isUnion() ? type.types : [type]).every(t => !!(t.flags & ts.TypeFlags.Object) && !t.getCallSignatures().length);
    }
    /** Whether one variable can have either. */
    areOne(a, b) {
        const [first, second] = [bare(a), bare(b)].map(e => this.typeOf(ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? e.right : e));
        return this.checker.isTypeAssignableTo(second, first) || this.checker.isTypeAssignableTo(first, second);
    }
    /** What `e`, an object or none, is where there is none: null where it can be neither one alone. */
    noneOf(e) {
        const type = this.checker.getTypeAtLocation(e), has = (flag) => type.isUnion() && type.types.some(t => !!(t.flags & flag));
        const is = this.isObjects(this.checker.getNonNullableType(type)), none = has(ts.TypeFlags.Null);
        return is && none !== has(ts.TypeFlags.Undefined) ? none ? "null" : "undefined" : null;
    }
    /** Whether `e` is only asked whether it's true, as a condition is, or is a line whose answer is nobody's. */
    isTruth(e) {
        let at = e;
        while (ts.isParenthesizedExpression(at.parent))
            at = at.parent;
        const up = at.parent;
        if (ts.isBinaryExpression(up)) {
            const { kind } = up.operatorToken;
            if (kind === ts.SyntaxKind.AmpersandAmpersandToken)
                return up.left === at || this.isTruth(up);
            return kind === ts.SyntaxKind.BarBarToken || kind === ts.SyntaxKind.CommaToken ? this.isTruth(up) : false;
        }
        if (ts.isConditionalExpression(up))
            return up.condition === at || this.isTruth(up);
        if (ts.isArrowFunction(up))
            return ts.isCallExpression(up.parent) && ts.isPropertyAccessExpression(up.parent.expression) && TESTS.has(up.parent.expression.name.text);
        return ts.isExpressionStatement(up) || ts.isIfStatement(up) || ts.isWhileStatement(up) || ts.isDoStatement(up) || ts.isForStatement(up)
            || ts.isPrefixUnaryExpression(up) && up.operator === ts.SyntaxKind.ExclamationToken;
    }
    /** Whether `e` is a line, or a part of one, whose answer is nobody's: `this.near ?? this.say("alone");` */
    isLine(e) {
        let at = e;
        while (ts.isParenthesizedExpression(at.parent))
            at = at.parent;
        const up = at.parent;
        if (ts.isBinaryExpression(up))
            return (up.operatorToken.kind === ts.SyntaxKind.CommaToken || up.right === at && isEither(up.operatorToken.kind)) && this.isLine(up);
        if (ts.isConditionalExpression(up))
            return up.condition !== at && this.isLine(up);
        return ts.isExpressionStatement(up) || ts.isForStatement(up) && up.condition !== at || ts.isArrowFunction(up) && ts.isCallExpression(up.parent) && ts.isPropertyAccessExpression(up.parent.expression) && up.parent.expression.name.text === "forEach";
    }
    /** `a ?? b` for `a || b`, `a ? b : null` for `a && b`, and `a == null && b` for a line that is `a ?? b`. */
    there(node) {
        if (node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
            const { left, right } = node, held = ts.isBinaryExpression(left) || ts.isConditionalExpression(left);
            return [...this.put(held ? "(" : "", left), ...this.bare(left), ...this.close(`${held ? ")" : ""} == null`, left), ...this.ends(left.end, right.getStart(this.file)), ...this.put(" && ", right), ...this.bare(right)];
        }
        const { left, right, operatorToken: op } = node, none = op.kind === ts.SyntaxKind.AmpersandAmpersandToken ? this.noneOf(left) : null;
        const all = none ? this.eitherOf(left, right, none) : [...op.kind === ts.SyntaxKind.BarBarToken ? this.first(left) : this.bare(left), ...this.own(left.end, op.getStart(this.file)),
            ...this.put(op.kind === ts.SyntaxKind.BarBarToken ? "??" : "??=", op), ...this.own(op.end, right.getStart(this.file)), ...this.apart(right)];
        this.names.set(all.map(p => p.text).join(""), node.getText(this.file));
        return ts.isBinaryExpression(node.parent) && isEither(node.parent.operatorToken.kind) ? [...this.put("(", node), ...all, ...this.close(")", node)] : all;
    }
    eitherOf(asked, then, none) {
        return [...this.put("(", asked), ...this.bare(asked), ...this.ends(asked.end, then.getStart(this.file)), ...this.put(" ? ", then), ...this.bare(then), ...this.close(` : ${none})`, then)];
    }
    /** What is before a `??` that was a `||`: `on && this.slot` is no false there. */
    first(e) {
        const at = bare(e);
        if (!ts.isBinaryExpression(at))
            return this.bare(e);
        if (at.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
            const { left, right } = at, inner = bare(right);
            return [...this.put("(", at), ...this.bare(left), ...this.ends(left.end, right.getStart(this.file)), ...this.put(" ? ", right), ...ts.isBinaryExpression(inner) ? this.first(right) : this.bare(right), ...this.close(" : null)", at)];
        }
        return at.operatorToken.kind === ts.SyntaxKind.BarBarToken ? [...this.put("(", at), ...this.first(at.left), ...this.ends(at.left.end, at.right.getStart(this.file)), ...this.put(" ?? ", at.right), ...this.first(at.right), ...this.close(")", at)] : this.apart(e);
    }
    /** `e` beside a `??`, which takes no `&&` and no `||` there without parentheses. */
    apart(e) {
        return ts.isBinaryExpression(e) && isEither(e.operatorToken.kind) && !this.isThere(e) ? [...this.put("(", e), ...this.bare(e), ...this.close(")", e)] : this.bare(e);
    }
    // ---------------------------------------------------------------------------------------------------- [a, b] = [b, a]
    canSet(node) {
        const e = bare(node.expression);
        if (!ts.isBinaryExpression(e) || e.operatorToken.kind !== ts.SyntaxKind.EqualsToken)
            return false;
        const { left, right } = e, place = (t) => ts.isIdentifier(t) || ts.isPropertyAccessExpression(t) || ts.isElementAccessExpression(t);
        if (ts.isArrayLiteralExpression(left)) {
            // ([this.n = 1] = list, where one it lacks is undefined and one that is null is no other)
            const given = ts.isArrayLiteralExpression(right) ? right.elements : null, may = given ? null : this.typeOf(right).getNumberIndexType();
            return left.elements.length > 0 && left.elements.every((to, i) => ts.isOmittedExpression(to) || place(settled(to).to) && (!settled(to).falls || !!given?.[i] && !this.isMaybe(this.checker.getTypeAtLocation(given[i]), ts.TypeFlags.Undefined) || !!may && !this.isMaybe(may, ts.TypeFlags.Null)))
                && (given ? given.length >= left.elements.length && !given.some(x => ts.isSpreadElement(x) || ts.isOmittedExpression(x)) : this.kindOf(right) === "list");
        }
        // (What may be null as well as undefined is null to the match, and `=` is for undefined alone)
        const type = this.typeOf(right), falls = (name) => !this.mayBe(type, name, ts.TypeFlags.Null) || !this.mayBe(type, name, ts.TypeFlags.Undefined);
        return ts.isObjectLiteralExpression(left) && left.properties.length > 0 && left.properties.every(p => ts.isPropertyAssignment(p) ? ts.isIdentifier(p.name) && place(settled(p.initializer).to) && (!settled(p.initializer).falls || falls(p.name.text))
            : ts.isShorthandPropertyAssignment(p) && (!p.objectAssignmentInitializer || falls(p.name.text)));
    }
    /** Every value first, and then each in its place. */
    sets(node) {
        const { left, right } = bare(node.expression), type = this.typeOf(right);
        const open = [...this.put("{ ", node), ...this.ends(node.getStart(this.file), right.getStart(this.file))], close = [...this.put("}", node), ...this.ends(right.end, node.end)];
        const set = (to, as) => {
            const place = bare(to), of = ts.isPropertyAccessExpression(place) ? this.members.at(place) : null;
            if (of?.mixed)
                this.members.say(to, of.mixed);
            return [...of?.set ? this.calls(place, of, as) : [...this.bare(to), ...this.put(" = ", to), ...as], ...this.put("; ", to)];
        };
        if (ts.isArrayLiteralExpression(left) && ts.isArrayLiteralExpression(right)) {
            // (A literal is the same wherever it's written, and takes its place's type there)
            const values = right.elements.map(e => isLiteral(e) ? { as: this.bare(e), first: [] } : (name => ({ as: this.put(name, e), first: [...this.put(`const ${name} = `, e), ...this.bare(e), ...this.put("; ", e)] }))(this.name(e)));
            return [...open, ...values.flatMap(v => v.first), ...left.elements.flatMap((to, i) => ts.isOmittedExpression(to) ? [] : set(settled(to).to, values[i].as)), ...close];
        }
        const name = this.name(right), from = this.put(name, right);
        const lines = ts.isArrayLiteralExpression(left) ? left.elements.flatMap((e, i) => {
            if (ts.isOmittedExpression(e))
                return [];
            const { to, falls } = settled(e), value = [...from, ...this.put(`[${i}]`, e)];
            return set(to, falls ? this.or(value, falls) : value);
        })
            : left.properties.flatMap(p => {
                const field = p.name.text, value = [...from, ...this.put(`.${field}`, p)];
                const { to, falls } = ts.isPropertyAssignment(p) ? settled(p.initializer) : { to: null, falls: p.objectAssignmentInitializer };
                if (to)
                    return set(to, falls && this.mayBe(type, field, ts.TypeFlags.Undefined) ? this.or(value, falls) : value);
                return [...this.own(p.name.getStart(this.file), p.name.end), ...this.put(" = ", p), ...falls && this.mayBe(type, field, ts.TypeFlags.Undefined) ? this.or(value, falls) : value, ...this.put("; ", p)];
            });
        return [...open, ...this.put(`const ${name} = `, right), ...this.bare(right), ...this.put("; ", right), ...lines, ...close];
    }
}
function bare(e) {
    while (ts.isParenthesizedExpression(e))
        e = e.expression;
    return e;
}
/** The call that `void this.later()` is, whose answer is nobody's. */
function unasked(e) {
    const at = bare(e), call = ts.isVoidExpression(at) ? bare(at.expression) : at;
    return call !== at && ts.isCallExpression(call) ? call : null;
}
/** `this.n = 1` in a pattern that sets: where it goes, and what that is for undefined. */
function settled(e) {
    return ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.EqualsToken ? { to: e.left, falls: e.right } : { to: e };
}
/** `a ? b : c` or `a ?? b`, one of two. */
function isChoice(e) {
    return ts.isConditionalExpression(e) || ts.isBinaryExpression(e) && isEither(e.operatorToken.kind);
}
function isEither(kind) {
    return kind === ts.SyntaxKind.AmpersandAmpersandToken || kind === ts.SyntaxKind.BarBarToken || kind === ts.SyntaxKind.QuestionQuestionToken;
}
/** What `typeof unit === "undefined"` asks of, the same as `unit === undefined` for any name there is. */
function typeAsked(node) {
    if (![ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(node.operatorToken.kind))
        return null;
    const sides = [bare(node.left), bare(node.right)];
    return sides.some(e => ts.isStringLiteralLike(e) && e.text === "undefined") ? sides.find(ts.isTypeOfExpression) ?? null : null;
}
/** The place an assignment, a `++` or a `--` sets, where that is a member of something. */
function setIn(node) {
    const to = ts.isBinaryExpression(node) && isAssignment(node.operatorToken.kind) ? node.left : (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) && isStep(node.operator) ? node.operand : null;
    const place = to && bare(to);
    return place && ts.isPropertyAccessExpression(place) ? place : null;
}
/** Whether `node` is the place that the line around it sets. */
function isPlaceOf(node) {
    let at = node;
    while (ts.isParenthesizedExpression(at.parent))
        at = at.parent;
    return setIn(at.parent) === node;
}
/** Whether the line asks if `node` is there: `unit.next?.hp`, `unit.next === null`, `unit.next ?? unit`. */
function isAsked(node) {
    let at = node;
    while (ts.isParenthesizedExpression(at.parent))
        at = at.parent;
    const up = at.parent;
    return (ts.isPropertyAccessExpression(up) || ts.isElementAccessExpression(up)) && !!up.questionDotToken && up.expression === at || ts.isBinaryExpression(up) && (up.left === at && up.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
        || [ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(up.operatorToken.kind));
}
/** `??=`, `||=` or `&&=`, which may set nothing. */
export function isShort(node) {
    return ts.isBinaryExpression(node) && [ts.SyntaxKind.QuestionQuestionEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken].includes(node.operatorToken.kind);
}
function flat(text) {
    return text.replace(/\/\/.*/g, "").replace(/\s+/g, " ");
}
function nameOf(e) {
    return (e.propertyName ?? e.name).text;
}
function namesIn(pattern) {
    return ts.isIdentifier(pattern) ? [pattern] : pattern.elements.flatMap(e => ts.isOmittedExpression(e) ? [] : namesIn(e.name));
}
/** What a loop names each turn's by. */
function loopsBy(node) {
    return ts.isVariableDeclarationList(node.initializer) ? node.initializer.declarations[0]?.name : undefined;
}
/** Whether `node` runs something as it's worked out, or changes a variable. */
function runsIn(node) {
    return ts.isCallExpression(node) || ts.isNewExpression(node) || ts.isAwaitExpression(node) || writesIn(node) || !!ts.forEachChild(node, runsIn);
}
/** Whether a `function () { ... }` asks for its own `this` or `arguments`, which a loop hasn't. */
function asksItself(node) {
    return node.kind === ts.SyntaxKind.ThisKeyword || ts.isIdentifier(node) && node.text === "arguments" || !!ts.forEachChild(node, asksItself);
}
function isAssignment(kind) {
    return kind >= ts.SyntaxKind.FirstAssignment && kind <= ts.SyntaxKind.LastAssignment;
}
function isStep(operator) {
    return operator === ts.SyntaxKind.PlusPlusToken || operator === ts.SyntaxKind.MinusMinusToken;
}
function isLiteral(e) {
    return ts.isNumericLiteral(e) || ts.isStringLiteralLike(e) || ts.isPrefixUnaryExpression(e) && ts.isNumericLiteral(e.operand)
        || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(e.kind) || ts.isIdentifier(e) && e.text === "undefined";
}
//# sourceMappingURL=rewritten.js.map