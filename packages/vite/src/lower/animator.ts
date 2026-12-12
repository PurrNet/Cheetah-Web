// Lowering for `AnimatorController.define({ ... })` -> `data Animator.Clip`, `data Animator.Controller`,
// and clip-event dispatch (`PurrWeb_SendClipEvents`).

import { dirname, resolve } from "node:path";
import ts from "@typescript/typescript6";
import { loadGlbRig, sampleGlbClip, type GlbBone, type GlbRig } from "./glb_anim.js";
import { problemAt, type Problem, type SimClass } from "./model.js";
import type { Out } from "./out.js";

export interface BakedAnimParam {
    readonly name: string;
    readonly kind: "Float" | "Int" | "Bool" | "Trigger";
    readonly value: number;
    readonly hash: number;
}

export interface BakedAnimClipEvent {
    readonly time: number;
    readonly eventClass: SimClass;
    readonly kindHash: number;
    readonly floatParam: number;
    readonly intParam: number;
    readonly stringParam: string;
}

export interface BakedAnimClip {
    readonly purrName: string;
    readonly name: string;
    readonly length: number;
    readonly loop: boolean;
    readonly rate: number;
    readonly frames: number;
    readonly tracks: number;
    readonly trackOf: readonly number[];
    readonly sampleBytes: Uint8Array;
    readonly events: readonly BakedAnimClipEvent[];
}

export interface BakedAnimCondition {
    readonly mode: "If" | "IfNot" | "Greater" | "Less" | "Equals" | "NotEqual" | "GreaterOrEqual" | "LessOrEqual";
    readonly parameter: number;
    readonly threshold: number;
}

export interface BakedAnimTransition {
    readonly destination: number;
    readonly exit: boolean;
    readonly firstCondition: number;
    readonly conditions: number;
    readonly hasExitTime: boolean;
    readonly exitTime: number;
    readonly fixedDuration: boolean;
    readonly duration: number;
    readonly offset: number;
    readonly canTransitionToSelf: boolean;
    readonly hash: number;
}

export interface BakedAnimState {
    readonly name: string;
    readonly path: string;
    readonly tag: string;
    readonly machine: number;
    readonly motion: number;
    readonly speed: number;
    readonly firstTransition: number;
    readonly transitions: number;
}

export interface BakedAnimLayer {
    readonly name: string;
    readonly weight: number;
    readonly blending: "Override" | "Additive";
    readonly machine: number;
    readonly firstAny: number;
    readonly anys: number;
}

export interface BakedAnimMachine {
    readonly defaultState: number;
}

export interface BakedAnimMotion {
    readonly kind: "Clip" | "Blend1D";
    readonly clipPurrName: string | null;
    readonly parameterX: number;
    readonly firstChild: number;
    readonly children: number;
}

export interface BakedAnimChild {
    readonly motion: number;
    readonly positionX: number;
    readonly timeScale: number;
}

export interface SimAnimatorController {
    readonly name: string;
    readonly purrName: string;
    readonly file: ts.SourceFile;
    readonly node: ts.VariableDeclaration;
    readonly bones: readonly GlbBone[];
    readonly sources: readonly string[];
    readonly parameters: readonly BakedAnimParam[];
    readonly clips: readonly BakedAnimClip[];
    readonly motions: readonly BakedAnimMotion[];
    readonly children: readonly BakedAnimChild[];
    readonly layers: readonly BakedAnimLayer[];
    readonly machines: readonly BakedAnimMachine[];
    readonly states: readonly BakedAnimState[];
    readonly transitions: readonly BakedAnimTransition[];
    readonly conditions: readonly BakedAnimCondition[];
}

export function animatorCrc32(name: string): number {
    const bytes = new TextEncoder().encode(name);
    let crc = 0xFFFFFFFF;
    for (const b of bytes) {
        crc ^= b;
        for (let k = 0; k < 8; k++) {
            crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1;
        }
    }
    return (~crc) | 0;
}

function hashText(h: number): string {
    return h === -2147483648 ? "(-2147483647 - 1)" : String(h);
}

function floatText(v: number): string {
    if (!Number.isFinite(v)) return "0.0";
    const s = String(v);
    return s.includes(".") || s.includes("e") || s.includes("E") ? s : `${s}.0`;
}

function sanitizeIdent(raw: string): string {
    const cleaned = raw.replace(/[^A-Za-z0-9_]/g, "_");
    return /^[0-9]/.test(cleaned) ? `_${cleaned}` : (cleaned || "Item");
}

function unwrap(e: ts.Expression): ts.Expression {
    while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e)) {
        e = e.expression;
    }
    return e;
}

function propKey(name: ts.PropertyName): string | null {
    if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name)) {
        return name.text;
    }
    return null;
}

function readString(e: ts.Expression): string | null {
    const u = unwrap(e);
    if (ts.isStringLiteral(u) || ts.isNoSubstitutionTemplateLiteral(u)) return u.text;
    return null;
}

