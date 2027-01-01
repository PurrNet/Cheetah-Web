// What the page's bundle locks of the constants outside the classes: the parts of each that the match reads (Outside.reads), which have the
// value there that they had as the game was built. A line that changes one is an error of the build where it's found (changes.ts), and
// one that isn't throws as it runs.
import ts from "@typescript/typescript6";
/** Each constant's, by the file it's in. */
export function locksOf({ reads }) {
    return [...reads].flatMap(([{ name, node }, read]) => {
        const all = [...read.values()], parts = all.filter(p => !all.some(o => o.length < p.length && o.every((key, i) => key === p[i]))), file = node.getSourceFile();
        const as = (lock) => [{ file, name, lock }];
        if (ts.isPropertyDeclaration(node)) { // static readonly LIST = [4, 6]: another list in its place is a change too
            const { name: cls, end } = node.parent;
            return cls ? as({ end, of: cls.text, parts: parts.map(p => [name, ...p]) }) : [];
        }
        if (ts.isBindingElement(node))
            return as({ end: ts.findAncestor(node, ts.isVariableStatement).end, of: name, parts });
        const value = ts.isExportAssignment(node) ? node.expression : node.initializer;
        return as({ start: value.getStart(file), end: value.end, of: name, parts });
    });
}
//# sourceMappingURL=locks.js.map