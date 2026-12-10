// Reads the simulated classes of a program (notes/three/typescript.md, What you write): each class that extends
// @purrnet/simulation's Simulated or Input, its fields and methods, with what's refused at its place.

import ts from "@typescript/typescript6";
import {
    BOOL, FLOAT, INT, PLAYER, QUAT, TEXT, VEC2, VEC3, VOID,
    docOf, problemAt, purrWord, spoken,
    type MethodKind, type PType, type Problem, type SimClass, type SimField, type SimMethod, type SimParam,
} from "./model.js";

/** Where @purrnet/simulation's own declarations are: what a name of the game's code is checked against. */
const OWN_FILE = /[\\/]simulation[\\/](?:dist|src)[\\/](authoring|math)\.(?:d\.ts|ts)$/;

/** The name @purrnet/simulation exports `symbol` as, or undefined for a symbol of anything else. */
export function ownName(checker: ts.TypeChecker, symbol: ts.Symbol | undefined): string | undefined {
    if (!symbol) return undefined;
    if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    const declaration = symbol.declarations?.[0];
    if (!declaration || !OWN_FILE.test(declaration.getSourceFile().fileName)) return undefined;
    // A member of a namespace (Events.PlayerJoined) is named by its namespace too
    const parent = (symbol as { parent?: ts.Symbol }).parent;
    if (parent && parent.flags & ts.SymbolFlags.Module && !(parent.flags & ts.SymbolFlags.ValueModule && parent.valueDeclaration && ts.isSourceFile(parent.valueDeclaration))) return `${parent.name}.${symbol.name}`;
    return symbol.name;
}

export const EVENTS = ["Started", "EarlySpawned", "Spawned", "Destroyed", "PlayerJoined", "PlayerLeft"] as const;

/** Events' that this machine hears with `@on(...) @local`: the rest are the match's alone. */
const HEARD = ["Spawned", "Destroyed", "PlayerJoined", "PlayerLeft", "Shown", "Hidden"];
/** What this machine alone hears: it starts or stops showing an entity. */
const SHOWN = ["Shown", "Hidden"];

/** A decorator of @purrnet/simulation's on a member: its name, and what it's handed. */
interface Mark {
    readonly name: string;
    readonly node: ts.Decorator;
    readonly args: readonly ts.Expression[];
}

/** What a class extends, among @purrnet/simulation's: what it is to the match. */
const BASES = { Simulated: "simulated", Input: "input", MatchEvent: "event" } as const;

export class Classes {
    readonly all: SimClass[] = [];
    readonly byNode = new Map<ts.ClassDeclaration, SimClass>();
    readonly problems: Problem[] = [];
    /** The methods marked @after or @before, said once every class is read. */
    private readonly orders: { method: SimMethod; marks: Mark[] }[] = [];
    /** Each override of a @simulate or @on method, and what it replaces: an unmarked one runs where that does. */
    private readonly replaces = new Map<SimMethod, SimMethod>();
    /** The class each class under another extends, by its declaration, until every class is found. */
    private readonly above = new Map<SimClass, ts.ClassDeclaration>();

    constructor(private readonly checker: ts.TypeChecker, files: readonly ts.SourceFile[]) {
        // The classes first, so a field may name one declared after it
        for (const file of files) ts.forEachChild(file, node => this.find(file, node));
        this.link();
        // Those above a class first, so an override knows what it replaces
        const depth = (c: SimClass) => { let n = 0; for (let at = c.base; at; at = at.base) n++; return n; };
        for (const cls of [...this.all].sort((a, b) => depth(a) - depth(b))) this.read(cls);
        this.order();
        const names = new Map<string, SimClass>();
        for (const cls of this.all) {
            const other = names.get(cls.name);
            if (other) {
                this.problems.push(problemAt("PTS0008", cls.node.name ?? cls.node,
                    `two simulated classes are named ${cls.name} (this one and ${other.file.fileName}'s): the match ` +
                    "names its kinds of entity by their classes' names, so rename one"));
            }
            names.set(cls.name, cls);
        }
    }

