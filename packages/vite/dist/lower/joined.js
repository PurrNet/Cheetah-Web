/**
 * Types and values written as others and more: `interface Gun extends Item`, `type Gun = Item & { shots: i32 }` and
 * `{ ...slot, count: 1 }`. The match has each as one struct with every field.
 */
import ts from "@typescript/typescript6";
/** Every field `node` has, its own and those of the types it's made of, or what of it can't be read. */
export function fieldsOf(checker, node) {
    const seen = new Set();
    let unread = null;
    const typed = (field) => field.type?.getText().replace(/\s+/g, ""); // (i32 and f32 are one to TypeScript)
    const written = (members) => new Map(members.map(m => [m.name?.getText() ?? `[${m.pos}]`, m]));
    // `Item & { count: i32 }`: a value is both, so a field that one of them says is there is there
    const both = (all, more) => {
        for (const [name, m] of more) {
            const had = all.get(name);
            if (had && ts.isPropertySignature(had) && ts.isPropertySignature(m)) {
                if (typed(had) !== typed(m))
                    unread ??= { at: node.name, what: name, twice: true };
                if (!had.questionToken)
                    continue;
            }
            all.set(name, m);
        }
        return all;
    };
    const named = (name, args, at) => {
        let symbol = checker.getSymbolAtLocation(name);
        if (symbol && symbol.flags & ts.SymbolFlags.Alias)
            symbol = checker.getAliasedSymbol(symbol);
        const made = symbol?.declarations?.length === 1 ? symbol.declarations[0] : null;
        if (made && !args?.length && (ts.isInterfaceDeclaration(made) || ts.isTypeAliasDeclaration(made)) && !made.typeParameters?.length
            && !made.getSourceFile().isDeclarationFile)
            return of(made);
        unread ??= { at, what: at.getText() };
        return new Map();
    };
    const type = (t) => {
        while (ts.isParenthesizedTypeNode(t))
            t = t.type;
        if (ts.isTypeLiteralNode(t))
            return written(t.members);
        if (ts.isIntersectionTypeNode(t))
            return t.types.map(type).reduce(both, new Map());
        if (ts.isTypeReferenceNode(t))
            return named(t.typeName, t.typeArguments, t);
        unread ??= { at: t, what: t.getText() };
        return new Map();
    };
    const of = (made) => {
        if (seen.has(made))
            return new Map(); // (What is made of itself is TypeScript's to say, and what two parts are made of is the same)
        seen.add(made);
        if (ts.isTypeAliasDeclaration(made))
            return type(made.type);
        const all = new Map();
        for (const base of made.heritageClauses?.flatMap(h => [...h.types]) ?? [])
            both(all, named(base.expression, base.typeArguments, base));
        for (const [name, m] of written(made.members))
            all.set(name, m); // (Its own says more of a base's: `kind: Kind.Gun`)
        return all;
    };
    const all = of(node);
    return unread ?? [...all.values()];
}
/** Whether `{ ...slot, count: 1 }` has every field it names in `fields`: it's another of what slot is. */
export function onlyHas(node, fields) {
    return node.properties.every(p => ts.isSpreadAssignment(p) || !!p.name && fields.some(f => f.name === p.name.getText()));
}
//# sourceMappingURL=joined.js.map