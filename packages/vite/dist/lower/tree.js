// Classes under classes: who extends whom, which body a name runs for which class, and
// what that makes of the game's code. Every class is known when the game is built, so the pick is never made at run
// time on the entity's own: an entry runs as one system for each set of classes its calls resolve the same for, a
// method is compiled once for each such set, and a call through a reference tests the entity's class deepest first.
import ts from "@typescript/typescript6";
import { makerOf, partsOf } from "./making.js";
export class Tree {
    functions;
    children = new Map();
    callsOf = new Map();
    signatures = new Map();
    constructor(all, functions) {
        this.functions = functions;
        for (const cls of all) {
            if (!cls.base)
                continue;
            const list = this.children.get(cls.base) ?? [];
            list.push(cls);
            this.children.set(cls.base, list);
        }
    }
    /** The classes that extend `cls` itself. */
    under(cls) {
        return this.children.get(cls) ?? [];
    }
    depth(cls) {
        let n = 0;
        for (let at = cls.base; at; at = at.base)
            n++;
        return n;
    }
    /** `cls` and every class under it, each before those under it. */
    subtree(cls) {
        const out = [];
        const go = (c) => { out.push(c); for (const k of this.under(c))
            go(k); };
        go(cls);
        return out;
    }
    /** `a` is `b` or a class under it. */
    isUnder(a, b) {
        for (let at = a; at; at = at.base)
            if (at === b)
                return true;
        return false;
    }
    /** The method `name` of an object of `at`: its own, or the nearest above it. */
    method(name, at, isStatic = false) {
        for (let c = at; c; c = c.base) {
            const m = c.methods.find(x => x.name === name && x.isStatic === isStatic);
            if (m)
                return m;
        }
        return undefined;
    }
    /** The field `name` of an entity of `at`, and the class that declares it: its component holds it. */
    field(name, at) {
        for (let c = at; c; c = c.base) {
            const field = c.fields.find(f => f.name === name);
            if (field)
                return { field, owner: c };
        }
        return undefined;
    }
    /** A static field, the declaring class's: `Harvester.count` where Unit declares it is Unit's. */
    staticField(name, at) {
        for (let c = at; c; c = c.base) {
            const field = c.statics.find(f => f.name === name);
            if (field)
                return { field, owner: c };
        }
        return undefined;
    }
    /** A @local field of the class or one above it. */
    isLocal(name, at) {
        for (let c = at; c; c = c.base)
            if (c.locals.includes(name))
                return true;
        return false;
    }
    /** What the field `name` of an object of `at` holds, where it's this machine's by its type. */
    pageTyped(name, at) {
        for (let c = at; c; c = c.base)
            if (c.pageTyped.has(name))
                return c.pageTyped.get(name);
        return undefined;
    }
    /** The methods a body calls on `this` (by name: which body runs is the class's) and through `super`, a constructor's `super(...)` too. */
    calls(m) {
        let found = this.callsOf.get(m);
        if (found)
            return found;
        found = { names: [], supers: [] };
        this.callsOf.set(m, found);
        const { names, supers } = found;
        const visit = (n) => {
            if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
                const object = n.expression.expression;
                const name = n.expression.name.text;
                if (object.kind === ts.SyntaxKind.ThisKeyword && this.method(name, m.owner) && !names.includes(name)) {
                    names.push(name);
                }
                else if (name === "run" && ts.isPropertyAccessExpression(object) && n.arguments[0]?.kind === ts.SyntaxKind.ThisKeyword) {
                    // A behavior tree's run calls its steps, which only the tree's own class may write (Code.formPlace)
                    const steps = m.owner.behaviorTrees.find(b => b.name === object.name.text)?.leaves ?? [];
                    for (const step of steps)
                        if (!names.includes(step.name))
                            names.push(step.name);
                }
                else if (object.kind === ts.SyntaxKind.SuperKeyword && m.owner.base) {
                    const target = this.method(name, m.owner.base);
                    if (target && !supers.includes(target))
                        supers.push(target);
                }
            }
            n.forEachChild(visit);
        };
        if (m.isStatic)
            return found;
        for (const p of m.params)
            if (p.start)
                visit(p.start); // hit(by: i32 = this.base())
        if (m.begins) {
            const above = makerOf(m.owner.base);
            if (above)
                supers.push(above);
            partsOf(m).forEach(visit);
        }
        else if (m.node.body)
            visit(m.node.body);
        return found;
    }
    /** What `m`'s code runs, run for an entity of `view`: each name called on `this`, to the body it runs. */
    reach(m, view) {
        const out = new Map();
        const seen = new Set();
        const go = (x) => {
            if (seen.has(x))
                return;
            seen.add(x);
            const { names, supers } = this.calls(x);
            for (const name of names) {
                const resolved = this.method(name, view);
                if (!resolved || resolved.kind === "viewCall")
                    continue; // (a @viewCall is the page's: its call is a send)
                out.set(name, resolved);
                go(resolved);
            }
            for (const s of supers)
                go(s);
        };
        go(m);
        return out;
    }
    /** What tells two classes' runs of `m` apart: the same signature, the same code. */
    signature(m, view) {
        const key = `${m.owner.name}.${m.name}@${view.name}`;
        let sig = this.signatures.get(key);
        if (sig === undefined) {
            sig = [...this.reach(m, view)].map(([n, r]) => `${n}=${r.owner.name}`).sort().join(",");
            this.signatures.set(key, sig);
        }
        return sig;
    }
    /** A method called on `this` that's abstract for `view`: nothing above it gave it a body. */
    abstractIn(m, view) {
        for (const r of this.reach(m, view).values())
            if (r.isAbstract)
                return r;
        return undefined;
    }
    /** The highest class between `m`'s and `view` whose run of `m` is `view`'s: the copy both share. */
    canonical(m, view) {
        if (m.isStatic)
            return m.owner;
        const path = [];
        for (let c = view; c; c = c.base) {
            path.unshift(c);
            if (c === m.owner)
                break;
        }
        const sig = this.signature(m, view);
        return path.find(c => this.signature(m, c) === sig) ?? view;
    }
    variant(m, view, form) {
        const at = this.canonical(m, view);
        const tail = at === m.owner ? "" : `_${at.name}`;
        const wanted = `${m.purr}${tail}${form === "base" ? "_base" : ""}`;
        const purr = wanted === m.purr ? wanted : this.functions.of(wanted, `${m.purr} of ${at.name}, ${form}`);
        return { method: m, view: at, form, key: `${purr}|${form}`, purr };
    }
    /** The body a behavior tree's step runs for an entity of `view`. */
    step(leaf, view) {
        return this.variant(this.method(leaf.name, view) ?? leaf, view, "function");
    }
    /** A behavior tree's Run for an entity of `view`: that of the highest class whose steps are all the same bodies. */
    treeRun(bt, view) {
        const steps = (c) => bt.leaves.map(leaf => this.step(leaf, c).key).join();
        const own = steps(view);
        let cls = view;
        for (let c = view; c; c = c === bt.owner ? null : c.base)
            if (steps(c) === own)
                cls = c;
        return { cls, purr: cls === bt.owner ? bt.run : this.functions.of(`${bt.run}_${cls.name}`, `${bt.owner.name}.${bt.name}.run of ${cls.name}`) };
    }
    /** The nearest classes under an entry's own that override it: each runs its own system. */
    overriders(e) {
        const out = [];
        const go = (c) => {
            for (const k of this.under(c)) {
                if (k.methods.some(m => m.name === e.name && !m.isStatic))
                    out.push(k);
                else
                    go(k);
            }
        };
        go(e.owner);
        return out;
    }
    /** An entry's systems: one for each set of classes its calls on `this` resolve the same for. */
    regions(e) {
        const overriders = new Set(this.overriders(e));
        const domain = [];
        const collect = (c) => { domain.push(c); for (const k of this.under(c))
            if (!overriders.has(k))
                collect(k); };
        collect(e.owner);
        const roots = domain.filter(c => c === e.owner || this.signature(e, c) !== this.signature(e, c.base));
        const stops = new Set([...roots, ...overriders]);
        return roots.map(root => {
            const without = [];
            const members = [root];
            const go = (c) => {
                for (const k of this.under(c)) {
                    if (stops.has(k))
                        without.push(k);
                    else {
                        members.push(k);
                        go(k);
                    }
                }
            };
            go(root);
            return { root, purr: root === e.owner ? e.purr : this.functions.of(`${root.name}_${e.name}`, `${e.purr} system of ${root.name}`), without,
                written: members.some(m => !m.isAbstract) };
        });
    }
    /**
     * A call of `name` through a reference of `on`: the one body every class that can be spawned under it runs
     * (direct), or the classes to test, deepest first.
     */
    dispatch(on, name, form = "function") {
        const variantOf = (c) => this.variant(this.method(name, c), c, form);
        const roots = [];
        const byClass = new Map();
        for (const c of this.subtree(on)) {
            const v = variantOf(c);
            const above = c === on ? undefined : byClass.get(c.base);
            const group = above && above.variant.key === v.key ? above : { cls: c, variant: v, members: [] };
            if (group !== above)
                roots.push(group);
            group.members.push(c);
            byClass.set(c, group);
        }
        const written = roots.filter(r => r.members.some(m => !m.isAbstract));
        if (written.length <= 1)
            return { direct: (written[0] ?? roots[0]).variant };
        const cases = written.map((r, i) => ({ r, i }))
            .sort((a, b) => this.depth(b.r.cls) - this.depth(a.r.cls) || a.i - b.i)
            .map(({ r }) => ({ cls: r.cls, variant: r.variant }));
        let said = `${name}_any`; // (A method of theirs may have the name)
        while (this.subtree(on).some(c => this.method(said, c)))
            said += '_';
        const purr = this.functions.of(`${on.name}_${said}`, `any ${on.name}.${name}`);
        return { any: { on, name, key: purr, purr, cases } };
    }
}
//# sourceMappingURL=tree.js.map