    /**
     * `@after(...)` and `@before(...)`: each a method of the match (`Wolf.prototype.move`), a class's @simulate methods
     * (`Sheep`), or every other @simulate method (`Stages.Tick`), as the Purr names of the systems or handlers.
     */
    private order(): void {
        // An override with no order of its own is ordered as what it replaces
        const ordering = (method: SimMethod): SimMethod => {
            let at = method;
            while (!this.orders.some(o => o.method === at) && this.replaces.has(at)) at = this.replaces.get(at)!;
            return at;
        };
        const atTick = (method: SimMethod, dir: string) => this.orders.some(o => o.method === ordering(method)
            && o.marks.some(m => m.name === dir && m.args.some(a => this.stageOf(a) === "Tick")));
        const simulated = this.all.flatMap(c => c.methods.filter(m => m.kind === "simulate"));
        for (const { method, marks } of this.orders) {
            for (const mark of marks) {
                const into = mark.name === "after" ? method.after : method.before;
                const written = `@${mark.name}`;
                if (!mark.args.length) {
                    this.problems.push(problemAt("PTS0004", mark.node, `${written} names what ${method.name} runs ` +
                        `${mark.name}: a method (${written}(Wolf.prototype.move)), a simulated class (${written}(Sheep)) ` +
                        `or ${written}(Stages.Tick)`));
                }
                for (const given of mark.args) {
                    const add = (names: readonly string[]) => {
                        for (const n of names) if (!into.includes(n)) into.push(n);
                    };
                    // () => Ball.prototype.first: what the arrow gives, which may be its own class or one declared below
                    let arg = given;
                    while (ts.isParenthesizedExpression(arg)) arg = arg.expression;
                    const arrow = ts.isArrowFunction(arg);
                    if (ts.isArrowFunction(arg)) {
                        if (arg.parameters.length || ts.isBlock(arg.body)) {
                            this.problems.push(problemAt("PTS0004", given, `${written} takes an arrow of no ` +
                                `parameters that gives the method, written there: ${written}(() => Ball.prototype.first)`));
                            continue;
                        }
                        arg = arg.body;
                        while (ts.isParenthesizedExpression(arg)) arg = arg.expression;
                    }
                    const stage = this.stageOf(arg);
                    if (stage) {
                        if (method.kind !== "simulate") {
                            this.problems.push(problemAt("PTS0004", arg, `${written}(Stages.${stage}) orders a @simulate ` +
                                `method against the others, and ${method.name} is an @on(...) method: order it against ` +
                                `another class's @on(${method.eventOf ? method.event : `Events.${method.event}`}) method ` +
                                `(${written}(Other.prototype.method))`));
                            continue;
                        }
                        // Against each other one, but those that say the same of themselves
                        add(simulated.filter(m => m !== method && !atTick(m, mark.name)).map(m => m.purr));
                        continue;
                    }
                    const target = this.orderTarget(arg);
                    if (target && "methods" in target) {
                        if (target.kind !== "simulated" || method.kind !== "simulate") {
                            this.problems.push(problemAt("PTS0004", arg, target.kind !== "simulated"
                                ? `${target.name} isn't a simulated class: ${written} names one, a method, or Stages.Tick`
                                : `${written}(${target.name}) orders a @simulate method against a class's, and ` +
                                  `${method.name} is an @on(...) method: name the method of ${target.name} it goes ` +
                                  `${mark.name} (${written}(${target.name}.prototype.other))`));
                            continue;
                        }
                        if (target === method.owner) {
                            this.problems.push(problemAt("PTS0004", given, `${written}(${target.name}) on ` +
                                `${method.name} orders ${target.name} against itself: name the method of its own it goes ` +
                                `${mark.name}, ${written}(() => ${target.name}.prototype.other)`));
                            continue;
                        }
                        if (!arrow && this.notYet(target, given)) {
                            this.problems.push(problemAt("PTS0004", given, `${target.name} is declared below, where ` +
                                `TypeScript can't name it yet: write ${written}(() => ${target.name})`));
                            continue;
                        }
                        const theirs = target.methods.filter(m => m.kind === "simulate");
                        if (!theirs.length) {
                            this.problems.push(problemAt("PTS0004", arg, `${written}(${target.name}) orders against ` +
                                `${target.name}'s @simulate methods, and it has none`));
                            continue;
                        }
                        add(theirs.map(m => m.purr));
                        continue;
                    }
                    if (target) {
                        const what = method.kind === "simulate" ? "a @simulate method" : `an @on(${method.event}) method`;
                        const same = target.kind === method.kind && (method.kind === "simulate" || target.event === method.event);
                        const named = `${target.owner.name}.${target.isStatic ? "" : "prototype."}${target.name}`;
                        if (target === method) {
                            this.problems.push(problemAt("PTS0004", given, `${method.name} is named in its own ${written}`));
                        } else if (!arrow && this.notYet(target.owner, given)) {
                            // TypeScript can't name a class in its own decorators, or one declared below: an arrow can
                            this.problems.push(problemAt("PTS0004", given, `${target.owner.name} is ` +
                                `${target.owner === method.owner ? "the class this is in" : "declared below"}, where ` +
                                `TypeScript can't name it yet: write ${written}(() => ${named})`));
                        } else if (!same) {
                            this.problems.push(problemAt("PTS0004", arg, `${method.name} is ${what}, and ` +
                                `${target.owner.name}.${target.name} isn't: ${written} orders ${method.kind === "simulate"
                                    ? "@simulate methods among themselves" : "the match's methods of one event among themselves"}`));
                        } else {
                            add([target.purr]);
                        }
                        continue;
                    }
                    this.problems.push(problemAt("PTS0004", arg, `${written} names a method of a simulated class ` +
                        `(${written}(Wolf.prototype.move), or Wolf.move for a static one), a simulated class ` +
                        `(${written}(Sheep)) or Stages.Tick, and ${arg.getText()} is none of them`));
                }
            }
        }
        // Overrides read above their classes' bases, so what one replaces has its order already
        for (const [method, replaced] of this.replaces) {
            if (this.orders.some(o => o.method === method)) continue;
            method.after.push(...replaced.after);
            method.before.push(...replaced.before);
        }
    }

    /** Whether `cls` isn't declared yet where `at` is: its own class, or one below it in the file. */
    private notYet(cls: SimClass, at: ts.Node): boolean {
        return cls.file === at.getSourceFile() && cls.node.end > at.getStart();
    }

    /** `Stages.Tick`'s Tick. */
    private stageOf(arg: ts.Expression): string | undefined {
        const own = ownName(this.checker, this.checker.getSymbolAtLocation(arg));
        return own?.startsWith("Stages.") ? own.slice("Stages.".length) : undefined;
    }

