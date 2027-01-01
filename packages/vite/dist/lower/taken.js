// A simulated class's own member with the name of one that every simulated class has: `alive = true`, `destroy() { ... }`. TypeScript
// says a page of it where the types differ, and nothing where they're the same, though a call would then run the match's own.
// A method that the match calls by its mark, `@simulate send() { ... }`, is one only where TypeScript objects, and where a line calls it
// (isMarked, at the call).
import ts from "@typescript/typescript6";
import { ownName } from "./classes.js";
import { problemAt } from "./model.js";
/** What TypeScript says of a member that isn't what the class above has: at the member, and at the class. */
const AT_MEMBER = new Set([2416, 2423, 2424, 2425, 2426, 2610, 2611]), AT_CLASS = new Set([2415, 2417]);
/** The members of `file`'s classes that `Simulated` has already. */
export class Taken {
    problems;
    /** Where each is, and the name of each class with one. */
    members = new Set();
    classes = new Set();
    /** Where TypeScript says that one isn't what the class above has. */
    at;
    /** `errors`: TypeScript's own of the file. */
    constructor(checker, file, errors) {
        const problems = [];
        this.at = new Set(errors.flatMap(e => e.start !== undefined && (AT_MEMBER.has(e.code) || AT_CLASS.has(e.code)) ? [e.start] : []));
        const visit = (node) => {
            if (ts.isClassDeclaration(node))
                problems.push(...this.of(checker, node));
            ts.forEachChild(node, visit);
        };
        visit(file);
        this.problems = problems;
    }
    /** Whether `error` is TypeScript's own word for one of these. */
    says(error) {
        return error.start !== undefined && (AT_MEMBER.has(error.code) ? this.members : AT_CLASS.has(error.code) ? this.classes : null)?.has(error.start) === true;
    }
    of(checker, cls) {
        const all = ownMembers(cls), of = all.length ? simulatedAbove(checker, cls) : null, said = new Set();
        if (!of)
            return [];
        return all.flatMap(({ name, isStatic }) => {
            const has = isStatic ? of.statics : of.members;
            if (!has.has(name.text) || isMarked(name.parent) && !this.at.has(name.getStart()) && !this.at.has((cls.name ?? cls).getStart()))
                return [];
            this.members.add(name.getStart());
            this.classes.add((cls.name ?? cls).getStart());
            // (A getter and its setter are one, and so is what a class of the game's above it has: said there)
            if (said.has(name.text) || of.between.some(c => ownMembers(c).some(m => m.isStatic === isStatic && m.name.text === name.text)))
                return [];
            said.add(name.text);
            return [problemAt("PTS0006", name, takenSaid(name.text, cls.name?.text))];
        });
    }
}
/** Whether `node` is a method with a mark, which the match calls. */
export const isMarked = (node) => !!node && ts.isMethodDeclaration(node) && !!ts.getDecorators(node)?.length;
/** What a member of `cls` is refused with whose name `Simulated` has. */
export const takenSaid = (name, cls) => `Simulated has ${/^[aeiou]/i.test(name) ? "an" : "a"} ${name} already. Rename ${cls ? `${cls}'s` : "this one"}.`;
/** Each member a class declares itself, its constructor's parameters that are fields too. */
export function ownMembers(cls) {
    return cls.members.flatMap(m => ts.isConstructorDeclaration(m)
        ? m.parameters.flatMap(p => ts.isIdentifier(p.name) && ts.isParameterPropertyDeclaration(p, m) ? [{ name: p.name, isStatic: false }] : [])
        : m.name && ts.isIdentifier(m.name) ? [{ name: m.name, isStatic: !!(ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static) }] : []);
}
/** The names that `Simulated`, which `cls` extends, has of its own, and the game's classes between the two. Null of any other class. */
function simulatedAbove(checker, cls) {
    const between = [];
    for (let at = cls; at;) {
        const written = at.heritageClauses?.find(h => h.token === ts.SyntaxKind.ExtendsKeyword)?.types[0]?.expression;
        const symbol = written && checker.getSymbolAtLocation(written);
        if (!symbol)
            return null;
        const above = (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol).declarations?.find(ts.isClassDeclaration);
        if (!above || between.includes(above))
            return null;
        if (ownName(checker, symbol) === "Simulated") {
            const own = ownMembers(above);
            return { members: new Set(own.filter(m => !m.isStatic).map(m => m.name.text)), statics: new Set(own.filter(m => m.isStatic).map(m => m.name.text)), between };
        }
        between.push(at = above);
    }
    return null;
}
//# sourceMappingURL=taken.js.map