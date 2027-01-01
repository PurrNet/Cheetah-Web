// Plain classes under a base class or an interface (`abstract class WolfState`, with a class for each state): which are of
// one family, whose objects the match keeps as one struct, and which of their methods a call runs for which of them.
import ts from "@typescript/typescript6";
export class Families {
    checker;
    own;
    simulated;
    sources;
    groups = null;
    ups = new Map();
    found = new Map();
    typed = new Map();
    /** `own`: the declaration of the game's own a symbol is, that the match may keep; `simulated`: the simulated classes. */
    constructor(checker, own, simulated, sources) {
        this.checker = checker;
        this.own = own;
        this.simulated = simulated;
        this.sources = sources;
    }
    /** The family of a class or an interface, or undefined for a class alone. */
    of(node) {
        if (!node)
            return undefined;
        return (this.groups ??= this.find()).get(node);
    }
    /** The plain class `node` extends. */
    above(node) {
        if (!ts.isClassDeclaration(node))
            return undefined;
        let up = this.ups.get(node);
        if (up === undefined) {
            const written = heritage(node, ts.SyntaxKind.ExtendsKeyword)[0];
            const to = written && this.own(this.checker.getSymbolAtLocation(written.expression));
            this.ups.set(node, up = to && ts.isClassDeclaration(to) && to !== node ? to : null);
        }
        return up ?? undefined;
    }
    /** `node` and the classes above it. */
    chain(node) {
        const out = [];
        for (let at = node; at && !out.includes(at); at = this.above(at))
            out.push(at);
        return out;
    }
    /** The kinds of `group` that are `node` or a class under it. */
    kindsUnder(node, group) {
        return group.kinds.flatMap((kind, i) => this.chain(kind).includes(node) ? [i + 1] : []);
    }
    /** What the name `name` (`tick`, in `this.state.tick(this)`) runs, or undefined where it is no method or getter of a plain class. */
    runs(name) {
        let runs = this.found.get(name);
        if (runs === undefined)
            this.found.set(name, runs = this.look(name) ?? null);
        return runs ?? undefined;
    }
    look(name) {
        const all = this.checker.getSymbolAtLocation(name)?.declarations ?? [];
        const isMethod = (d) => ts.isMethodDeclaration(d) || ts.isGetAccessor(d) || ts.isMethodSignature(d);
        const declared = all.find(d => isMethod(d) && !ts.isMethodSignature(d) && !!d.body) ?? all.find(isMethod)
            ?? all.find(d => ts.isPropertySignature(d) || ts.isPropertyDeclaration(d) && has(d, ts.ModifierFlags.Abstract));
        if (!declared || !ts.isClassDeclaration(declared.parent) && !ts.isInterfaceDeclaration(declared.parent))
            return undefined;
        const alone = () => bodied(declared) ? { declared, within: declared.parent, cases: [{ body: declared, kinds: [] }], missing: false, fields: [] } : undefined;
        const on = ts.isPropertyAccessExpression(name.parent) && name.parent.name === name ? bare(name.parent.expression) : undefined;
        let within = declared.parent, group = this.of(within);
        if (!group && on && ts.isInterfaceDeclaration(within)) { // interface Step extends Named, whose title() Named has
            const to = this.own(this.checker.getNonNullableType(this.checker.getTypeAtLocation(on)).getSymbol());
            if (to && ts.isInterfaceDeclaration(to) && this.faces(to).has(within))
                group = this.of(within = to);
        }
        if (!group || has(declared, ts.ModifierFlags.Static))
            return alone();
        if (on?.kind === ts.SyntaxKind.SuperKeyword)
            return alone();
        const kinds = !on ? group.kinds.map((_, i) => i + 1) : on.kind === ts.SyntaxKind.ThisKeyword ? this.kindsUnder(classAround(on) ?? declared.parent, group)
            : this.kindsOf(this.checker.getTypeAtLocation(on), group);
        const called = name.text, bodies = new Map();
        const fields = [];
        let missing = false;
        for (const kind of kinds) {
            const member = this.member(group.kinds[kind - 1], called);
            if (bodied(member))
                bodies.set(member, [...bodies.get(member) ?? [], kind]);
            else if (member)
                fields.push(kind);
            else
                missing = true;
        }
        if (!isMethod(declared) && !bodies.size)
            return undefined; // Each has it as a field
        return { declared, within, cases: [...bodies].map(([body, kinds]) => ({ body, kinds })), missing, fields };
    }
    /** What an object of `kind` has as `name`: a method, a getter or a field, its own or the nearest above it. */
    member(kind, name) {
        for (const at of this.chain(kind)) {
            for (const m of at.members) {
                if (ts.isConstructorDeclaration(m)) {
                    const kept = m.parameters.find(p => ts.isIdentifier(p.name) && p.name.text === name && ts.getModifiers(p)?.length);
                    if (kept)
                        return kept;
                }
                else if (m.name && ts.isIdentifier(m.name) && m.name.text === name && !has(m, ts.ModifierFlags.Static | ts.ModifierFlags.Abstract)
                    && !((ts.isMethodDeclaration(m) || ts.isGetAccessor(m)) && !m.body) && !ts.isSetAccessor(m))
                    return m;
            }
        }
        return undefined;
    }
    /**
     * The kinds of `group` a value of TypeScript's `type` may be of: those under its class, and any TypeScript takes for
     * one, as it does a class with the same members.
     */
    kindsOf(type, group) {
        type = this.checker.getNonNullableType(type);
        let known = this.typed.get(type);
        if (!known)
            this.typed.set(type, known = new Map());
        let kinds = known.get(group);
        if (!kinds) {
            known.set(group, kinds = group.kinds.flatMap((kind, i) => this.checker.isTypeAssignableTo(this.checker.getTypeAtLocation(kind), type) ? [i + 1] : []));
        }
        return kinds;
    }
    /** The interfaces `node` names after `implements`, or after an interface's `extends`, and those above them. */
    faces(node, out = new Set()) {
        for (const written of heritage(node, ts.isClassDeclaration(node) ? ts.SyntaxKind.ImplementsKeyword : ts.SyntaxKind.ExtendsKeyword)) {
            const to = this.own(this.checker.getSymbolAtLocation(written.expression));
            if (!to || !ts.isInterfaceDeclaration(to) || out.has(to))
                continue;
            out.add(to);
            this.faces(to, out);
        }
        return out;
    }
    /** The interfaces that some object literal is one of, and those above them. */
    written(files) {
        const found = new Set(), visit = (n) => {
            const type = ts.isObjectLiteralExpression(n) ? this.checker.getContextualType(n) : undefined, one = type && this.checker.getNonNullableType(type);
            for (const t of one ? one.isUnion() ? one.types : [one] : []) {
                const face = this.own(t.getSymbol());
                if (face && ts.isInterfaceDeclaration(face))
                    for (const f of [face, ...this.faces(face)])
                        found.add(f);
            }
            ts.forEachChild(n, visit);
        };
        files.forEach(visit);
        return found;
    }
    /**
     * Every family: classes that extend one another, or implement an interface that the match's code names as a type (one
     * only the page's code names is no reason to keep its classes as one); and a class alone that may be null
     * (`shape: Shape | null`), which needs to say so as they do. An interface with no methods that an object is written
     * for, `{ area: 1 }`, is a struct's fields, and no family.
     */
    find() {
        const groups = new Map();
        const files = this.sources.filter(f => !f.isDeclarationFile).sort((a, b) => a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0);
        const classes = [], faces = [], names = new Set();
        for (const file of files) {
            for (const node of file.statements) {
                if (!ts.isClassDeclaration(node) && !ts.isInterfaceDeclaration(node) || !node.name || this.own(this.checker.getSymbolAtLocation(node.name)) !== node)
                    continue;
                if (ts.isClassDeclaration(node))
                    classes.push(node);
                else
                    faces.push(node);
            }
        }
        if (!classes.length)
            return groups;
        const said = new Set(classes.flatMap(c => [...this.faces(c)])), data = new Set(faces.filter(f => ![f, ...this.faces(f)].some(n => n.members.some(ts.isMethodSignature))));
        const written = [...data].some(face => said.has(face)) ? this.written(files) : data;
        for (const face of data)
            if (!said.has(face) || written.has(face))
                faces.splice(faces.indexOf(face), 1);
        for (const node of [...classes, ...faces])
            names.add(node.name.text);
        for (const file of files) {
            for (const node of file.statements) {
                if (!ts.isImportDeclaration(node) || !node.importClause)
                    continue; // import { WolfState as State }, or its default by any name
                if (node.importClause.name)
                    names.add(node.importClause.name.text);
                const named = node.importClause.namedBindings;
                if (named && ts.isNamedImports(named))
                    for (const e of named.elements)
                        if (e.propertyName)
                            names.add(e.name.text);
            }
        }
        const under = new Map();
        for (const cls of classes) {
            for (const up of [this.above(cls), ...this.faces(cls)])
                if (up)
                    under.set(up, [...under.get(up) ?? [], cls]);
        }
        // What the match's code names, itself or through the classes it names
        const reached = new Set(), held = new Set(), nullable = new Set(), next = [...this.simulated()];
        const reach = (node) => {
            if (reached.has(node))
                return;
            reached.add(node);
            if (ts.isClassDeclaration(node))
                next.push(node);
            const up = this.above(node);
            if (up)
                reach(up);
            for (const cls of under.get(node) ?? [])
                reach(cls);
        };
        const visit = (n) => {
            if (ts.isHeritageClause(n))
                return;
            if (ts.isIdentifier(n)) {
                const to = names.has(n.text) ? this.own(this.checker.getSymbolAtLocation(n)) : undefined;
                if (!to || !ts.isClassDeclaration(to) && !ts.isInterfaceDeclaration(to))
                    return;
                if (ts.isInterfaceDeclaration(to))
                    held.add(to);
                reach(to);
                return;
            }
            if (ts.isUnionTypeNode(n) && n.types.some(isNull)) {
                for (const t of n.types) {
                    const to = ts.isTypeReferenceNode(t) ? this.own(this.checker.getSymbolAtLocation(t.typeName)) : undefined;
                    if (to && ts.isClassDeclaration(to))
                        nullable.add(to);
                }
            }
            ts.forEachChild(n, visit);
        };
        for (let at = next.pop(); at; at = next.pop())
            ts.forEachChild(at, visit);
        const sets = new Map();
        const join = (a, b) => {
            const into = sets.get(a) ?? new Set([a]), from = sets.get(b) ?? new Set([b]);
            for (const n of from)
                into.add(n);
            for (const n of into)
                sets.set(n, into);
        };
        for (const cls of classes) {
            const up = this.above(cls);
            if (up)
                join(up, cls);
            for (const face of this.faces(cls))
                if (held.has(face) && faces.includes(face))
                    join(face, cls);
            if (nullable.has(cls) && !sets.has(cls))
                sets.set(cls, new Set([cls]));
        }
        const order = new Map([...faces, ...classes].map((n, i) => [n, i]));
        const depth = (n) => ts.isClassDeclaration(n) ? this.chain(n).length : 0;
        for (const set of new Set(sets.values())) {
            const nodes = [...set].sort((a, b) => depth(a) - depth(b) || order.get(a) - order.get(b));
            const group = {
                nodes, root: nodes.find(n => ts.isInterfaceDeclaration(n) && ![...this.faces(n)].some(f => set.has(f))) ?? nodes[0],
                kinds: classes.filter(c => set.has(c) && !has(c, ts.ModifierFlags.Abstract)),
            };
            for (const n of nodes)
                groups.set(n, group);
        }
        return groups;
    }
}
/** The types after a class's `extends` or `implements`. */
function heritage(node, token) {
    return node.heritageClauses?.find(h => h.token === token)?.types ?? [];
}
/** `null` as a type. */
export function isNull(node) {
    return ts.isLiteralTypeNode(node) && node.literal.kind === ts.SyntaxKind.NullKeyword;
}
function has(node, flags) {
    return (ts.getCombinedModifierFlags(node) & flags) !== 0;
}
function bodied(node) {
    return !!node && (ts.isMethodDeclaration(node) || ts.isGetAccessor(node)) && !!node.body;
}
function bare(node) {
    while (ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node))
        node = node.expression;
    return node;
}
/** The class whose method `node` is written in. */
function classAround(node) {
    while (node && !ts.isClassDeclaration(node))
        node = node.parent;
    return node;
}
//# sourceMappingURL=families.js.map