    /** What `@after(...)` names: a simulated class, or one of its marked methods. */
    private orderTarget(arg: ts.Expression): SimClass | SimMethod | undefined {
        const symbol = this.checker.getSymbolAtLocation(arg);
        const cls = this.classOf(symbol);
        if (cls) return cls;
        if (!ts.isPropertyAccessExpression(arg) || !symbol) return undefined;
        for (const d of symbol.declarations ?? []) {
            if (!ts.isMethodDeclaration(d)) continue;
            const owner = ts.isClassDeclaration(d.parent) ? this.byNode.get(d.parent) : undefined;
            const method = owner?.methods.find(m => m.node === d);
            if (method) return method;
        }
        return undefined;
    }

    /** The simulated class of a class symbol's declaration. */
    classOf(symbol: ts.Symbol | undefined): SimClass | undefined {
        if (!symbol) return undefined;
        if (symbol.flags & ts.SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
        for (const d of symbol.declarations ?? []) {
            const cls = ts.isClassDeclaration(d) ? this.byNode.get(d) : undefined;
            if (cls) return cls;
        }
        return undefined;
    }

    private find(file: ts.SourceFile, node: ts.Node): void {
        if (!ts.isClassDeclaration(node)) {
            // A simulated class inside a function or a block isn't one the match can have
            node.forEachChild(child => this.findNested(child));
            return;
        }
        const extended = this.baseOf(node);
        if (!extended) return;
        const base = extended.root;
        if (!node.name) {
            this.problems.push(problemAt("PTS0008", node, `a class that extends ${extended.written} has a name: the ` +
                "match names its kinds of entity by it (export class Runner extends Simulated)"));
            return;
        }
        if (node.typeParameters?.length) {
            this.problems.push(problemAt("PTS0008", node.name, `${node.name.text} has type parameters, and a ` +
                "simulated class has none: the match's kinds of entity are each one class"));
            return;
        }
        const name = node.name.text;
        const cls: SimClass = {
            name, kind: BASES[base], node, file, doc: docOf(node),
            fields: [], statics: [], locals: [], methods: [], staticsName: `${name}Statics`,
            base: null, isAbstract: (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Abstract) !== 0,
        };
        this.all.push(cls);
        this.byNode.set(node, cls);
        if (extended.above) this.above.set(cls, extended.above);
    }

    /** The class each class under another extends, once every class is found. */
    private link(): void {
        for (const [cls, node] of this.above) {
            const base = this.byNode.get(node);
            if (base) {
                cls.base = base;
                continue;
            }
            this.problems.push(problemAt("PTS0008", cls.node.name ?? cls.node, `${cls.name} extends ` +
                `${node.name?.text ?? "a class"}, which isn't a simulated class the build reads: declare it at the top of ` +
                "a file tsconfig.json includes"));
            this.all.splice(this.all.indexOf(cls), 1);
            this.byNode.delete(cls.node);
        }
    }

    private findNested(node: ts.Node): void {
        if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
            const base = this.baseOf(node);
            if (base) {
                this.problems.push(problemAt("PTS0008", node.name ?? node, `a class that extends ${base.written} is ` +
                    "declared at the top of its file, where the match finds it: move it out of the function or block it's in"));
                return;
            }
        }
        node.forEachChild(child => this.findNested(child));
    }

    /**
     * What a class extends: Simulated, Input or MatchEvent (`root`), directly or through another simulated class
     * (`above`, its declaration). Undefined for a class of the page's; an input or an event under another is refused.
     */
    private baseOf(node: ts.ClassLikeDeclaration):
        { root: keyof typeof BASES; above: ts.ClassDeclaration | null; written: string } | undefined {
        const heritage = node.heritageClauses?.find(h => h.token === ts.SyntaxKind.ExtendsKeyword)?.types[0];
        if (!heritage) return undefined;
        const symbol = this.checker.getSymbolAtLocation(heritage.expression);
        const own = ownName(this.checker, symbol);
        const written = heritage.expression.getText();
        if (own === "Simulated" || own === "Input" || own === "MatchEvent") return { root: own, above: null, written };
        // A class that extends another class: simulated where one of those above it extends Simulated
        const type = this.checker.getTypeAtLocation(heritage.expression);
        let root: keyof typeof BASES | undefined;
        for (let at = type.getConstructSignatures()[0]?.getReturnType(); at;) {
            const name = ownName(this.checker, at.getSymbol());
            if (name === "Simulated" || name === "MatchEvent" || name === "Input") {
                root = name;
                break;
            }
            at = this.checker.getBaseTypes(at as ts.InterfaceType)[0];
            if (!at || !(at.flags & ts.TypeFlags.Object)) break;
        }
        if (!root) return undefined;
        if (root !== "Simulated") {
            const what = root === "Input" ? "an input" : "an event";
            this.problems.push(problemAt("PTS0008", heritage, `${node.name?.text ?? "This class"} extends ${written}, ` +
                `${what}, and ${what} under another isn't built: extend ${root} and write its fields in it ` +
                `(the classes under classes are simulated ones: class Harvester extends Unit)`));
            return undefined;
        }
        const aliased = symbol && symbol.flags & ts.SymbolFlags.Alias ? this.checker.getAliasedSymbol(symbol) : symbol;
        const declaration = aliased?.declarations?.find(ts.isClassDeclaration);
        if (!declaration) {
            this.problems.push(problemAt("PTS0008", heritage, `${node.name?.text ?? "This class"} extends ${written}, ` +
                "which isn't a class declared at the top of a file: extend the simulated class by its name"));
            return undefined;
        }
        return { root, above: declaration, written };
    }

