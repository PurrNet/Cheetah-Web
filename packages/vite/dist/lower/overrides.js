/** Which members of the classes and interfaces stand in for each other: a call may run any of them, so they take and give the same. */
import ts from "@typescript/typescript6";
export class Overrides {
    checker;
    files;
    /** Every member of the files by its name, looked for once. */
    named = null;
    /** Of each name that was asked for: what each member of it is one of. */
    families = new Map();
    ups = new Map();
    constructor(checker, files) {
        this.checker = checker;
        this.files = files;
    }
    /** `m`, and all that it stands in for or that stand in for it. */
    of(m) {
        const name = nameOf(m);
        let families = this.families.get(name);
        if (!families)
            this.families.set(name, families = this.familiesOf(this.members(name)));
        return families.get(m) ?? new Set([m]);
    }
    /** The one of them that stands in for no other. */
    top(m) {
        const all = [...this.of(m)], up = this.above(m.parent);
        return all.find(o => up.has(o.parent) && !all.some(p => this.above(o.parent).has(p.parent))) ?? m;
    }
    /** Those of `all`, members of one name, that stand in for each other, in one set each. */
    familiesOf(all) {
        const of = new Map(), family = new Map();
        for (const m of all) {
            of.set(m.parent, [...of.get(m.parent) ?? [], m]);
            family.set(m, new Set([m]));
        }
        for (const m of all)
            for (const up of this.above(m.parent))
                for (const other of of.get(up) ?? []) {
                    const one = family.get(m), more = family.get(other), [into, from] = one.size < more.size ? [more, one] : [one, more];
                    if (one !== more)
                        for (const each of from)
                            family.set(each, into.add(each));
                }
        return family;
    }
    members(name) {
        if (!this.named) {
            const named = this.named = new Map(), visit = (n) => {
                if (ts.isMethodDeclaration(n) || ts.isMethodSignature(n) || ts.isGetAccessorDeclaration(n) || ts.isPropertyDeclaration(n) || ts.isPropertySignature(n)) {
                    const own = nameOf(n), had = named.get(own);
                    if (had)
                        had.push(n);
                    else
                        named.set(own, [n]);
                }
                ts.forEachChild(n, visit);
            };
            for (const file of this.files)
                visit(file);
        }
        return this.named.get(name) ?? [];
    }
    /** What the class or interface `of` is one of too: all that it extends and implements. */
    above(of) {
        let found = this.ups.get(of);
        if (!found)
            this.ups.set(of, found = this.find(of, new Set()));
        return found;
    }
    find(of, found) {
        for (const h of of.heritageClauses ?? [])
            for (const { expression } of h.types) {
                let symbol = this.checker.getSymbolAtLocation(expression);
                if (symbol && symbol.flags & ts.SymbolFlags.Alias)
                    symbol = this.checker.getAliasedSymbol(symbol);
                for (const d of symbol?.declarations ?? [])
                    if (!found.has(d))
                        this.find(d, found.add(d));
            }
        return found;
    }
}
/** Its name, and whether it's the class's own: `static make()` stands in for no `make()`. */
function nameOf(m) {
    return `${ts.canHaveModifiers(m) && ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static ? "static " : ""}${m.name.getText()}`;
}
//# sourceMappingURL=overrides.js.map