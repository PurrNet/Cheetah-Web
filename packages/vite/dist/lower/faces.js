/** `leave?: () => void;` of an interface is read as `leave?(): void;`, as its classes have a method there. */
import ts from "@typescript/typescript6";
/** The text of `file` with that, and every other place where it was: what it's shorter by is spaces. Null where it has none. */
export function withMethods(file) {
    const { text } = file;
    if (!/\binterface\b/.test(text) || !text.includes("=>"))
        return null;
    const puts = [];
    const visit = (n) => {
        if (ts.isInterfaceDeclaration(n))
            for (const m of n.members)
                put(m);
        else if (ts.isSourceFile(n) || ts.isModuleDeclaration(n) || ts.isModuleBlock(n))
            ts.forEachChild(n, visit);
    };
    const put = (m) => {
        let of = ts.isPropertySignature(m) && ts.isIdentifier(m.name) ? m.type : undefined;
        const whole = of;
        while (of && ts.isParenthesizedTypeNode(of))
            of = of.type;
        if (!whole || !of || !ts.isFunctionTypeNode(of))
            return;
        const { name, modifiers, questionToken } = m, back = of.type.getStart(file), at = text.lastIndexOf("=>", back);
        if (modifiers)
            puts.push([modifiers.pos, name.getStart(file), ""]); // (A method can't be readonly)
        puts.push([(questionToken ?? name).end, of.getStart(file), ""], [at, at + 2, ":"], [of.end, whole.end, ""]);
    };
    visit(file);
    if (!puts.length)
        return null;
    let all = "", end = 0;
    for (const [from, to, as] of puts) {
        all += text.slice(end, from) + as + text.slice(from, to).slice(as.length).replace(/[^\s]/g, " ");
        end = to;
    }
    return all + text.slice(end);
}
//# sourceMappingURL=faces.js.map