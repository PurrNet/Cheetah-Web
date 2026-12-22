import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
// @purrnet/r3f: a PurrNet Cheetah game shown with React Three Fiber (notes/three/r3f.md). @purrnet/three does the showing:
// each entity has a group it moves every frame. What's here is React's side: the match opens and closes with a component,
// what an entity looks like is JSX put in its group, and a component renders again only when what it reads has changed.
//
//   <Canvas>
//       <Simulation game={game}>
//           <Entities of={Runner}>{runner => <RunnerModel runner={runner} />}</Entities>
//       </Simulation>
//   </Canvas>
import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { Group } from "three";
import { Simulation as ThreeSimulation } from "@purrnet/three";
import { entityInfo, PurrError } from "@purrnet/cheetah/binding";
/** The entities of one <Entities>, and the group each has. */
class Shown {
    groups = new Map();
    list = [];
    changed = false;
    listener = null;
}
/** @purrnet/three's simulation, which keeps what each <Entities> shows. */
class Match extends ThreeSimulation {
    kinds = new Map();
    static create(...[game, page, schema, options]) {
        return new Match(game, page, schema, options);
    }
    listOf(kind) { return this.kinds.get(kind)?.list; }
    /** `listener` hears when entities of `kind` come and go. A kind goes on having its groups when no one listens. */
    follow(kind, listener) {
        let shown = this.kinds.get(kind);
        if (!shown) {
            const made = shown = new Shown();
            this.models(kind, entity => {
                const group = new Group();
                made.groups.set(group, entity);
                made.changed = true;
                return group;
            });
            this.kinds.set(kind, shown);
        }
        else if (shown.listener) {
            const name = entityInfo(kind, "<Entities>")?.component.name ?? kind.name;
            throw new PurrError("PWB0011", `There are two <Entities> for ${name}. Use one, and pick what to show by its entity.`);
        }
        const mine = shown;
        mine.listener = listener;
        return () => { mine.listener = null; };
    }
    discard(model) {
        super.discard(model);
        for (const shown of this.kinds.values()) {
            if (shown.groups.delete(model))
                shown.changed = true;
        }
    }
    frame() {
        super.frame();
        for (const shown of this.kinds.values()) {
            if (!shown.changed)
                continue;
            shown.changed = false;
            shown.list = [...shown.groups];
            shown.listener?.();
        }
    }
}
// A page has one simulation at a time (PWB0002), so the hooks find it here, in <Canvas> and out of it alike
let active = null;
/** Resolves once the last <Simulation> to go has let go of the page. */
let turn = Promise.resolve();
const loadListeners = new Set();
const frameListeners = new Set();
const listenTo = (listeners) => (listener) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};
const onLoad = listenTo(loadListeners), onFrame = listenTo(frameListeners);
const tell = (listeners) => { for (const listener of [...listeners])
    listener(); };
function activate(match) {
    active = match;
    tell(loadListeners);
    tell(frameListeners);
}
/**
 * Runs the game while it's mounted, a frame of it before each of the canvas's. A page has one. An error, in loading or
 * from the running game, is thrown to the nearest error boundary.
 */
export function Simulation({ game, children, fallback = null, ...options }) {
    const [scene] = useState(() => new Group());
    const [match, setMatch] = useState(null);
    const [failure, setFailure] = useState(null);
    const canvas = useThree(state => state.gl.domElement);
    const given = useRef(options);
    given.current = options;
    useEffect(() => {
        let over = false, mine = null;
        // One at a time: StrictMode mounts this twice, and a page's next <Simulation> can mount as the last one still loads
        turn = turn.then(async () => {
            if (over)
                return;
            const loaded = await Match.load(game, { canvas, ...given.current, scene });
            if (over)
                return loaded.close();
            mine = loaded;
            activate(loaded);
            setMatch(loaded);
        }).catch((error) => { if (!over)
            setFailure({ error }); });
        return () => {
            over = true;
            if (!mine)
                return;
            if (active === mine)
                activate(null);
            mine.close();
            setMatch(null);
        };
    }, [game, canvas, scene]);
    // Before the page's own useFrame, whose priority is 0: they see where this frame has the match
    useFrame(() => {
        if (!match || match !== active)
            return;
        try {
            match.frame();
        }
        catch (error) {
            setFailure({ error });
            return;
        }
        tell(frameListeners);
    }, -1);
    if (failure)
        throw failure.error;
    return _jsxs(_Fragment, { children: [_jsx("primitive", { object: scene }), match ? children : fallback] });
}
const nothing = [];
/**
 * Shows each entity of a class with what its function returns, in a group the match moves every frame. The function runs
 * when an entity comes, and again when the component around it renders.
 */
export function Entities({ of, children }) {
    const match = useSyncExternalStore(onLoad, () => active, () => null);
    const listen = useCallback((listener) => match ? match.follow(of, listener) : () => { }, [match, of]);
    const list = useSyncExternalStore(listen, () => match?.listOf(of) ?? nothing, () => nothing);
    return list.map(([group, entity]) => _jsx(One, { group: group, entity: entity, show: children }, group.uuid));
}
/** One entity's. Another's coming or going doesn't render it. */
const One = memo(function One({ group, entity, show }) {
    return createPortal(show(entity), group);
});
/**
 * The running simulation, or null until it has loaded. For its commands and `sim.modelOf`, in events and `useFrame`. Works
 * outside `<Canvas>` too.
 */
export function useSimulation() {
    return useSyncExternalStore(onLoad, () => active, () => null);
}
const same = (a, b) => Object.is(a, b)
    || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => Object.is(x, b[i])));
/**
 * What `read` returns of the match, or undefined until it has loaded. It's read after every frame, and the component
 * renders again only when it's another value: return a number, a string, or an array of them or of entities. Works
 * outside `<Canvas>` too, as for a HUD.
 */
export function useMatch(read) {
    const last = useRef(undefined);
    return useSyncExternalStore(onFrame, () => {
        const now = active ? read(active) : undefined;
        // An array is kept as a copy, as the match may fill the same one again
        if (!same(last.current, now))
            last.current = Array.isArray(now) ? [...now] : now;
        return last.current;
    }, () => undefined);
}
export { PurrError, Session } from "@purrnet/cheetah";
//# sourceMappingURL=index.js.map