import { PurrError } from "./errors.js";
import { nativeProgram } from "./simulation.js";
function idOf(name) {
    let h = 2166136261;
    for (const byte of new TextEncoder().encode(name))
        h = Math.imul(h ^ byte, 16777619);
    return h;
}
function shape(type) {
    return type === "bool" ? 1 : type === "int" || type === "List<int>" ? 3 : 5;
}
/** Installed once per class before any page code calls it. See purr/native.h for the shared layout. */
export async function bindNative(target, game, entries) {
    const wasm = await nativeProgram(game);
    const call = wasm?.purr_native_call, buffer = wasm?.purr_page_buffer, memory = wasm?.memory;
    if (typeof call !== "function" || typeof buffer !== "function" || !(memory instanceof WebAssembly.Memory))
        throw new PurrError("PWB0020", "Missing @native exports. Rebuild the game with the matching Cheetah compiler.");
    for (const { method, name, args, result } of entries) {
        const id = idOf(name);
        const types = [result, ...args];
        const slots = types.length * 24;
        const fail = () => new PurrError("PWB0020", `@native ${name} is missing or has different arguments. Check the call and rebuild the game.`);
        Object.defineProperty(target, method, { configurable: true, writable: true, value(...values) {
                if (values.length !== args.length)
                    throw fail();
                // The page and the program have separate memories. Coalesce overlapping subarrays so
                // writes through one argument are immediately visible through the others.
                const spans = [];
                for (let i = 0; i < args.length; i++) {
                    const v = values[i], type = args[i];
                    if (type === "List<float>" ? !(v instanceof Float32Array) :
                        type === "List<int>" ? !(v instanceof Int32Array) :
                            type === "bool" ? typeof v !== "boolean" : typeof v !== "number" ||
                                type === "int" && (v | 0) !== v)
                        throw fail();
                    if (typeof v !== "object" || !v.length)
                        continue;
                    let lo = v.byteOffset, hi = lo + v.byteLength;
                    for (let j = spans.length - 1; j >= 0; j--) {
                        const s = spans[j];
                        if (s.data !== v.buffer || lo >= s.hi || hi <= s.lo)
                            continue;
                        lo = Math.min(lo, s.lo);
                        hi = Math.max(hi, s.hi);
                        spans.splice(j, 1);
                    }
                    spans.push({ data: v.buffer, lo, hi, at: 0 });
                }
                let size = slots + types.length * 4;
                for (const span of spans) {
                    span.at = size;
                    size += span.hi - span.lo;
                }
                const base = size <= 64 * 1024 * 1024 ? buffer(size) >>> 0 : 0;
                if (!base)
                    throw new PurrError("PWB0020", `@native ${name} needs ${size} bytes. Pass smaller buffers (64 MiB total limit).`);
                const bytes = new Uint8Array(memory.buffer, base, size);
                const view = new DataView(bytes.buffer, base, size);
                bytes.fill(0, 0, slots);
                for (const s of spans)
                    bytes.set(new Uint8Array(s.data, s.lo, s.hi - s.lo), s.at);
                for (let i = 0; i < types.length; i++) {
                    const t = types[i], v = values[i - 1], slot = i * 24;
                    if (t === "void")
                        continue;
                    let addr = slots + i * 4, count = -1;
                    if (typeof v === "object") {
                        count = v.length;
                        if (count) {
                            const s = spans.find(s => s.data === v.buffer && v.byteOffset >= s.lo && v.byteOffset < s.hi);
                            addr = s.at + v.byteOffset - s.lo;
                        }
                    }
                    else if (i) {
                        if (t === "float")
                            view.setFloat32(addr, Number(v), true);
                        else
                            view.setInt32(addr, Number(v), true);
                    }
                    view.setUint32(slot, base + addr, true);
                    view.setInt32(slot + 8, count, true);
                    view.setUint32(slot + 12, t === "bool" ? 1 : 4, true);
                    view.setUint32(slot + 16, shape(t), true);
                }
                if (call(id, base, types.length) !== 1)
                    throw fail();
                for (const s of spans)
                    new Uint8Array(s.data, s.lo, s.hi - s.lo).set(bytes.subarray(s.at, s.at + s.hi - s.lo));
                if (result === "bool")
                    return !!view.getUint8(slots);
                if (result === "int")
                    return view.getInt32(slots, true);
                if (result === "float")
                    return view.getFloat32(slots, true);
            } });
    }
}
//# sourceMappingURL=native.js.map