    private read(cls: SimClass): void {
        if (cls.kind === "event") {
            this.readEvent(cls);
            return;
        }
        for (const member of cls.node.members) {
            if (ts.isPropertyDeclaration(member)) this.field(cls, member);
            else if (ts.isMethodDeclaration(member)) this.method(cls, member);
            else if (ts.isConstructorDeclaration(member)) {
                this.problems.push(problemAt("PTS0008", member, `${cls.name} has a constructor, and a simulated class ` +
                    "has none: the match makes its objects. Its fields start where their initializers say, and " +
                    `${cls.name}.spawn({ ... }) sets them`));
            } else if (ts.isGetAccessor(member) || ts.isSetAccessor(member)) {
                this.problems.push(problemAt("PTS0002", member, `a getter or setter of a simulated class isn't built ` +
                    "yet: write a method"));
            } else if (ts.isClassStaticBlockDeclaration(member)) {
                this.problems.push(problemAt("PTS0002", member, "a static block of a simulated class isn't built: " +
                    "the match starts in a static method marked @on(Events.Started)"));
            } else if (!ts.isSemicolonClassElement(member) && !ts.isIndexSignatureDeclaration(member)) {
                this.problems.push(problemAt("PTS0002", member, "this member of a simulated class isn't built"));
            }
        }
    }

    /** An event's class holds its fields, which it carries, and nothing else. */
    private readEvent(cls: SimClass): void {
        for (const member of cls.node.members) {
            if (ts.isPropertyDeclaration(member) && !(ts.getCombinedModifierFlags(member) & ts.ModifierFlags.Static)
                && !ts.getDecorators(member)?.length) {
                this.field(cls, member);
                if (cls.fields.at(-1)?.node === member && cls.fields.at(-1)!.type.k === "event") {
                    this.problems.push(problemAt("PTS0001", member, "an event carries values, not another event"));
                }
            } else if (!ts.isSemicolonClassElement(member)) {
                this.problems.push(problemAt("PTS0008", member, `${cls.name} is an event, which carries its fields and ` +
                    "nothing else: what's done when it's heard is an @on(" + cls.name + ") method of a simulated class"));
            }
        }
    }

    private decorators(node: ts.HasDecorators): Mark[] {
        const out: Mark[] = [];
        for (const d of ts.getDecorators(node) ?? []) {
            const call = ts.isCallExpression(d.expression) ? d.expression : null;
            const callee = call ? call.expression : d.expression;
            const name = ownName(this.checker, this.checker.getSymbolAtLocation(callee));
            if (!name) {
                this.problems.push(problemAt("PTS0004", d, `a simulated class's members take @purrnet/simulation's ` +
                    "decorators (@simulate, @on, @command, @view, @local, @verified, @after, @before) and no others"));
                continue;
            }
            out.push({ name, node: d, args: call ? call.arguments : [] });
        }
        return out;
    }

    private field(cls: SimClass, node: ts.PropertyDeclaration): void {
        if (!ts.isIdentifier(node.name)) {
            this.problems.push(problemAt("PTS0002", node.name, "a simulated class's field has a plain name"));
            return;
        }
        const name = node.name.text;
        const isStatic = !!ts.getCombinedModifierFlags(node) && (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Static) !== 0;
        const marks = this.decorators(node);
        for (let at = cls.base; at; at = at.base) {
            if (![...at.fields, ...at.statics].some(f => f.name === name) && !at.locals.includes(name)) continue;
            this.problems.push(problemAt("PTS0008", node.name, `${cls.name} declares ${name}, which ${at.name} above it ` +
                `declares: a class under another adds fields of its own, and has those above it already. Rename one`));
            return;
        }
        if (marks.some(m => m.name === "local")) {
            if (isStatic || cls.kind === "input") {
                this.problems.push(problemAt("PTS0004", node, isStatic ? "a static field can't be @local: a page " +
                    "keeps its own values in a plain variable outside the class" : "an input's fields are all the match's"));
                return;
            }
            cls.locals.push(name);
            return;
        }
        for (const m of marks) {
            this.problems.push(problemAt("PTS0004", m.node, `@${m.name} marks a method; a field is the match's, or ` +
                "@local for this machine's"));
        }
        if (node.questionToken || node.exclamationToken) {
            this.problems.push(problemAt("PTS0001", node.name, `${name} is the match's, which always holds a value: ` +
                "give it an initializer (= 0, = Vec3.zero, = null for a reference) in place of ? or !"));
        }
        if (isStatic && cls.kind === "input") {
            this.problems.push(problemAt("PTS0001", node, "an input has no statics: its fields are each player's"));
            return;
        }
        const type = this.fieldType(node);
        if (!type) return;
        if (type.k === "event" || type.k === "input") {
            this.problems.push(problemAt("PTS0001", node.name, `${spoken(type)} isn't a value the match keeps: an event is ` +
                "heard as it happens (@on), and an input is what a @simulate method takes"));
            return;
        }
        if (cls.kind === "input" && (type.k === "text" || type.k === "list")) {
            this.problems.push(problemAt("PTS0001", node.name, `an input holds what a player's devices give each tick ` +
                `(numbers, booleans, Vec2s), and ${spoken(type)} isn't: send text or a list in a @command`));
            return;
        }
        const field: SimField = { name, purr: purrWord(name), node, type, doc: docOf(node), isStatic };
        (isStatic ? cls.statics : cls.fields).push(field);
    }

