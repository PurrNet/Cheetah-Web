/** A Map and a Set that can go back to what they had: what is only tried is taken out again, with no look at all the others. */
export declare class GrowingMap<K, V> extends Map<K, V> {
    private readonly order;
    set(key: K, value: V): this;
    /** Takes out all but the `count` that came first. */
    back(count: number): void;
}
export declare class GrowingSet<K> extends Set<K> {
    private readonly order;
    add(key: K): this;
    /** ...as a Map does. */
    back(count: number): void;
}
//# sourceMappingURL=growing.d.ts.map