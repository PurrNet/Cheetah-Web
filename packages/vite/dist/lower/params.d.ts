import { type PType, type SimMethod, type SimParam } from "./model.js";
import type { Tree } from "./tree.js";
/** What a call hands over in one place. `of`: the method's own parameter, null where only another class's has one there. */
export interface Hand {
    readonly name: string;
    readonly type: PType;
    readonly of: SimParam | null;
}
/** What a call hands `p`: none where it leaves it out. */
export declare function handedType(p: SimParam): PType;
/** The fewest values a call of `method` gives. */
export declare function leastGiven(params: readonly SimParam[]): number;
/** What every call of `method`, or of one that stands in for it, hands over. */
export declare function handsOf(tree: Tree, method: SimMethod): Hand[];
/** The parameter of `method` that needs a value where a call may leave it out: a call goes by the method above it, which says so. */
export declare function neededBelow(tree: Tree, method: SimMethod): {
    readonly needs: SimParam;
    readonly above: SimMethod;
} | null;
//# sourceMappingURL=params.d.ts.map