    /** The type of a field: its annotation, or its initializer's. */
    private fieldType(node: ts.PropertyDeclaration): PType | null {
        if (node.type) return this.typeOfNode(node.type, node.name);
        if (!node.initializer) {
            this.problems.push(problemAt("PTS0001", node.name, `${node.name.getText()} has no type: write one ` +
                "(: f32, : i32, : boolean, : Vec3) or an initializer"));
            return null;
        }
        return this.typeOfType(this.checker.getTypeAtLocation(node.initializer), node.name);
    }

    /** A type as written. null after saying why the match can't hold it. */
    typeOfNode(node: ts.TypeNode, at: ts.Node): PType | null {
        if (node.kind === ts.SyntaxKind.NumberKeyword) return FLOAT;
        if (node.kind === ts.SyntaxKind.BooleanKeyword) return BOOL;
        if (node.kind === ts.SyntaxKind.VoidKeyword) return VOID;
        if (node.kind === ts.SyntaxKind.StringKeyword) return TEXT;
        if (ts.isParenthesizedTypeNode(node)) return this.typeOfNode(node.type, at);
        if (ts.isArrayTypeNode(node)) return this.listOf(this.typeOfNode(node.elementType, at), node, at);
        if (ts.isTypeOperatorNode(node) && node.operator === ts.SyntaxKind.ReadonlyKeyword) {
            this.problems.push(problemAt("PTS0001", node, `a readonly list isn't one the match holds: write ` +
                `${node.type.getText()}, and change it only where you mean to`));
            return null;
        }
        if (ts.isUnionTypeNode(node)) {
            // A reference that may be null: Runner | null
            const rest = node.types.filter(t => !(ts.isLiteralTypeNode(t) && t.literal.kind === ts.SyntaxKind.NullKeyword)
                && t.kind !== ts.SyntaxKind.UndefinedKeyword);
            if (rest.length === 1) {
                const one = this.typeOfNode(rest[0]!, at);
                if (one && one.k === "entity") return one;
                if (one) {
                    this.problems.push(problemAt("PTS0001", node, `${spoken(one)} can't be null in the match: it always ` +
                        "holds a value. A reference to another entity can (Runner | null)"));
                }
                return null;
            }
        }
        if (ts.isTypeReferenceNode(node)) {
            const symbol = this.checker.getSymbolAtLocation(node.typeName);
            const own = ownName(this.checker, symbol);
            switch (own) {
            case "f32": return FLOAT;
            case "i32": return INT;
            case "Vec2": return VEC2;
            case "Vec3": return VEC3;
            case "Quat": return QUAT;
            case "PlayerID": case "Sender": return PLAYER;
            case "Devices": return { k: "devices" };
            }
            if (own?.startsWith("Events.")) return { k: "event", name: own.slice("Events.".length), of: null };
            const cls = this.classOf(symbol);
            if (cls) return typeOfClass(cls);
        }
        this.refuseType(node.getText(), at);
        return null;
    }

    /** A type TypeScript worked out (a field's initializer's). */
    private typeOfType(type: ts.Type, at: ts.Node): PType | null {
        if (type.flags & (ts.TypeFlags.Number | ts.TypeFlags.NumberLiteral)) return FLOAT;
        if (type.flags & (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral)) return BOOL;
        if (type.flags & ts.TypeFlags.StringLike) return TEXT;
        if (this.checker.isArrayType(type)) {
            const element = this.checker.getTypeArguments(type as ts.TypeReference)[0];
            if (!element || element.flags & (ts.TypeFlags.Never | ts.TypeFlags.Any)) {
                this.problems.push(problemAt("PTS0001", at, `${at.getText()} starts as an empty list: say what it holds ` +
                    `(${at.getText()}: i32[] = [])`));
                return null;
            }
            return this.listOf(this.typeOfType(this.checker.getBaseTypeOfLiteralType(element), at), at, at);
        }
        const own = ownName(this.checker, type.getSymbol() ?? type.aliasSymbol);
        if (own === "Vec2") return VEC2;
        if (own === "Vec3") return VEC3;
        if (own === "Quat") return QUAT;
        const cls = this.classOf(type.getSymbol());
        if (cls) return typeOfClass(cls);
        if (type.flags & ts.TypeFlags.Null) {
            this.problems.push(problemAt("PTS0001", at, `${at.getText()} starts as null: say what it refers to ` +
                `(${at.getText()}: Runner | null = null)`));
            return null;
        }
        this.refuseType(type.flags & ts.TypeFlags.StringLike ? "string"
            : this.checker.typeToString(this.checker.getBaseTypeOfLiteralType(type)), at);
        return null;
    }

    /** A list of `element`: of a value, not of another list. */
    private listOf(element: PType | null, node: ts.Node, at: ts.Node): PType | null {
        if (!element) return null;
        if (element.k === "list" || element.k === "event" || element.k === "input" || element.k === "devices"
            || element.k === "void") {
            this.problems.push(problemAt("PTS0001", node, `a list of ${element.k === "list" ? "lists" : spoken(element)} ` +
                `isn't one the match holds: a list holds numbers, booleans, strings, Vec2s, Vec3s, Quats, players or ` +
                `references to entities${element.k === "list" ? " (keep the inner lists in a field of each entity)" : ""}`));
            return null;
        }
        void at;
        return { k: "list", of: element };
    }

