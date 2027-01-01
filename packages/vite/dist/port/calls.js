// What calls each function of a project, what is handed it by name, and what is put in each variable and field: gathered once,
// as the types of every call of a project take long to ask.
import ts from "@typescript/typescript6";
/** What `on.name` is declared as. */
export function memberDeclaration(checker, on) {
    let symbol = checker.getSymbolAtLocation(on.name);
    if (symbol && symbol.flags & ts.SymbolFlags.Alias)
        symbol = checker.getAliasedSymbol(symbol);
    return symbol?.valueDeclaration ?? symbol?.declarations?.[0];
}
/** The name `f` is called by: its own, or that of the field or the variable it's put in. */
function nameOf(f) {
    if (f.name || !ts.isArrowFunction(f) && !ts.isFunctionExpression(f))
        return f.name;
    return ts.isPropertyDeclaration(f.parent) || ts.isVariableDeclaration(f.parent) ? f.parent.name : undefined;
}
export function callsOf(checker, sources) {
    // (By the words alone: what each of them means is asked of those with the name that is looked for)
    const named = new Map(), news = [];
    const look = (n) => {
        if (ts.isIdentifier(n) && n.text)
            (named.get(n.text) ?? named.set(n.text, []).get(n.text)).push(n);
        if (ts.isNewExpression(n))
            news.push(n);
        ts.forEachChild(n, look);
    };
    for (const file of sources)
        look(file);
    /** The places of each name by what they mean there, in their order: each is asked once, however many classes have a method of that name. */
    const meant = new Map();
    const places = (word, symbols) => {
        let by = meant.get(word);
        if (!by) {
            meant.set(word, by = new Map());
            for (const [i, at] of (named.get(word) ?? []).entries()) {
                let symbol = checker.getSymbolAtLocation(at);
                if (symbol && symbol.flags & ts.SymbolFlags.Alias)
                    symbol = checker.getAliasedSymbol(symbol);
                // (`for (const one of [ship, rock]) one.update(dt)`: of each)
                for (const one of symbol ? new Set([symbol, ...symbol.flags & ts.SymbolFlags.Transient ? checker.getRootSymbols(symbol) : []]) : [])
                    (by.get(one) ?? by.set(one, []).get(one)).push({ at, i });
            }
        }
        const all = [...symbols].flatMap(s => by.get(s) ?? []);
        return symbols.size < 2 ? all.map(p => p.at) : [...new Set(all.sort((a, b) => a.i - b.i).map(p => p.at))];
    };
    /** `f`'s own symbol, those it overrides, and those of the interfaces that its class and the ones above it implement. */
    const symbols = (f) => {
        const name = nameOf(f), own = name && checker.getSymbolAtLocation(name), all = new Set(own ? [own] : []);
        const member = name?.parent, seen = new Set();
        const above = (node) => {
            if (seen.has(node))
                return;
            seen.add(node);
            for (const type of (node.heritageClauses ?? []).flatMap(c => [...c.types])) {
                const symbol = checker.getTypeAtLocation(type).getSymbol(), has = symbol?.members?.get(own.escapedName);
                if (has)
                    all.add(has);
                for (const d of symbol?.declarations ?? [])
                    if (ts.isClassLike(d) || ts.isInterfaceDeclaration(d))
                        above(d);
            }
        };
        if (own && member && (ts.isMethodDeclaration(member) || ts.isPropertyDeclaration(member)) && ts.isClassLike(member.parent))
            above(member.parent);
        return all;
    };
    const uses = new Map();
    const usesOf = (f) => {
        const kept = uses.get(f);
        if (kept)
            return kept;
        const found = { calls: [], handed: [] }, name = nameOf(f);
        uses.set(f, found);
        if (!name) {
            if (ts.isArrowFunction(f) || ts.isFunctionExpression(f))
                found.handed.push(f);
            return found;
        }
        for (const at of places(name.text, symbols(f))) {
            if (at === name)
                continue;
            let e = ts.isPropertyAccessExpression(at.parent) && at.parent.name === at ? at.parent : at;
            if (!ts.isExpression(e) || e.parent.name === e || ts.isImportSpecifier(e.parent) || ts.isExportSpecifier(e.parent))
                continue;
            while (ts.isParenthesizedExpression(e.parent) || ts.isNonNullExpression(e.parent))
                e = e.parent;
            if (ts.isCallExpression(e.parent) && e.parent.expression === e)
                found.calls.push(e.parent);
            else
                found.handed.push(e);
        }
        return found;
    };
    const puts = new Map();
    let makes;
    const makesOf = () => {
        if (makes)
            return makes;
        makes = new Map();
        for (const n of news) {
            let of = checker.getSymbolAtLocation(n.expression);
            if (of && of.flags & ts.SymbolFlags.Alias)
                of = checker.getAliasedSymbol(of);
            if (of)
                (makes.get(of) ?? makes.set(of, []).get(of)).push(n);
        }
        return makes;
    };
    return {
        of: f => usesOf(f).calls,
        handed: f => usesOf(f).handed,
        puts(symbol) {
            const kept = puts.get(symbol);
            if (kept)
                return kept;
            const all = [];
            puts.set(symbol, all);
            for (const at of places(symbol.name, new Set([symbol]))) {
                let e = ts.isPropertyAccessExpression(at.parent) && at.parent.name === at ? at.parent : at;
                while (ts.isParenthesizedExpression(e.parent) || ts.isNonNullExpression(e.parent))
                    e = e.parent;
                const by = e.parent, isPut = ts.isBinaryExpression(by) && by.left === e && by.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && by.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
                const isStep = (ts.isPrefixUnaryExpression(by) || ts.isPostfixUnaryExpression(by)) && (by.operator === ts.SyntaxKind.PlusPlusToken || by.operator === ts.SyntaxKind.MinusMinusToken);
                const isApart = ts.isArrayLiteralExpression(by) || ts.isShorthandPropertyAssignment(by) || ts.isPropertyAssignment(by) && by.initializer === e; // ([dt] = ..., which a list of it isn't)
                if (!isPut && !isStep && !(isApart && isTarget(by)))
                    continue;
                all.push(isPut ? { op: by.operatorToken.kind, by: by.right } : null);
            }
            return all;
        },
        made(node) {
            const symbol = node.name && checker.getSymbolAtLocation(node.name);
            return symbol && makesOf().get(symbol) || [];
        },
        named: word => named.get(word) ?? [],
    };
}
/** Whether `node` is what a line takes apart into: `[a, b] = ...`. */
function isTarget(node) {
    while (ts.isArrayLiteralExpression(node.parent) || ts.isObjectLiteralExpression(node.parent) || ts.isPropertyAssignment(node.parent) || ts.isShorthandPropertyAssignment(node.parent))
        node = node.parent;
    return ts.isBinaryExpression(node.parent) && node.parent.left === node && node.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken;
}
//# sourceMappingURL=calls.js.map