// A member of the game's with the name of one that `Simulated` has gets another in the whole project: `alive` is `isAlive`. Only
// where every place that means it is known, and TypeScript says nothing of the new text that it didn't of the old.
import ts from "@typescript/typescript6";
import { ownMembers } from "../lower/taken.js";
/** What a game's own yes or no is called where `Simulated` has the name. */
export const RENAMES = { alive: "isAlive" };
/** The members of `classes` that have to have another name, and every place that means each. One that isn't certain at every place is left out. */
export function renamed(program, checker, sources, calls, classes) {
    const all = [], places = () => all.flatMap(r => [...r.places]);
    let open = classes.flatMap(cls => ownMembers(cls).filter(m => Object.hasOwn(RENAMES, m.name.text) && !m.isStatic && isYesOrNo(checker, m.name)));
    for (let some = true; some;) { // (What is renamed looks like no other then: another may be certain after it)
        some = false;
        for (const member of open) {
            const from = member.name.text, to = RENAMES[from], had = new Set(places().map(p => p.at));
            if (had.has(member.name))
                continue;
            const found = placesOf(checker, sources, calls, member.name, to, had);
            if (!found || !stillCompiles(program, [...places(), ...found], from, to))
                continue;
            all.push({ from, to, places: found });
            some = true;
        }
        open = open.filter(m => !places().some(p => p.at === m.name));
    }
    return all;
}
function isYesOrNo(checker, name) {
    const type = checker.getTypeAtLocation(name), given = type.getCallSignatures()[0]?.getReturnType() ?? type;
    return checker.typeToString(checker.getBaseTypeOfLiteralType(given)) === "boolean";
}
function placesOf(checker, sources, calls, name, to, had) {
    const from = name.text, quoted = new RegExp(`["'\`]${from}["'\`]`), says = (n) => ts.isStringLiteralLike(n) && n.text === from || !!ts.forEachChild(n, says);
    if (sources.some(f => quoted.test(f.text) && says(f)))
        return null; // (rock["alive"], "alive" in rock)
    /** What each name means: members that are one, by any of them. */
    const same = new Map(), root = (s) => {
        let at = s;
        while (same.has(at))
            at = same.get(at);
        return at;
    };
    const join = (all) => {
        for (const one of all.slice(1))
            if (root(one) !== root(all[0]))
                same.set(root(one), root(all[0]));
    };
    const meant = (s) => s ? checker.getRootSymbols(s) : [], of = (type) => type ? meant(checker.getPropertyOfType(checker.getNonNullableType(type), from)) : [];
    const found = [], members = new Set();
    for (const at of calls.named(from)) {
        if (had.has(at))
            continue;
        const { parent } = at;
        let symbols, by = to;
        if (ts.isBindingElement(parent) && ts.isObjectBindingPattern(parent.parent) && (parent.propertyName ?? parent.name) === at) {
            symbols = of(checker.getTypeAtLocation(parent.parent));
            if (!parent.propertyName)
                by = `${to}: ${from}`;
        }
        else if (ts.isShorthandPropertyAssignment(parent) && parent.name === at || ts.isPropertyAssignment(parent) && parent.name === at) {
            symbols = [...meant(checker.getSymbolAtLocation(at)), ...of(checker.getContextualType(parent.parent))];
            if (ts.isShorthandPropertyAssignment(parent))
                by = `${to}: ${from}`;
        }
        else if (ts.isParameter(parent) && parent.name === at && ts.isParameterPropertyDeclaration(parent, parent.parent))
            symbols = checker.getSymbolsOfParameterPropertyDeclaration(parent, from);
        else {
            symbols = meant(checker.getSymbolAtLocation(at));
            if (ts.isPropertyAccessExpression(parent) && parent.name === at && !symbols.length)
                return null; // (Of any)
        }
        if (!symbols.length)
            continue;
        join(symbols);
        found.push({ at, symbols, by });
        if (ts.isClassElement(parent) || ts.isTypeElement(parent) || ts.isObjectLiteralElement(parent))
            symbols.forEach(s => members.add(s));
        const owner = parent.parent;
        if ((ts.isClassElement(parent) || ts.isTypeElement(parent)) && (ts.isClassLike(owner) || ts.isInterfaceDeclaration(owner))) {
            for (const above of owner.heritageClauses?.flatMap(c => [...c.types]) ?? []) {
                if (checker.getTypeAtLocation(above).getSymbol()?.name === "Simulated")
                    continue;
                join([symbols[0], ...of(checker.getTypeAtLocation(above))]);
            }
        }
    }
    const one = checker.getSymbolAtLocation(name), ours = one && root(checker.getRootSymbols(one)[0]), isOurs = (s) => root(s) === ours;
    const all = new Set([...members, ...found.flatMap(f => [...f.symbols]), ...same.keys()]);
    for (const s of all) {
        for (const d of s.declarations ?? []) {
            if (isOurs(s) ? d.getSourceFile().isDeclarationFile || ts.isClassLike(d.parent) && !!checker.getPropertyOfType(checker.getTypeAtLocation(d.parent), to)
                // (One that only looks the same could be handed the other)
                : ts.isTypeElement(d) || ts.isObjectLiteralElement(d))
                return null;
        }
    }
    return found.filter(f => f.symbols.some(isOurs)).map(({ at, by }) => ({ at, by }));
}
function stillCompiles(program, places, from, to) {
    const texts = new Map(), files = new Set(places.map(p => p.at.getSourceFile()));
    for (const file of files) {
        let text = file.text;
        for (const { at, by } of places.filter(p => p.at.getSourceFile() === file).sort((a, b) => b.at.pos - a.at.pos))
            text = text.slice(0, at.getStart(file)) + by + text.slice(at.end);
        texts.set(file.fileName, text);
    }
    const options = program.getCompilerOptions(), host = ts.createCompilerHost(options), read = host.getSourceFile;
    host.getSourceFile = (name, how, ...rest) => {
        const text = texts.get(name);
        return text === undefined ? program.getSourceFile(name) ?? read(name, how, ...rest) : ts.createSourceFile(name, text, how, true);
    };
    const now = ts.createProgram({ rootNames: program.getRootFileNames(), options, host, oldProgram: program });
    const said = (of, name) => of.getSemanticDiagnostics(of.getSourceFile(name)).filter(d => d.category === ts.DiagnosticCategory.Error)
        .map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n").replaceAll(to, from));
    return [...texts.keys()].every(name => {
        const before = said(program, name);
        return said(now, name).every(text => before.includes(text));
    });
}
//# sourceMappingURL=rename.js.map