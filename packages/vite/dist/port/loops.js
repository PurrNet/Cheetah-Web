// Who calls a tick from inside the match's own classes. `update() { this.step(dt); }` is the match, which calls update. A page's loop
// in the class is the page, though: `loop = now => { this.update(step); requestAnimationFrame(this.loop); }`.
import ts from "@typescript/typescript6";
import { takes } from "./pace.js";
export class Loops {
    calls;
    ticks;
    /** `ticks`: those of the match. */
    constructor(calls, ticks) {
        this.calls = calls;
        this.ticks = ticks;
    }
    /** What runs `n`. */
    of(n) {
        return this.up(n, new Set());
    }
    /** Whether `f` asks for the page's next frame, or a time, to be called again itself. */
    isLoop(f) {
        const isIn = (n) => !!ts.findAncestor(n, p => p === f);
        return this.calls.handed(f).some(use => use !== f && isIn(use) && takes(use)) || this.calls.of(f).some(call => {
            const by = ts.findAncestor(call, ts.isFunctionLike);
            return !!by && by !== f && isIn(by) && this.calls.handed(by).some(takes);
        });
    }
    up(n, seen) {
        const f = ts.findAncestor(n.parent, ts.isFunctionLike);
        if (!f || seen.has(f))
            return undefined;
        seen.add(f);
        if (this.ticks.has(f) && !this.isLoop(f))
            return f;
        // (A function that is handed over runs where it is: `this.rocks.forEach(rock => this.step(rock))`)
        const told = [...this.calls.handed(f).map(use => takes(use) ? "page" : this.up(use, seen)), ...this.calls.of(f).map(call => this.up(call, seen))];
        return told.find(t => t && t !== "page") ?? (this.ticks.has(f) ? "page" : told.find(Boolean));
    }
}
//# sourceMappingURL=loops.js.map