    private refuseType(written: string, at: ts.Node): void {
        const fix = /^Map<|^Set<|^Record</.test(written) ? "maps and sets aren't built for simulated TypeScript yet"
            : "the match holds f32 (number), i32, boolean, string, Vec2, Vec3, Quat, PlayerID, a reference to a " +
              "simulated class's entity (Runner | null) and lists of them (i32[])";
        this.problems.push(problemAt("PTS0001", at, `${written} isn't a type the match holds: ${fix}`));
    }

    private method(cls: SimClass, node: ts.MethodDeclaration): void {
        if (!ts.isIdentifier(node.name)) {
            this.problems.push(problemAt("PTS0002", node.name, "a simulated class's method has a plain name"));
            return;
        }
        const name = node.name.text;
        const flags = ts.getCombinedModifierFlags(node);
        const isStatic = (flags & ts.ModifierFlags.Static) !== 0;
        if (node.asteriskToken || flags & ts.ModifierFlags.Async) {
            this.problems.push(problemAt("PTS0002", node.name, `${name} is ${node.asteriskToken ? "a generator" : "async"}, ` +
                "and waiting in simulated TypeScript isn't built yet"));
            return;
        }
        if (node.typeParameters?.length) {
            this.problems.push(problemAt("PTS0002", node.name, `${name} has type parameters, which simulated code doesn't`));
            return;
        }
        const isAbstract = (flags & ts.ModifierFlags.Abstract) !== 0;
        if (!node.body && !isAbstract) return; // An overload's signature
        const written = this.decorators(node);
        if (isAbstract && written.length) {
            this.problems.push(problemAt("PTS0004", written[0]!.node, `${name} is abstract, which is a method of no mark: ` +
                "the classes under give it a body, and call it from a marked method"));
            return;
        }
        // @after(...) and @before(...) say where it runs, beside its one mark
        const orders = written.filter(m => m.name === "after" || m.name === "before");
        const marks = written.filter(m => !orders.includes(m));
        let kind: MethodKind = "helper";
        let event: string | null = null;
        if (cls.kind === "input") {
            if (name === "sample" && !isStatic && !marks.length) kind = "sample";
            else {
                this.problems.push(problemAt("PTS0002", node.name, `an input has one method, sample(devices: Devices), ` +
                    `which reads the player's devices into its fields; ${name} isn't built`));
                return;
            }
        }
        // @on(...) @local, in either order, is one mark: this machine's, as it hears the event; @verified with them hears
        // it once the server confirmed its tick
        const verifiedMark = marks.find(m => m.name === "verified");
        let verified = !!verifiedMark;
        const heardHere = marks.length === (verified ? 3 : 2) && marks.some(m => m.name === "on")
            && marks.some(m => m.name === "local");
        if (verifiedMark && !heardHere) {
            const heard = marks.find(m => m.name === "on")?.args[0]?.getText() ?? "Hit";
            this.problems.push(problemAt("PTS0004", verifiedMark.node, `@verified marks a method of this machine's that ` +
                `hears an event once the server confirmed its tick: @on(${heard}) @local @verified ${name}(...)`));
            return;
        }
        if (marks.length > 1 && !heardHere) {
            this.problems.push(problemAt("PTS0004", marks[1]!.node, `${name} has two marks: a method is one of ` +
                "@simulate, @on(...), @command and @view, or @on(...) @local (and @verified)"));
            return;
        }
        const mark = heardHere ? marks.find(m => m.name === "on") : marks[0];
        let eventOf: SimClass | null = null;
        if (mark) {
            switch (mark.name) {
            case "simulate": kind = "simulate"; break;
            case "command": kind = "command"; break;
            case "view": kind = "view"; break;
            case "on": {
                kind = heardHere ? "local" : "on";
                const arg = mark.args[0];
                const symbol = arg ? this.checker.getSymbolAtLocation(arg) : undefined;
                const own = ownName(this.checker, symbol);
                event = own?.startsWith("Events.") ? own.slice("Events.".length) : null;
                const custom = this.classOf(symbol);
                if (custom?.kind === "event") {
                    event = custom.name;
                    eventOf = custom;
                } else if (!event || ![...EVENTS, ...SHOWN].includes(event)) {
                    this.problems.push(problemAt("PTS0004", mark.node, `@on takes one of the match's events: ` +
                        `${[...EVENTS, ...SHOWN].map(e => `Events.${e}`).join(", ")}, or a class that extends MatchEvent`));
                    return;
                }
                if (kind === "on" && SHOWN.includes(event)) {
                    this.problems.push(problemAt("PTS0004", mark.node, `Events.${event} is this machine's: it's heard ` +
                        `as this machine ${event === "Shown" ? "starts" : "stops"} showing the entity, by ` +
                        `@on(Events.${event}) @local ${name}()`));
                    return;
                }
                if (isStatic && SHOWN.includes(event)) {
                    this.problems.push(problemAt("PTS0004", node.name, `Events.${event} is heard by the entity this ` +
                        `machine ${event === "Shown" ? "starts" : "stops"} showing: ${name} is a method of the object, not static`));
                    return;
                }
                if (kind === "local" && !eventOf && !HEARD.includes(event)) {
                    this.problems.push(problemAt("PTS0004", mark.node, `Events.${event} is the match's alone: this ` +
                        `machine hears ${HEARD.map(e => `Events.${e}`).join(", ")} and the game's own events`));
                    return;
                }
                if (kind === "local" && isStatic && (event === "Spawned" || event === "Destroyed")) {
                    this.problems.push(problemAt("PTS0004", node.name, `Events.${event} is heard by the entity it ` +
                        `happens to: ${name} is a method of the object, not static`));
                    return;
                }
                if (kind === "local" && !isStatic && (event === "PlayerJoined" || event === "PlayerLeft")) {
                    this.problems.push(problemAt("PTS0004", node.name, `Events.${event} is the whole match's, heard ` +
                        `once: ${name} is static`));
                    return;
                }
                if (event === "Started" && !isStatic) {
                    this.problems.push(problemAt("PTS0004", node.name, `Events.Started comes before any entity: ` +
                        `its method is static (@on(Events.Started) static ${name}())`));
                    return;
                }
                if (isStatic && ["EarlySpawned", "Spawned", "Destroyed"].includes(event)) {
                    this.problems.push(problemAt("PTS0004", node.name, `Events.${event} is heard by the entity it ` +
                        `happens to: ${name} is a method of the object, not static`));
                    return;
                }
                break;
            }
            case "local":
                this.problems.push(problemAt("PTS0004", mark.node, "@local marks a field of this machine's, or a method " +
                    "that hears an event on this machine (@on(Hit) @local flash(hit: Hit)); this machine's each frame is @view"));
                return;
            default:
                this.problems.push(problemAt("PTS0004", mark.node, `@${mark.name} isn't a method's mark`));
                return;
            }
        }
        // An override is the kind of what it replaces (notes/three/inheritance.md)
        let replaced: SimMethod | undefined;
        for (let at = cls.base; at && !replaced; at = at.base) replaced = at.methods.find(m => m.name === name);
        if (replaced) {
            const theirs = `${replaced.owner.name}.${name}`;
            if (isStatic || replaced.isStatic) {
                this.problems.push(problemAt("PTS0008", node.name, isStatic && replaced.isStatic
                    ? `${cls.name}.${name} is static, and so is ${theirs} above it: a static is its class's own, which ` +
                      "a class under never replaces. Rename one"
                    : `${name} is ${isStatic ? "static" : "an object's method"} here, and ${theirs} above it is ` +
                      `${replaced.isStatic ? "static" : "an object's method"}: rename one`));
                return;
            }
            if (isAbstract) {
                this.problems.push(problemAt("PTS0008", node.name, `${name} is abstract, and ${theirs} above it has a ` +
                    "body: an abstract method is declared where the classes under give it theirs"));
                return;
            }
            if (replaced.kind === "command") {
                this.problems.push(problemAt("PTS0004", node.name, `${theirs} is a command, which is one for every ` +
                    `class under ${replaced.owner.name}, and ${cls.name} overrides it: send an event in the command ` +
                    `(this.send(Upgrade, { ... })) and hear it in an @on(Upgrade) method each class overrides`));
                return;
            }
            const same = kind === replaced.kind && event === replaced.event && verified === replaced.verified;
            if (!marks.length) {
                kind = replaced.kind;
                event = replaced.event;
                eventOf = replaced.eventOf;
                verified = replaced.verified;
            } else if (!same) {
                this.problems.push(problemAt("PTS0004", marks[0]!.node, `${name} overrides ${theirs}, ` +
                    `${spokenKind(replaced)}, and an override is the kind of method it replaces: leave its mark out`));
                return;
            }
        }
        if (orders.length && kind !== "simulate" && kind !== "on") {
            this.problems.push(problemAt("PTS0004", orders[0]!.node, `@${orders[0]!.name} orders the match's methods ` +
                `in the tick: a @simulate method, or an @on(...) method of the match against another of its event` +
                (kind === "helper" ? `; ${name} runs where it's called` : "")));
            return;
        }
        if (kind === "view" && isStatic) {
            this.problems.push(problemAt("PTS0004", node.name, `a @view runs for each entity the page shows: ${name} ` +
                "isn't static"));
            return;
        }
        if (kind === "view") {
            // A view is the page's code: what it's given is the binding's (a model), never lowered
            cls.methods.push({ name, node, owner: cls, kind, isStatic, event, eventOf, verified, params: [], sender: null,
                               returns: VOID, doc: docOf(node), purr: `${cls.name}_${name}`, after: [], before: [],
                               isAbstract: false });
            return;
        }
        if (kind === "local") {
            // The page's code too, handed the event it hears
            const [first, ...rest] = node.parameters;
            const given = first?.type ? this.typeOfNode(first.type, first.name) : null;
            if (first && (!given || given.k !== "event" || given.name !== event)) {
                this.problems.push(problemAt("PTS0004", first, `an @on(${eventOf ? event : `Events.${event}`}) @local ` +
                    `method is handed its event (e: ${eventOf ? event : `Events.${event}`}), or nothing`));
                return;
            }
            if (rest.length) {
                this.problems.push(problemAt("PTS0004", rest[0]!, `an @on(...) @local method is handed its event alone`));
                return;
            }
            cls.methods.push({ name, node, owner: cls, kind, isStatic, event, eventOf, verified, params: [], sender: null,
                               returns: VOID, doc: docOf(node), purr: `${cls.name}_${name}`, after: [], before: [],
                               isAbstract: false });
            return;
        }
        const params: SimParam[] = [];
        let sender: SimParam | null = null;
        node.parameters.forEach((p, i) => {
            if (!ts.isIdentifier(p.name)) {
                this.problems.push(problemAt("PTS0002", p.name, "a destructured parameter isn't built: name it"));
                return;
            }
            if (p.dotDotDotToken) {
                this.problems.push(problemAt("PTS0002", p, "a rest parameter isn't built in simulated code"));
                return;
            }
            if (!p.type) {
                this.problems.push(problemAt("PTS0001", p.name, `${p.name.text} has no type: write one`));
                return;
            }
            const isSender = ts.isTypeReferenceNode(p.type)
                && ownName(this.checker, this.checker.getSymbolAtLocation(p.type.typeName)) === "Sender";
            const type = this.typeOfNode(p.type, p.name);
            if (!type) return;
            const param: SimParam = { name: p.name.text, node: p, type };
            if (isSender) {
                if (kind !== "command") {
                    this.problems.push(problemAt("PTS0004", p, `${p.name.text}: Sender is who sent a command: mark ` +
                        `${name} @command, or write PlayerID`));
                    return;
                }
                if (i !== node.parameters.length - 1 || !p.questionToken) {
                    this.problems.push(problemAt("PTS0004", p, `a command's sender is its last parameter, optional ` +
                        `(${p.name.text}?: Sender), as the page calls it without one`));
                    return;
                }
                sender = param;
                return;
            }
            if (p.questionToken || p.initializer) {
                this.problems.push(problemAt("PTS0002", p, `an optional parameter isn't built (but a command's ` +
                    "last, sender?: Sender)"));
                return;
            }
            if (type.k === "event") {
                if (kind !== "on" || i !== 0 || type.name !== event) {
                    const written = type.of ? type.name : `Events.${type.name}`;
                    this.problems.push(problemAt("PTS0004", p, `${written} is what an @on(${written}) method is handed, first`));
                    return;
                }
            } else if (type.k === "input") {
                if (kind !== "simulate" || isStatic) {
                    this.problems.push(problemAt("PTS0004", p, `${spoken(type)} is a player's input, which a ` +
                        `@simulate method of an entity takes: the input of the player who owns it`));
                    return;
                }
            } else if (type.k === "devices") {
                if (kind !== "sample") {
                    this.problems.push(problemAt("PTS0004", p, "the devices are read by an input's sample(devices)"));
                    return;
                }
            } else if (kind === "simulate" || kind === "on" || kind === "sample") {
                this.problems.push(problemAt("PTS0004", p, kind === "simulate"
                    ? `a @simulate method takes nothing, or a player's input (controls: Controls)`
                    : kind === "on" ? `an @on method takes its event (e: ${eventOf ? event : `Events.${event}`}), or nothing`
                    : "sample takes the devices (devices: Devices)"));
                return;
            }
            params.push(param);
        });
        if (kind === "command" && !sender) {
            this.problems.push(problemAt("PTS0004", node.name, `${name} is a command, which the match is told the ` +
                `sender of: end its parameters with sender?: Sender (and check it, if only the owner may send it: ` +
                "if (sender !== this.owner) return;)"));
            return;
        }
        let returns: PType = VOID;
        if (node.type) {
            returns = this.typeOfNode(node.type, node.type) ?? VOID;
        } else if (kind === "helper") {
            const signature = this.checker.getSignatureFromDeclaration(node);
            const type = signature && this.checker.getReturnTypeOfSignature(signature);
            if (type && !(type.flags & ts.TypeFlags.Void)) {
                this.problems.push(problemAt("PTS0001", node.name, `${name} gives a value: write its type ` +
                    `(${name}(...): f32)`));
            }
        }
        if (kind !== "helper" && returns.k !== "void") {
            this.problems.push(problemAt("PTS0004", node.type ?? node.name, `a ${kind === "sample" ? "sample"
                : "@" + kind} method gives nothing back`));
        }
        const method: SimMethod = {
            name, node, owner: cls, kind, isStatic, event, eventOf, verified, params, sender, returns, doc: docOf(node),
            purr: `${cls.name}_${name}`, after: [], before: [], isAbstract,
        };
        cls.methods.push(method);
        if (orders.length) this.orders.push({ method, marks: orders });
        if (replaced && (kind === "simulate" || kind === "on")) this.replaces.set(method, replaced);
    }
}

/** What a reference to a game's class is: an entity of a simulated class, an input, an event. */
function typeOfClass(cls: SimClass): PType {
    return cls.kind === "input" ? { k: "input", of: cls }
        : cls.kind === "event" ? { k: "event", name: cls.name, of: cls }
        : { k: "entity", of: cls };
}

/** What a method is, as its marks say it. */
function spokenKind(m: SimMethod): string {
    const on = m.eventOf ? m.event : `Events.${m.event}`;
    switch (m.kind) {
    case "simulate": return "a @simulate method";
    case "on": return `an @on(${on}) method`;
    case "local": return `an @on(${on}) @local${m.verified ? " @verified" : ""} method`;
    case "view": return "a @view method";
    case "command": return "a @command method";
    default: return "a method of no mark";
    }
}