function readBool(e: ts.Expression): boolean | null {
    const u = unwrap(e);
    if (u.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (u.kind === ts.SyntaxKind.FalseKeyword) return false;
    return null;
}

function readNumber(e: ts.Expression): number | null {
    const u = unwrap(e);
    if (ts.isNumericLiteral(u)) return Number(u.text);
    if (ts.isPrefixUnaryExpression(u) && u.operator === ts.SyntaxKind.MinusToken) {
        const inner = readNumber(u.operand);
        return inner !== null ? -inner : null;
    }
    if (ts.isPrefixUnaryExpression(u) && u.operator === ts.SyntaxKind.PlusToken) {
        return readNumber(u.operand);
    }
    return null;
}

function objProps(obj: ts.ObjectLiteralExpression, problems: Problem[], context: string): Map<string, ts.Expression> {
    const map = new Map<string, ts.Expression>();
    for (const p of obj.properties) {
        if (!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) {
            problems.push(problemAt("PTS0002", p, `${context} needs plain named properties`));
            continue;
        }
        const key = propKey(p.name);
        if (key === null) {
            problems.push(problemAt("PTS0002", p.name, `${context} property name must be an identifier or string literal`));
            continue;
        }
        map.set(key, ts.isPropertyAssignment(p) ? p.initializer : p.name);
    }
    return map;
}

export function parseAnimatorController(
    file: ts.SourceFile,
    decl: ts.VariableDeclaration,
    name: string,
    call: ts.CallExpression,
    resolveEventClass: (expr: ts.Expression) => SimClass | undefined,
    problems: Problem[],
): SimAnimatorController | null {
    if (call.arguments.length !== 1) {
        problems.push(problemAt("PTS0002", call, "AnimatorController.define({ ... }) takes one definition object"));
        return null;
    }
    const defArg = unwrap(call.arguments[0]!);
    if (!ts.isObjectLiteralExpression(defArg)) {
        problems.push(problemAt("PTS0002", defArg, "AnimatorController.define({ ... }) takes a literal object definition"));
        return null;
    }
    const root = objProps(defArg, problems, "AnimatorController.define");

    // 0. Optional GLB/glTF clip source (`clips: "./assets/guard.glb"`)
    let glbRig: GlbRig | null = null;
    const clipsExpr = root.get("clips");
    if (clipsExpr) {
        const clipsPath = readString(clipsExpr);
        if (!clipsPath) {
            problems.push(problemAt("PTS0002", clipsExpr, "AnimatorController `clips` must be a constant string path to a .glb or .gltf file"));
        } else {
            const fullPath = resolve(dirname(file.fileName), clipsPath);
            const loaded = loadGlbRig(fullPath);
            if ("error" in loaded) {
                problems.push(problemAt("PTS0002", clipsExpr, `AnimatorController \`clips\` could not be loaded (${loaded.error})`));
            } else {
                glbRig = loaded;
            }
        }
    }

    // 1. Parameters
    const parameters: BakedAnimParam[] = [];
    const paramIndex = new Map<string, number>();
    const paramsExpr = root.get("params");
    if (paramsExpr) {
        const paramsObj = unwrap(paramsExpr);
        if (!ts.isObjectLiteralExpression(paramsObj)) {
            problems.push(problemAt("PTS0002", paramsObj, "AnimatorController `params` must be an object literal"));
            return null;
        }
        for (const [pname, pexpr] of objProps(paramsObj, problems, "AnimatorController params")) {
            let kindStr: string | null = readString(pexpr);
            let defaultVal = 0;
            if (kindStr === null) {
                const pu = unwrap(pexpr);
                if (!ts.isObjectLiteralExpression(pu)) {
                    problems.push(problemAt("PTS0002", pexpr, `parameter "${pname}" must be "float" | "int" | "bool" | "trigger" or { type, default }`));
                    continue;
                }
                const pmap = objProps(pu, problems, `parameter "${pname}"`);
                const texpr = pmap.get("type");
                kindStr = texpr ? readString(texpr) : null;
                const dexpr = pmap.get("default");
                if (dexpr) {
                    const b = readBool(dexpr);
                    const n = readNumber(dexpr);
                    if (b !== null) defaultVal = b ? 1 : 0;
                    else if (n !== null) defaultVal = n;
                    else problems.push(problemAt("PTS0002", dexpr, `parameter "${pname}" default must be a constant number or boolean`));
                }
            }
            const kindMap: Record<string, BakedAnimParam["kind"]> = {
                float: "Float",
                int: "Int",
                bool: "Bool",
                trigger: "Trigger",
            };
            const kind = kindStr ? kindMap[kindStr] : undefined;
            if (!kind) {
                problems.push(problemAt("PTS0002", pexpr, `parameter "${pname}" has unknown type: use "float", "int", "bool", or "trigger"`));
                continue;
            }
            paramIndex.set(pname, parameters.length);
            parameters.push({ name: pname, kind, value: defaultVal, hash: animatorCrc32(pname) });
        }
    }

    // 2. Layers
    const layersExpr = root.get("layers");
    if (!layersExpr) {
        problems.push(problemAt("PTS0002", defArg, "AnimatorController.define requires a `layers` array with at least one layer"));
        return null;
    }
    const layersArr = unwrap(layersExpr);
    if (!ts.isArrayLiteralExpression(layersArr) || layersArr.elements.length === 0) {
        problems.push(problemAt("PTS0002", layersArr, "AnimatorController `layers` must be a non-empty array literal"));
        return null;
    }

    const ctrlId = sanitizeIdent(name);
    const clips: BakedAnimClip[] = [];
    const motions: BakedAnimMotion[] = [];
    const children: BakedAnimChild[] = [];
    const layers: BakedAnimLayer[] = [];
    const machines: BakedAnimMachine[] = [];
    const states: BakedAnimState[] = [];
    const transitions: BakedAnimTransition[] = [];
    const conditions: BakedAnimCondition[] = [];

    const parseClipEvents = (eventsExpr: ts.Expression | undefined, label: string): BakedAnimClipEvent[] => {
        const clipEvents: BakedAnimClipEvent[] = [];
        if (!eventsExpr) return clipEvents;
        const eu = unwrap(eventsExpr);
        if (!ts.isArrayLiteralExpression(eu)) {
            problems.push(problemAt("PTS0002", eventsExpr, `${label} events must be an array literal`));
            return clipEvents;
        }
        for (const evEl of eu.elements) {
            const evObj = unwrap(evEl);
            if (!ts.isObjectLiteralExpression(evObj)) {
                problems.push(problemAt("PTS0002", evEl, `clip event in ${label} must be an object literal`));
                continue;
            }
            const evMap = objProps(evObj, problems, `clip event in ${label}`);
            const tExpr = evMap.get("time");
            const eExpr = evMap.get("event");
            const tVal = tExpr ? readNumber(tExpr) : null;
            if (tVal === null) {
                problems.push(problemAt("PTS0002", tExpr ?? evObj, `clip event in ${label} needs a constant numeric \`time\``));
                continue;
            }
            const evCls = eExpr ? resolveEventClass(unwrap(eExpr)) : undefined;
            if (!evCls || evCls.kind !== "event") {
                problems.push(problemAt("PTS0002", eExpr ?? evObj, `clip event in ${label} needs \`event\` naming a MatchEvent class`));
                continue;
            }
            const fVal = evMap.has("float") ? (readNumber(evMap.get("float")!) ?? 0) : 0;
            const iVal = evMap.has("int") ? Math.trunc(readNumber(evMap.get("int")!) ?? 0) : 0;
            const sVal = evMap.has("string") ? (readString(evMap.get("string")!) ?? "") : "";
            clipEvents.push({
                time: tVal,
                eventClass: evCls,
                kindHash: animatorCrc32(evCls.name),
                floatParam: fVal,
                intParam: iVal,
                stringParam: sVal,
            });
        }
        clipEvents.sort((a, b) => a.time - b.time);
        return clipEvents;
    };

    const bakeClipMotion = (
        li: number,
        label: string,
        idHint: string,
        props: Map<string, ts.Expression>,
        defaultLoop: boolean,
    ): number => {
        const hasExplicitDuration = props.has("duration");
        let duration = hasExplicitDuration ? (readNumber(props.get("duration")!) ?? 1) : 1;
        const loop = props.has("loop") ? (readBool(props.get("loop")!) ?? defaultLoop) : defaultLoop;
        const clipName = props.has("clip") ? (readString(props.get("clip")!) ?? idHint) : idHint;

        let rate = 60;
        let frames = 0;
        let tracks = 0;
        let trackOf: readonly number[] = [];
        let sampleBytes: Uint8Array = new Uint8Array(0);
        if (glbRig) {
            const sampled = sampleGlbClip(glbRig, clipName, 60);
            if (sampled) {
                if (!hasExplicitDuration) duration = sampled.length;
                rate = sampled.rate;
                frames = sampled.frames;
                tracks = sampled.tracks;
                trackOf = sampled.trackOf;
                sampleBytes = sampled.bytes;
            } else if (props.has("clip")) {
                problems.push(problemAt("PTS0002", props.get("clip")!, `clip "${clipName}" was not found in the controller's GLB/glTF animations`));
            }
        }

        const clipEvents = parseClipEvents(props.get("events"), label);
        const clipIdx = clips.length;
        const clipPurrName = `C_${ctrlId}_${li}_${sanitizeIdent(idHint)}_${clipIdx}`;
        clips.push({
            purrName: clipPurrName,
            name: clipName,
            length: duration > 0 ? duration : 0.001,
            loop,
            rate,
            frames,
            tracks,
            trackOf,
            sampleBytes,
            events: clipEvents,
        });
        const motionIdx = motions.length;
        motions.push({
            kind: "Clip",
            clipPurrName,
            parameterX: -1,
            firstChild: 0,
            children: 0,
        });
        return motionIdx;
    };

    for (let li = 0; li < layersArr.elements.length; li++) {
        const layerEl = unwrap(layersArr.elements[li]!);
        if (!ts.isObjectLiteralExpression(layerEl)) {
            problems.push(problemAt("PTS0002", layerEl, "each AnimatorController layer must be an object literal"));
            continue;
        }
        const lmap = objProps(layerEl, problems, `layer ${li}`);
        const layerName = lmap.has("name") ? (readString(lmap.get("name")!) ?? (li === 0 ? "Base" : `Layer${li}`)) : (li === 0 ? "Base" : `Layer${li}`);
        const weight = lmap.has("weight") ? (readNumber(lmap.get("weight")!) ?? 1) : 1;
        let blending: "Override" | "Additive" = "Override";
        if (lmap.has("blending")) {
            const bstr = readString(lmap.get("blending")!);
            if (bstr === "additive") blending = "Additive";
            else if (bstr !== "override") {
                problems.push(problemAt("PTS0002", lmap.get("blending")!, `layer "${layerName}" blending must be "override" or "additive"`));
            }
        }

        const statesExpr = lmap.get("states");
        if (!statesExpr || !ts.isObjectLiteralExpression(unwrap(statesExpr))) {
            problems.push(problemAt("PTS0002", layerEl, `layer "${layerName}" requires a \`states\` object literal`));
            continue;
        }
        const smap = objProps(unwrap(statesExpr) as ts.ObjectLiteralExpression, problems, `layer "${layerName}" states`);
        if (smap.size === 0) {
            problems.push(problemAt("PTS0002", statesExpr, `layer "${layerName}" must declare at least one state`));
            continue;
        }

        const machineIdx = machines.length;
        const layerStateIndices = new Map<string, number>();
        const layerStateNames: string[] = [];
        const pendingStates: {
            stateIdx: number;
            name: string;
            path: string;
            tag: string;
            motion: number;
            speed: number;
        }[] = [];

        for (const [sname, sexpr] of smap) {
            const su = unwrap(sexpr);
            if (!ts.isObjectLiteralExpression(su)) {
                problems.push(problemAt("PTS0002", sexpr, `state "${sname}" must be an object literal`));
                continue;
            }
            const props = objProps(su, problems, `state "${sname}"`);
            const speed = props.has("speed") ? (readNumber(props.get("speed")!) ?? 1) : 1;
            const tag = props.has("tag") ? (readString(props.get("tag")!) ?? "") : "";

            let stateMotionIdx: number;
            const blend1DExpr = props.get("blend1D");
            if (blend1DExpr) {
                if (props.has("clip")) {
                    problems.push(problemAt("PTS0002", props.get("clip")!, `state "${sname}" cannot set both \`clip\` and \`blend1D\``));
                }
                const bu = unwrap(blend1DExpr);
                if (!ts.isObjectLiteralExpression(bu)) {
                    problems.push(problemAt("PTS0002", blend1DExpr, `state "${sname}" \`blend1D\` must be an object literal { parameter, children }`));
                    continue;
                }
                const bmap = objProps(bu, problems, `state "${sname}" blend1D`);
                const pExpr = bmap.get("parameter");
                const pName = pExpr ? readString(pExpr) : null;
                const pidx = pName !== null ? paramIndex.get(pName) : undefined;
                if (pidx === undefined) {
                    problems.push(problemAt("PTS0002", pExpr ?? bu, `state "${sname}" blend1D names unknown parameter "${pName ?? ""}"`));
                    continue;
                }
                if (parameters[pidx]!.kind !== "Float") {
                    problems.push(problemAt("PTS0002", pExpr ?? bu, `state "${sname}" blend1D parameter "${pName}" must be a "float" parameter`));
                    continue;
                }
                const chExpr = bmap.get("children");
                const chu = chExpr ? unwrap(chExpr) : null;
                if (!chu || !ts.isArrayLiteralExpression(chu) || chu.elements.length === 0) {
                    problems.push(problemAt("PTS0002", chExpr ?? bu, `state "${sname}" blend1D requires a non-empty \`children\` array`));
                    continue;
                }
                const parsedChildren: { threshold: number; motion: number; timeScale: number }[] = [];
                for (let ci = 0; ci < chu.elements.length; ci++) {
                    const cel = unwrap(chu.elements[ci]!);
                    if (!ts.isObjectLiteralExpression(cel)) {
                        problems.push(problemAt("PTS0002", cel, `blend1D child ${ci} in state "${sname}" must be an object literal`));
                        continue;
                    }
                    const cmap = objProps(cel, problems, `blend1D child ${ci} in "${sname}"`);
                    const thrExpr = cmap.get("threshold");
                    const thr = thrExpr ? readNumber(thrExpr) : null;
                    if (thr === null) {
                        problems.push(problemAt("PTS0002", thrExpr ?? cel, `blend1D child ${ci} in state "${sname}" requires a constant numeric \`threshold\``));
                        continue;
                    }
                    const childSpeed = cmap.has("speed") ? (readNumber(cmap.get("speed")!) ?? 1) : 1;
                    const childMotionIdx = bakeClipMotion(li, `blend1D child ${ci} of "${sname}"`, `${sname}_${ci}`, cmap, true);
                    parsedChildren.push({ threshold: thr, motion: childMotionIdx, timeScale: childSpeed });
                }
                if (parsedChildren.length === 0) continue;
                parsedChildren.sort((a, b) => a.threshold - b.threshold);
                const firstChild = children.length;
                for (const ch of parsedChildren) {
                    children.push({ motion: ch.motion, positionX: ch.threshold, timeScale: ch.timeScale });
                }
                stateMotionIdx = motions.length;
                motions.push({
                    kind: "Blend1D",
                    clipPurrName: null,
                    parameterX: pidx,
                    firstChild,
                    children: parsedChildren.length,
                });
            } else {
                stateMotionIdx = bakeClipMotion(li, `state "${sname}"`, sname, props, false);
            }

            const stateIdx = states.length + pendingStates.length;
            layerStateIndices.set(sname, stateIdx);
            layerStateNames.push(sname);
            pendingStates.push({
                stateIdx,
                name: sname,
                path: `${layerName}.${sname}`,
                tag,
                motion: stateMotionIdx,
                speed,
            });
        }

        if (pendingStates.length === 0) continue;

        let defaultState = pendingStates[0]!.stateIdx;
        if (lmap.has("initial")) {
            const initExpr = lmap.get("initial")!;
            const initName = readString(initExpr);
            if (!initName || !layerStateIndices.has(initName)) {
                problems.push(problemAt("PTS0002", initExpr, `layer "${layerName}" initial state "${initName ?? ""}" is not in \`states\``));
            } else {
                defaultState = layerStateIndices.get(initName)!;
            }
        }
        machines.push({ defaultState });

        // Collect transitions grouped by source state (and Any State `"*"`)
        const byFrom = new Map<number, BakedAnimTransition[]>();
        const anyTransitions: BakedAnimTransition[] = [];

        const trExpr = lmap.get("transitions");
        if (trExpr) {
            const trArr = unwrap(trExpr);
            if (!ts.isArrayLiteralExpression(trArr)) {
                problems.push(problemAt("PTS0002", trExpr, `layer "${layerName}" transitions must be an array literal`));
            } else {
                for (const trEl of trArr.elements) {
                    const trObj = unwrap(trEl);
                    if (!ts.isObjectLiteralExpression(trObj)) {
                        problems.push(problemAt("PTS0002", trEl, "each transition must be an object literal"));
                        continue;
                    }
                    const tmap = objProps(trObj, problems, `transition in layer "${layerName}"`);
                    const fromExpr = tmap.get("from");
                    const toExpr = tmap.get("to");
                    const fromName = fromExpr ? readString(fromExpr) : null;
                    const toName = toExpr ? readString(toExpr) : null;
                    if (!fromName) {
                        problems.push(problemAt("PTS0002", fromExpr ?? trObj, "transition requires a string `from` state name or \"*\""));
                        continue;
                    }
                    if (!toName) {
                        problems.push(problemAt("PTS0002", toExpr ?? trObj, "transition requires a string `to` state name or \"Exit\""));
                        continue;
                    }
                    const isAny = fromName === "*";
                    const fromIdx = isAny ? -1 : layerStateIndices.get(fromName);
                    if (!isAny && fromIdx === undefined) {
                        problems.push(problemAt("PTS0002", fromExpr!, `transition \`from\` state "${fromName}" does not exist in layer "${layerName}"`));
                        continue;
                    }
                    let destIdx = layerStateIndices.get(toName) ?? -1;
                    let isExit = false;
                    if (destIdx < 0) {
                        if (toName === "Exit") isExit = true;
                        else {
                            problems.push(problemAt("PTS0002", toExpr!, `transition \`to\` state "${toName}" does not exist in layer "${layerName}"`));
                            continue;
                        }
                    }

                    const firstCond = conditions.length;
                    const whenExpr = tmap.get("when");
                    if (whenExpr) {
                        const wu = unwrap(whenExpr);
                        if (!ts.isArrayLiteralExpression(wu)) {
                            problems.push(problemAt("PTS0002", whenExpr, "transition `when` must be an array of conditions"));
                        } else {
                            for (const cEl of wu.elements) {
                                const cu = unwrap(cEl);
                                const strCond = readString(cu);
                                if (strCond !== null) {
                                    const neg = strCond.startsWith("!");
                                    const pname = neg ? strCond.slice(1).trim() : strCond.trim();
                                    const pidx = paramIndex.get(pname);
                                    if (pidx === undefined) {
                                        problems.push(problemAt("PTS0002", cEl, `transition condition names unknown parameter "${pname}"`));
                                        continue;
                                    }
                                    conditions.push({ mode: neg ? "IfNot" : "If", parameter: pidx, threshold: 0 });
                                } else if (ts.isArrayLiteralExpression(cu) && cu.elements.length === 3) {
                                    const pname = readString(cu.elements[0]!);
                                    const op = readString(cu.elements[1]!);
                                    const bVal = readBool(cu.elements[2]!);
                                    const nVal = readNumber(cu.elements[2]!);
                                    const pidx = pname !== null ? paramIndex.get(pname) : undefined;
                                    if (pidx === undefined) {
                                        problems.push(problemAt("PTS0002", cu.elements[0]!, `transition condition names unknown parameter "${pname ?? ""}"`));
                                        continue;
                                    }
                                    if (bVal !== null && (op === "==" || op === "!=")) {
                                        const truthy = op === "==" ? bVal : !bVal;
                                        conditions.push({ mode: truthy ? "If" : "IfNot", parameter: pidx, threshold: 0 });
                                        continue;
                                    }
                                    const thr = bVal !== null ? (bVal ? 1 : 0) : nVal;
                                    if (thr === null) {
                                        problems.push(problemAt("PTS0002", cu.elements[2]!, "transition condition threshold must be a constant number or boolean"));
                                        continue;
                                    }
                                    const opMap: Record<string, BakedAnimCondition["mode"]> = {
                                        ">": "Greater",
                                        ">=": "GreaterOrEqual",
                                        "<": "Less",
                                        "<=": "LessOrEqual",
                                        "==": "Equals",
                                        "!=": "NotEqual",
                                    };
                                    const mode = op ? opMap[op] : undefined;
                                    if (!mode) {
                                        problems.push(problemAt("PTS0002", cu.elements[1]!, `unknown condition operator "${op ?? ""}": use >, >=, <, <=, ==, or !=`));
                                        continue;
                                    }
                                    conditions.push({ mode, parameter: pidx, threshold: thr });
                                } else {
                                    problems.push(problemAt("PTS0002", cEl, `transition condition must be "param", "!param", or ["param", op, value]`));
                                }
                            }
                        }
                    }

                    const hasExitTime = tmap.has("exitTime");
                    const exitTime = hasExitTime ? (readNumber(tmap.get("exitTime")!) ?? 1) : 0;
                    const duration = tmap.has("duration") ? (readNumber(tmap.get("duration")!) ?? 0) : 0;
                    const fixedDuration = tmap.has("fixedDuration") ? (readBool(tmap.get("fixedDuration")!) ?? true) : true;
                    const offset = tmap.has("offset") ? (readNumber(tmap.get("offset")!) ?? 0) : 0;
                    const canToSelf = tmap.has("canTransitionToSelf")
                        ? (readBool(tmap.get("canTransitionToSelf")!) ?? !isAny)
                        : !isAny;
                    const trName = tmap.has("name") ? (readString(tmap.get("name")!) ?? "") : "";

                    const tr: BakedAnimTransition = {
                        destination: destIdx,
                        exit: isExit,
                        firstCondition: firstCond,
                        conditions: conditions.length - firstCond,
                        hasExitTime,
                        exitTime,
                        fixedDuration,
                        duration,
                        offset,
                        canTransitionToSelf: canToSelf,
                        hash: trName ? animatorCrc32(trName) : 0,
                    };
                    if (isAny) anyTransitions.push(tr);
                    else {
                        const list = byFrom.get(fromIdx!) ?? [];
                        list.push(tr);
                        byFrom.set(fromIdx!, list);
                    }
                }
            }
        }

        // Emit state transitions contiguously per state, then Any State transitions contiguously for the layer
        for (const ps of pendingStates) {
            const list = byFrom.get(ps.stateIdx) ?? [];
            const firstTr = transitions.length;
            transitions.push(...list);
            states.push({
                name: ps.name,
                path: ps.path,
                tag: ps.tag,
                machine: machineIdx,
                motion: ps.motion,
                speed: ps.speed,
                firstTransition: firstTr,
                transitions: list.length,
            });
        }

        const firstAny = transitions.length;
        transitions.push(...anyTransitions);
        layers.push({
            name: layerName,
            weight,
            blending,
            machine: machineIdx,
            firstAny,
            anys: anyTransitions.length,
        });
    }

    if (layers.length === 0) return null;

    return {
        name,
        purrName: `K_${ctrlId}`,
        file,
        node: decl,
        bones: glbRig ? glbRig.bones : [],
        sources: glbRig?.sources ?? [],
        parameters,
        clips,
        motions,
        children,
        layers,
        machines,
        states,
        transitions,
        conditions,
    };
}

export function collectAnimatorAssets(controllers: readonly SimAnimatorController[]): Map<string, Uint8Array> {
    const assets = new Map<string, Uint8Array>();
    for (const ctrl of controllers) {
        for (const clip of ctrl.clips) {
            if (clip.sampleBytes.byteLength > 0) {
                assets.set(`clips/${clip.purrName}.clip`, clip.sampleBytes);
            }
        }
    }
    return assets;
}

export function emitAnimatorControllers(out: Out, controllers: readonly SimAnimatorController[]): void {
    if (controllers.length === 0) return;
    const dispatched = new Map<number, { cls: SimClass; origin: ts.Node }>();

    for (const ctrl of controllers) {
        for (const clip of ctrl.clips) {
            for (const ev of clip.events) {
                if (!dispatched.has(ev.kindHash)) dispatched.set(ev.kindHash, { cls: ev.eventClass, origin: ctrl.node });
            }
            const evItems = clip.events.map(ev =>
                `Animator.ClipEvent { time = ${floatText(ev.time)}, kind = ${hashText(ev.kindHash)}, floatParameter = ${floatText(ev.floatParam)}, intParameter = ${ev.intParam} }`);
            const fnItems = clip.events.map(ev => JSON.stringify(ev.eventClass.name));
            const strItems = clip.events.map(ev => JSON.stringify(ev.stringParam));
            const hasSamples = clip.sampleBytes.byteLength > 0;
            const sampleExpr = hasSamples ? `S_${clip.purrName}` : "[]";
            out.blank();
            if (hasSamples) {
                out.line(0, `asset List<byte> S_${clip.purrName} = "clips/${clip.purrName}.clip";`, ctrl.node);
            }
            out.line(0, `data Animator.Clip ${clip.purrName}`, ctrl.node);
            out.line(0, "{", ctrl.node);
            out.line(1, `length = ${floatText(clip.length)}, loop = ${clip.loop}, rate = ${floatText(clip.rate)}, frames = ${clip.frames}, tracks = ${clip.tracks},`, ctrl.node);
            out.line(1, `trackOf = [${clip.trackOf.join(", ")}], samples = ${sampleExpr}, rooted = false,`, ctrl.node);
            out.line(1, `events = [${evItems.join(", ")}],`, ctrl.node);
            out.line(1, `eventFunctions = [${fnItems.join(", ")}],`, ctrl.node);
            out.line(1, `eventStrings = [${strItems.join(", ")}],`, ctrl.node);
            out.line(1, `hash = ${hashText(animatorCrc32(clip.name))}`, ctrl.node);
            out.line(0, "}", ctrl.node);
        }

        const paramItems = ctrl.parameters.map(p =>
            `Animator.Parameter { kind = Animator.ParameterKind.${p.kind}, value = ${floatText(p.value)}, hash = ${hashText(p.hash)} }`);
        const paramNames = ctrl.parameters.map(p => JSON.stringify(p.name));
        const layerItems = ctrl.layers.map(l =>
            `Animator.Layer { weight = ${floatText(l.weight)}, blending = Animator.LayerBlending.${l.blending}, machine = ${l.machine}, firstAny = ${l.firstAny}, anys = ${l.anys}, firstMask = -1, synced = -1, syncedTiming = false, firstSyncedMotion = 0, hash = ${hashText(animatorCrc32(l.name))} }`);
        const layerNames = ctrl.layers.map(l => JSON.stringify(l.name));
        const machineItems = ctrl.machines.map(m =>
            `Animator.Machine { parent = -1, defaultState = ${m.defaultState}, firstEntry = 0, entries = 0, firstOut = 0, outs = 0 }`);
        const stateItems = ctrl.states.map(s =>
            `Animator.State { machine = ${s.machine}, motion = ${s.motion}, speed = ${floatText(s.speed)}, speedParameter = -1, cycleOffset = 0.0, cycleOffsetParameter = -1, mirror = false, mirrorParameter = -1, timeParameter = -1, firstTransition = ${s.firstTransition}, transitions = ${s.transitions}, hash = ${hashText(animatorCrc32(s.name))}, pathHash = ${hashText(animatorCrc32(s.path))}, tagHash = ${s.tag ? hashText(animatorCrc32(s.tag)) : "0"} }`);
        const stateNames = ctrl.states.map(s => JSON.stringify(s.name));
        const statePaths = ctrl.states.map(s => JSON.stringify(s.path));
        const stateTags = ctrl.states.map(s => JSON.stringify(s.tag));
        const trItems = ctrl.transitions.map(t =>
            `Animator.Transition { destination = ${t.destination}, destinationMachine = -1, exit = ${t.exit}, firstCondition = ${t.firstCondition}, conditions = ${t.conditions}, hasExitTime = ${t.hasExitTime}, exitTime = ${floatText(t.exitTime)}, fixedDuration = ${t.fixedDuration}, duration = ${floatText(t.duration)}, offset = ${floatText(t.offset)}, interruption = Animator.Interruption.None, orderedInterruption = true, canTransitionToSelf = ${t.canTransitionToSelf}, hash = ${hashText(t.hash)} }`);
        const condItems = ctrl.conditions.map(c =>
            `Animator.Condition { mode = Animator.ConditionMode.${c.mode}, parameter = ${c.parameter}, threshold = ${floatText(c.threshold)} }`);
        const motionItems = ctrl.motions.map(m =>
            m.kind === "Blend1D"
                ? `Animator.MotionNode { kind = Animator.MotionKind.Blend1D, clip = default, parameterX = ${m.parameterX}, parameterY = -1, firstChild = ${m.firstChild}, children = ${m.children}, normalized = false }`
                : `Animator.MotionNode { kind = Animator.MotionKind.Clip, clip = Animator.Clip.${m.clipPurrName!}, parameterX = -1, parameterY = -1, firstChild = 0, children = 0, normalized = false }`);
        const childItems = ctrl.children.map(ch =>
            `Animator.Child { motion = ${ch.motion}, position = float2(${floatText(ch.positionX)}, 0.0), timeScale = ${floatText(ch.timeScale)}, cycleOffset = 0.0, directParameter = -1, mirror = false }`);

        const boneItems = ctrl.bones.map(b =>
            `Animator.Bone { parent = ${b.parent}, position = float3(${floatText(b.pos[0])}, ${floatText(b.pos[1])}, ${floatText(b.pos[2])}), rotation = quaternion(${floatText(b.rot[0])}, ${floatText(b.rot[1])}, ${floatText(b.rot[2])}, ${floatText(b.rot[3])}), scale = float3(${floatText(b.scale[0])}, ${floatText(b.scale[1])}, ${floatText(b.scale[2])}), mirror = -1, mirrorFix = quaternion.identity }`);
        const boneNames = ctrl.bones.map(b => JSON.stringify(b.name));

        out.blank();
        out.line(0, `data Animator.Controller ${ctrl.purrName}`, ctrl.node);
        out.line(0, "{", ctrl.node);
        out.line(1, `parameters = [${paramItems.join(", ")}],`, ctrl.node);
        out.line(1, `parameterNames = [${paramNames.join(", ")}],`, ctrl.node);
        out.line(1, `layers = [${layerItems.join(", ")}],`, ctrl.node);
        out.line(1, `layerNames = [${layerNames.join(", ")}],`, ctrl.node);
        out.line(1, `machines = [${machineItems.join(", ")}],`, ctrl.node);
        out.line(1, `states = [${stateItems.join(", ")}],`, ctrl.node);
        out.line(1, `stateNames = [${stateNames.join(", ")}],`, ctrl.node);
        out.line(1, `statePaths = [${statePaths.join(", ")}],`, ctrl.node);
        out.line(1, `stateTags = [${stateTags.join(", ")}],`, ctrl.node);
        out.line(1, `transitions = [${trItems.join(", ")}],`, ctrl.node);
        out.line(1, `conditions = [${condItems.join(", ")}],`, ctrl.node);
        out.line(1, `motions = [${motionItems.join(", ")}],`, ctrl.node);
        out.line(1, `children = [${childItems.join(", ")}], syncedMotions = [],`, ctrl.node);
        out.line(1, `bones = [${boneItems.join(", ")}],`, ctrl.node);
        out.line(1, `boneNames = [${boneNames.join(", ")}],`, ctrl.node);
        out.line(1, `masks = [], human = []`, ctrl.node);
        out.line(0, "}", ctrl.node);
    }

    if (dispatched.size > 0) {
        const firstOrigin = controllers[0]!.node;
        out.blank();
        out.line(0, "[After(Animator.AnimatorStages.Step)]", firstOrigin);
        out.line(0, "system PurrWeb_SendClipEvents(Animator.Animated a)", firstOrigin);
        out.line(0, "{", firstOrigin);
        out.line(1, "foreach (var e in a.fired)", firstOrigin);
        out.line(1, "{", firstOrigin);
        out.line(2, "switch (e.kind)", firstOrigin);
        out.line(2, "{", firstOrigin);
        for (const [hash, entry] of dispatched) {
            const evCls = entry.cls;
            const inits: string[] = [];
            for (const f of evCls.fields) {
                if (f.type.k === "float") inits.push(`${f.name} = e.floatParameter`);
                else if (f.type.k === "int") inits.push(`${f.name} = e.intParameter`);
                else if (f.type.k === "text") inits.push(`${f.name} = e.clip.eventStrings[e.index]`);
            }
            const ctor = inits.length ? `${evCls.name} { ${inits.join(", ")} }` : `${evCls.name} { }`;
            out.line(3, `case ${hashText(hash)}: this.Send(${ctor}); break;`, entry.origin);
        }
        out.line(2, "}", firstOrigin);
        out.line(1, "}", firstOrigin);
        out.line(0, "}", firstOrigin);
    }
}
