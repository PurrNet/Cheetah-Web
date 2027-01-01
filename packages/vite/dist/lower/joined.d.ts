/**
 * Types and values written as others and more: `interface Gun extends Item`, `type Gun = Item & { shots: i32 }` and
 * `{ ...slot, count: 1 }`. The match has each as one struct with every field.
 */
import ts from "@typescript/typescript6";
/** A type that can't be a part of another, or a field that two parts have as different types. */
export type Unread = {
    at: ts.Node;
    what: string;
    twice?: true;
};
/** Every field `node` has, its own and those of the types it's made of, or what of it can't be read. */
export declare function fieldsOf(checker: ts.TypeChecker, node: ts.TypeAliasDeclaration | ts.InterfaceDeclaration): readonly ts.TypeElement[] | Unread;
/** Whether `{ ...slot, count: 1 }` has every field it names in `fields`: it's another of what slot is. */
export declare function onlyHas(node: ts.ObjectLiteralExpression, fields: readonly {
    name: string;
}[]): boolean;
//# sourceMappingURL=joined.d.ts.map