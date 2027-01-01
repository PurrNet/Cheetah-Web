/** A Map and a Set that can go back to what they had: what is only tried is taken out again, with no look at all the others. */
export class GrowingMap extends Map {
    order = [];
    set(key, value) {
        if (!this.has(key))
            this.order.push(key);
        return super.set(key, value);
    }
    /** Takes out all but the `count` that came first. */
    back(count) {
        while (this.order.length > count)
            super.delete(this.order.pop());
    }
}
export class GrowingSet extends Set {
    order = [];
    add(key) {
        if (!this.has(key))
            this.order.push(key);
        return super.add(key);
    }
    /** ...as a Map does. */
    back(count) {
        while (this.order.length > count)
            super.delete(this.order.pop());
    }
}
//# sourceMappingURL=growing.js.map