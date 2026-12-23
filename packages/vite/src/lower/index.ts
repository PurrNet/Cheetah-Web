// The TypeScript front end (notes/three/typescript.md): a project's simulated classes, read through TypeScript's own
// checker, lowered to one Purr file that purr builds. Each Purr line knows the TypeScript it came from, and what the
// lowering refuses is said at its TypeScript place. Also what the page's bundle keeps of each class (Binding).

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import ts from "@typescript/typescript6";
import { collectAnimatorAssets, emitAnimatorControllers } from "./animator.js";
import { Shared, editorShared } from "../shared.js";
import { Classes, holdsSimulated, ownName } from "./classes.js";
import {
    anyNeeds, Code, componentName, componentsOf, floatText, intText, mergeNeeds, Needs, purrText, sortedStatics, SUPPORT, textOf, zeroOf,
    type Compile, type Context,
} from "./code.js";
import {
    problemAt, purrLocal, purrType, purrWord, sameType, spoken, viewCallEvent, viewCallRoot,
    type Problem, type PType, type Shown, type SimClass, type SimEntity, type SimField, type SimMethod, type SimParam,
} from "./model.js";
import { loadsOf, opensRooms, type Load } from "./loads.js";
import { Out, type Origin } from "./out.js";
import { Tree, type Dispatch, type Region, type Variant } from "./tree.js";
import { unmarkedMethods } from "./unmarked.js";
import { isWheel, WHEEL_CHANGES, WHEEL_COMPONENT } from "./wheels.js";

// These Match getters throw as soon as the page reads them, even without a call.
const MATCH_CLOCKS = new Set(["tick", "time", "deltaTime", "fixedTime", "fixedDeltaTime",
    "unscaledTime", "unscaledDeltaTime", "timeScale", "dt", "t"]);

/**
 * The camera the page draws with, on this machine: the page writes it every frame (`@purrnet/cheetah`'s
 * Simulation.frame, its type found by this name) and an input's Sample that reads `devices.camera` or
 * `devices.screen` takes it. Local: never sent, rolled back or hashed; what Sample works out with it is the input.
 */
const PAGE_CAMERA = [
    "/// The camera the page draws with: clip space to the world by columns, where it is, the way it looks, the screen's size",
    "local singleton PurrPageCamera",
    "{",
    "    float4 toWorld0;",
    "    float4 toWorld1;",
    "    float4 toWorld2;",
    "    float4 toWorld3;",
    "    float3 position;",
    "    float3 forward;",
    "    float2 screen;",
    "}",
];

export type { Origin } from "./out.js";
export type { Problem } from "./model.js";
export { holdsSimulated, SIMULATED_TEXT } from "./classes.js";

/** The game's settings (Purr's `settings`): the title always, the rest where the project says them. */
export interface Settings {
    readonly title: string;
    /** Ticks a second (60 when left out). */
    readonly tickRate?: number;
    /** Players a match takes (16 when left out). */
    readonly maxPlayers?: number;
    /** Lag-compensation collider history window in seconds (`0` disables history). */
    readonly maxRewind?: number;
    /** Hand the match over to another peer when the host leaves. */
    readonly hostMigration?: boolean;
}

/** A component a method of the page's asks for: its name, or for a collider that is a part of the entity the one that keeps it too. */
export type Asked = string | { readonly part: string; readonly of: string };

/** What the page's bundle keeps of a simulated class or defined entity, and what it's bound to in the game's module. */
export interface Binding {
    readonly name: string;
    readonly kind: "simulated" | "input" | "event" | "entity" | "console";
    readonly locals?: { start: number; end: number; body: number; name: string; isStatic: boolean;
        args: { name: string; type: string; values?: Record<string, number | string> }[] }[];
    /** Where the class or entity declaration ends in its file: the binding's call goes after the file. */
    readonly end: number;
    /** The parts of the file the bundle leaves out (the match's fields, simulated methods, the marks), as spaces. */
    readonly blank: readonly { readonly start: number; readonly end: number }[];
    /** Each field of the match's, TypeScript's name to Purr's (a Purr keyword gets a _), and so on below. */
    readonly fields: Readonly<Record<string, string>>;
    readonly staticFields: Readonly<Record<string, string>>;
    readonly commands: readonly { readonly dev?: boolean; readonly name: string; readonly purr: string; readonly values: Readonly<Record<string, string>> }[];
    readonly views: readonly string[];
    /** `waits`: an `async` one, not called again for an entity while its last call there waits. */
    readonly staticViews: readonly { readonly method: string; readonly components: readonly Asked[]; readonly waits?: true }[];
    /** Its own `@view async` methods: each isn't called again for an object while its last call there waits. */
    readonly waits: readonly string[];
    /** Synchronous entry points. A plain class keeps all of its other members on the page. */
    readonly natives?: readonly { method: string; name: string; args: string[]; result: string }[];
    readonly nativeOnly?: boolean;
    /**
     * Its `@worker`s: the static method, the worker's name in the game, its values, TypeScript's name to Purr's, in
     * order, and the priority `@worker({ priority })` gives its calls where that isn't normal.
     */
    readonly workers: readonly { readonly method: string; readonly worker: string; readonly values: Readonly<Record<string, string>>;
                                 readonly priority?: "urgent" | "background" }[];
    /** Its `@on(...) @local` / `@onChanged(...) @local` methods: the event's name in Purr, the method's, whether it's static, and @verified. */
    readonly heard: readonly { readonly event: string; readonly method: string; readonly isStatic: boolean;
                               readonly components?: readonly Asked[]; readonly eventParam?: boolean; readonly verified: boolean; readonly changedParams?: 0 | 1 | 2 }[];
    /** Its `View(() => ...)`s: each the simulated method it's written in, its lambda, and what the lambda reads. */
    readonly shown: readonly {
        readonly event: string;
        readonly method: string;
        readonly isStatic: boolean;
        readonly verified: boolean;
        /** The simulated method's place, and the lambda's in it. */
        readonly in: { readonly start: number; readonly end: number };
        readonly arrow: { readonly start: number; readonly end: number };
        readonly reads: readonly { readonly start: number; readonly end: number; readonly text: string }[];
    }[];
    /** Its `@viewCall` methods: each one's event, its name, and how many values a call hands it. */
    readonly called: readonly { readonly event: string; readonly method: string; readonly isStatic: boolean;
                                readonly verified: boolean; readonly args: number }[];
    /** For `kind === "entity"` (`defineEntity`): its named slots and component views. */
    readonly slots?: readonly {
        readonly key: string;
        readonly kind: "simulated" | "component";
        readonly simulated?: string;
        readonly componentName?: string;
        /** For a collider that is an entity of its own (a wheel, a second one of a kind): the component that keeps it, null where none does. */
        readonly part?: string | null;
    }[];
    readonly entityViews?: readonly { readonly simulated: string; readonly names: readonly string[] }[];
}

export interface Lowered {
    /** The game, as Purr. */
    readonly purr: string;
    /** Binary asset files to write beside `game.purr` (e.g. `clips/*.clip` sampled from GLB/glTF). */
    readonly assets: ReadonlyMap<string, Uint8Array>;
    readonly assetSources: readonly string[];
    /** Built-in Purr packages needed by this game (e.g. `["box3d"]` or `["box2d"]`). */
    readonly packages: readonly string[];
    /** Where each of its lines came from: `origins[line - 1]`. */
    readonly origins: readonly (Origin | null)[];
    readonly problems: readonly Problem[];
    /** What builds and is likely a mistake. */
    readonly warnings: readonly Problem[];
    /** Each file's simulated classes and defined entities, by the file's path as TypeScript has it. */
    readonly files: ReadonlyMap<string, readonly Binding[]>;
    /** The text of each file of `files`, as it was lowered: positions in `files` are of it. */
    readonly texts: ReadonlyMap<string, string>;
    /** The program had no simulated class or defined entity. */
    readonly empty: boolean;
    /** The page's `Simulation.load` calls. */
    readonly loads: readonly Load[];
    /** The page's code opens or joins rooms. */
    readonly opensRooms: boolean;
}

/** A file as TypeScript parsed it, and how it was on disk then. */
interface Parsed {
    readonly file: ts.SourceFile;
    readonly time: number;
    readonly size: number;
    /** It wasn't being written as it was read: another write would have given it another time. */
    readonly settled: boolean;
}

/** Lowers a project's simulated TypeScript, again and again as it changes: TypeScript keeps what didn't change. */
export class Frontend {
    private program: ts.Program | undefined;
    private readonly root: string;
    /** The files of the last program as TypeScript parsed them, with `parsedAs`, the compiler options it did it by. */
    private parsed = new Map<string, Parsed>();
    private parsedAs = "";

    /** `root`: the project's folder, where its tsconfig.json is. */
    constructor(root: string) {
        this.root = resolve(root).replace(/\\/g, "/");
    }

    /** tsconfig.json's root files, with the shared library's declarations: what a new lowering would start from. */
    rootNames(shared: Shared): string[] {
        const configPath = `${this.root}/tsconfig.json`;
        if (!ts.sys.fileExists(configPath)) return [];
        const read = ts.readConfigFile(configPath, ts.sys.readFile);
        if (read.error) return [];
        const config = ts.parseJsonConfigFileContent(read.config, ts.sys, dirname(configPath), undefined, configPath);
        return shared.file ? [...new Set([...config.fileNames, shared.file])] : config.fileNames;
    }

    /**
     * The project as TypeScript reads it now. A file that didn't change since the last program isn't read or parsed
     * again: a save changes one, and the rest are mostly declarations (the DOM's, Three.js's). What an import means is
     * asked again each time, as a file or a package may have come since.
     */
    private programOf(rootNames: readonly string[], options: ts.CompilerOptions): ts.Program {
        const as = JSON.stringify(options);
        const last = as === this.parsedAs ? this.parsed : new Map<string, Parsed>();
        const now = new Map<string, Parsed>();
        const host = ts.createCompilerHost(options);
        const parse = host.getSourceFile;
        host.getSourceFile = (name, how, onError, again) => {
            const kept = last.get(name), readAt = Date.now();
            const stat = statSync(name, { throwIfNoEntry: false });
            const same = kept !== undefined && stat !== undefined
                && kept.file.impliedNodeFormat === (typeof how === "object" ? how.impliedNodeFormat : undefined)
                && (kept.settled && kept.time === stat.mtimeMs && kept.size === stat.size || kept.file.text === host.readFile(name));
            const file = same ? kept.file : parse(name, how, onError, again);
            if (file && stat) now.set(name, { file, time: stat.mtimeMs, size: stat.size, settled: stat.mtimeMs < readAt - 2000 });
            return file;
        };
        const program = ts.createProgram({ rootNames, options, host });
        this.parsed = now;
        this.parsedAs = as;
        return program;
    }

    /** Each file the last lowering read: its program's, tsconfig.json, and the assets it sampled. */
    inputs(lowered: Lowered): string[] {
        return [`${this.root}/tsconfig.json`, ...(this.program?.getSourceFiles().map(f => f.fileName) ?? []),
                ...lowered.assetSources];
    }

    lower(settings: Settings, shared: Shared = editorShared(this.root)): Lowered {
        const configPath = ts.sys.fileExists(`${this.root}/tsconfig.json`) ? `${this.root}/tsconfig.json` : undefined;
        if (!configPath) {
            return failed(`${this.root}`, "PTS0010", "The project has no tsconfig.json. Add one that includes your TypeScript files.");
        }
        const read = ts.readConfigFile(configPath, ts.sys.readFile);
        if (read.error) return failed(configPath, "PTS0010", flatten(read.error.messageText));
        const config = ts.parseJsonConfigFileContent(read.config, ts.sys, dirname(configPath), undefined, configPath);
        const program = this.programOf(shared.file ? [...new Set([...config.fileNames, shared.file])] : config.fileNames,
                                       { ...config.options, noEmit: true });
        this.program = program;
        const checker = program.getTypeChecker();
        const conflict = shared.conflict(program);
        if (conflict) return failed(conflict.file, "PTS0001", conflict.message, conflict.line, conflict.column);
        const sources = program.getSourceFiles().filter(f => !f.isDeclarationFile && !/[\\/]node_modules[\\/]/.test(f.fileName));
        const files = sources.filter(f => holdsSimulated(checker, f));
        const classes = new Classes(checker, files, shared, sources);
        const problems: Problem[] = [...classes.problems];
        // TypeScript's own errors in a file with simulated classes or defined entities: the lowering reads what TypeScript worked out
        const withClasses = new Set([...classes.all.map(c => c.file), ...classes.entities.map(e => e.file)]);
        const addTypeScriptErrors = (file: ts.SourceFile) => {
            for (const d of [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)]) {
                if (d.category !== ts.DiagnosticCategory.Error || d.start === undefined || !d.file) continue;
                const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
                // Where the lowering said what to write, its word is the one said
                if (classes.problems.some(p => p.file === d.file!.fileName && p.line === line + 1
                    && p.column === character + 1)) continue;
                problems.push({ code: "PTS0010", file: d.file.fileName, line: line + 1, column: character + 1,
                                message: `TypeScript says: ${flatten(d.messageText)}` });
            }
        };
        for (const file of withClasses) addTypeScriptErrors(file);
        const said = classes.problems.length;
        const writer = new Writer(checker, classes, problems, settings);
        const out = writer.write();
        // What reading a type said while the methods were lowered (a local's type, a struct first named in a body):
        // once each, since a method is lowered more than once
        for (const late of classes.problems.slice(said)) {
            if (!problems.some(p => p.file === late.file && p.line === late.line && p.column === late.column
                && p.code === late.code && p.message === late.message)) problems.push(late);
        }
        for (const node of [...classes.enums, ...[...classes.structs].filter(([, struct]) => !struct.own).map(([node]) => node)]) {
            const file = node.getSourceFile();
            if (!withClasses.has(file)) {
                withClasses.add(file);
                addTypeScriptErrors(file);
            }
        }
        const bindings = new Map<string, Binding[]>();
        const texts = new Map<string, string>();
        for (const cls of classes.all) {
            texts.set(cls.file.fileName, cls.file.text);
            const list = bindings.get(cls.file.fileName) ?? [];
            list.push(bindingOf(cls, classes.all, writer.shown.filter(s => s.owner === cls), classes));
            bindings.set(cls.file.fileName, list);
        }
        for (const [node, command] of classes.localCommands) {
            const file = node.getSourceFile();
            const parent = node.parent as ts.ClassDeclaration;
            const name = parent.name!.text;
            texts.set(file.fileName, file.text);
            const list = bindings.get(file.fileName) ?? [];
            let binding = list.find(b => b.name === name);
            if (!binding) {
                binding = { name, kind: "console", end: parent.end, blank: [], fields: {}, staticFields: {}, commands: [],
                    views: [], staticViews: [], waits: [], workers: [], heard: [], shown: [], called: [], locals: [] };
                list.push(binding);
                bindings.set(file.fileName, list);
            }
            if (binding.kind !== "simulated" && binding.kind !== "console") {
                problems.push(problemAt("PTS0004", node, "Put a local command on a page class or a Simulated class."));
                continue;
            }
            binding.locals!.push({ ...command, start: node.getStart(file), end: node.end, body: ts.getDecorators(node)!.at(-1)!.end });
        }
        for (const ent of classes.entities) {
            texts.set(ent.file.fileName, ent.file.text);
            const list = bindings.get(ent.file.fileName) ?? [];
            list.push(entityBindingOf(ent));
            bindings.set(ent.file.fileName, list);
        }
        // The declarations have no JavaScript implementation. Only allow runtime references in source
        // ranges the Vite transform removes, including the simulated part around an inline View.
        if (shared.file) {
            for (const file of program.getSourceFiles()) {
                if (file.isDeclarationFile || program.isSourceFileFromExternalLibrary(file)) continue;
                const own = bindings.get(file.fileName) ?? [];
                const blank = own.flatMap(b => b.blank);
                const shown = own.flatMap(b => b.shown);
                const visit = (node: ts.Node): void => {
                    if (ts.isTypeNode(node)) return;
                    if (ts.isIdentifier(node) && shared.namespaces.has(node.text)
                        && shared.name(checker, checker.getSymbolAtLocation(node)) === node.text) {
                        const at = node.getStart(file);
                        const inside = (r: { start: number; end: number }) => r.start <= at && at < r.end;
                        if (!blank.some(inside) && (!shown.some(s => inside(s.in)) || shown.some(s => inside(s.arrow)))) {
                            problems.push(problemAt("PTS0007", node, node.text + " is a shared simulation library. " +
                                "Call it in simulated code and read the result from a field on the page."));
                        }
                    }
                    ts.forEachChild(node, visit);
                };
                visit(file);
            }
        }
        const packages: string[] = [];
        if (classes.physics === 3) packages.push("box3d");
        else if (classes.physics === 2) packages.push("box2d");
        if (classes.usesGeometry) packages.push("geometry");
        if (classes.usesNavigation) packages.push("navigation");
        if (classes.usesChunks) packages.push("chunks");
        if (classes.usesBehaviorTrees) packages.push("behaviortrees");
        if (classes.usesStateMachines) packages.push("statemachines");
        if (classes.usesAnimator) packages.push("animator");
        const assets = collectAnimatorAssets(classes.animatorControllers);
        const assetSources = classes.animatorControllers.flatMap(ctrl => ctrl.sources);
        const warnings = problems.length ? [] : unmarkedMethods(checker, classes.all, writer.tree, sources);
        return { purr: out.text(), assets, assetSources, packages, origins: out.origins, problems, warnings, files: bindings, texts,
                 empty: classes.all.length === 0 && classes.entities.length === 0, loads: loadsOf(program),
                 opensRooms: opensRooms(program) };
    }
}

function failed(file: string, code: string, message: string, line = 1, column = 1): Lowered {
    return { purr: "", assets: new Map(), assetSources: [], packages: [], origins: [], problems: [{ code, file, line, column, message }], warnings: [], files: new Map(),
             texts: new Map(), empty: true, loads: [], opensRooms: false };
}

/** Both the page and the native server need every clip referenced by the lowered program. */
export function writeAssets(folder: string, lowered: Lowered): boolean {
    let changed = false;
    for (const [path, bytes] of lowered.assets) {
        const target = join(folder, path);
        if (existsSync(target) && readFileSync(target).equals(bytes)) continue;
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, bytes);
        changed = true;
    }
    return changed;
}

function flatten(text: string | ts.DiagnosticMessageChain): string {
    return ts.flattenDiagnosticMessageText(text, "\n");
}

const PHYSICS_STEP = "PhysicsStages.Step";
const ANIMATOR_STEP = "Animator.AnimatorStages.Step";

/** Whether a @simulate method changes a body, a collider or a wheel, or asks the physics: it's before the step, as FixedUpdate. */
function changesPhysics(method: SimMethod, needs: Needs): boolean {
    return needs.body === 2 || needs.capsule === 2 || needs.physics > 0 || needs.edits.has(WHEEL_COMPONENT)
        || method.params.some(p => p.component === "physics" && (needs.paramAccess.get(p.name) === 2 || !!p.part && needs.edits.has(purrType(p.type))));
}

/** The component of its entity that a parameter asks for: a class, a body, a collider, or the one that keeps a part of it. */
function asked(p: SimParam): string {
    return p.part ?? (p.type.k === "entity" && p.type.of ? p.type.of.name : purrType(p.type));
}

/** What a method does with its entity's animator: 2 sets or plays it, 1 only reads it, 0 neither. */
function animatorAccess(method: SimMethod, needs: Needs): number {
    let access = 0;
    for (const p of method.params) {
        if (p.component === "animator") access = Math.max(access, needs.paramAccess.get(p.name) ?? 0);
    }
    return access;
}

class Writer {
    private readonly out = new Out();
    /** Each function's needs, by its variant's key (a method compiled for a set of classes). */
    private readonly helperNeeds = new Map<string, Needs>();
    readonly tree: Tree;
    /** The functions written, by their keys, and those the code calls that are still to write. */
    private readonly written = new Set<string>();
    /** The functions already lowered as what a worker calls (workerReach), by their variants' keys. */
    private readonly workerChecked = new Set<string>();
    private readonly pending: (Variant | Dispatch)[] = [];
    /** Each entry's systems or handlers, by the entry's Purr name: what @after and @before name. */
    private readonly systemsOf = new Map<string, string[]>();
    /** Each @simulate system by its Purr name: the method, and the region of classes it's written for. */
    private readonly ticks = new Map<string, { method: SimMethod; region: Region | null }>();
    /** The systems (and steps) each tick system is after, and before, by its marks and the others'. */
    private readonly afterOf = new Map<string, Set<string>>();
    private readonly beforeOf = new Map<string, Set<string>>();
    private readonly tickNeedsOf = new Map<string, Needs>();
    /** Each `@after(Stages.Tick)` system before a step: the systems after that step, which it isn't after (refineLates). */
    private readonly lateLeft = new Map<string, Set<string>>();
    private latesRefined = false;
    /** Each `View(...)` call of a class's simulated methods, numbered in the order they're written. */
    private readonly shownIndex = new Map<ts.CallExpression, number>();
    /** The functions of SUPPORT the game's code calls, written once after it. */
    private readonly support = new Set<string>();
    /** Whether an input's sample reads the page's camera or screen: PurrPageCamera is declared. */
    private camera = false;
    /** Generated per-type support helpers (e.g. Visibility component wrappers), written once after SUPPORT. */
    private readonly customSupport = new Map<string, readonly string[]>();
    /** Defined entities with compound parts / tilemaps that need a `purrAttachParts_<Name>` helper. */
    private readonly attachParts = new Set<SimEntity>();
    /** The Views, as their methods were lowered. */
    readonly shown: Shown[] = [];

    constructor(
        private readonly checker: ts.TypeChecker,
        private readonly classes: Classes,
        private readonly problems: Problem[],
        private readonly settings: Settings,
    ) {
        this.tree = new Tree(classes.all);
    }

    write(): Out {
        const out = this.out;
        out.raw(0, "// Written by @purrnet/vite from the game's simulated TypeScript. Don't edit it: it's written again");
        out.raw(0, "// each time the TypeScript changes, and purr's errors in it are said at the TypeScript's lines.");
        if (this.classes.physics) {
            out.line(0, `using Box${this.classes.physics}D;`, this.classes.physicsOrigin);
        }
        out.raw(0, "settings");
        out.raw(0, "{");
        out.raw(1, `title = ${JSON.stringify(this.settings.title)};`);
        if (this.settings.tickRate !== undefined) out.raw(1, `tickRate = ${this.settings.tickRate};`);
        if (this.settings.maxPlayers !== undefined) out.raw(1, `maxPlayers = ${this.settings.maxPlayers};`);
        if (this.settings.maxRewind !== undefined && this.settings.maxRewind > 0) out.raw(1, `maxRewind = ${this.settings.maxRewind};`);
        if (this.settings.hostMigration) out.raw(1, "hostMigration = true;");
        out.raw(0, "}");
        out.blank();
        out.raw(0, "scene Main { }");
        for (const cls of this.classes.all) this.numberViews(cls);
        // Input samples are written with their declarations. They must reject helpers that query the match.
        this.settleHelpers();
        for (const cls of this.classes.all) if (!cls.nativeOnly) this.declare(cls);
        for (const ent of this.classes.entities) {
            this.declareEntity(ent);
        }
        this.declareParts();
        emitAnimatorControllers(out, this.classes.animatorControllers);
        if (this.classes.timeScaled) this.writeMatchTime();
        this.planSystems();
        for (const [node, local] of this.classes.localCommands) {
            const owner = this.classes.all.find(c => c.node === node.parent);
            if (owner) this.checkView({ node, owner, name: local.name, params: [], eventOf: null });
        }
        for (const cls of this.classes.all) {
            for (const method of cls.methods) {
                if (method.kind === "view" || method.kind === "viewCall") this.checkView(method);
                else if (method.kind === "local") this.heard(method);
                else if (method.kind === "sample" || method.isAbstract) continue;
                else if (method.kind === "worker" || method.kind === "native") this.worker(method);
                else if (method.kind === "helper") {
                    // Its own class's body; the bodies of the classes under it whose calls resolve otherwise, where called
                    if (method.isStatic || !this.tree.abstractIn(method, cls)) {
                        this.function(this.tree.variant(method, cls, "function"));
                    }
                } else if (method.isStatic || method.kind === "command") {
                    this.entry(method, null);
                } else {
                    for (const region of this.tree.regions(method)) if (region.written) this.entry(method, region);
                }
            }
        }
        // What the code called that isn't written yet: bodies for other classes, entries as functions, picks
        while (this.pending.length) {
            const next = this.pending.shift()!;
            if (this.written.has(next.key)) continue;
            if ("cases" in next) this.anyFunction(next);
            else this.function(next);
        }
        for (const shown of this.shown) this.shownEvent(shown);
        for (const cls of this.classes.all) {
            for (const method of cls.methods) if (method.kind === "viewCall" && viewCallRoot(method) === method) this.calledEvent(method);
        }
        this.writeBehaviorTrees();
        this.writeStateMachines();
        if (this.classes.usesChunks && this.classes.physics === 3) {
            out.blank();
            out.line(0, "// Physics bodies carry Box3D.Body without Transform; include their Chunks.Viewer rows in Chunks.Streaming.wanted", null);
            out.line(0, "[After(Chunks.Want)]", null);
            out.line(0, "[Before(Chunks.Keep)]", null);
            out.line(0, "system PurrWeb_ChunksBodyViewers3D(mut Chunks.Streaming s, query (Chunks.Viewer viewer, Box3D.Body body, without Transform) viewers)", null);
            out.line(0, "{", null);
            out.line(1, "foreach (var row in viewers)", null);
            out.line(2, "Chunks.WantAt(s, row.viewer, row.body.position);", null);
            out.line(0, "}", null);
        } else if (this.classes.usesChunks && this.classes.physics === 2) {
            out.blank();
            out.line(0, "// Physics bodies carry Box2D.Body without Transform; include their Chunks.Viewer rows in Chunks.Streaming.wanted", null);
            out.line(0, "[After(Chunks.Want)]", null);
            out.line(0, "[Before(Chunks.Keep)]", null);
            out.line(0, "system PurrWeb_ChunksBodyViewers2D(mut Chunks.Streaming s, query (Chunks.Viewer viewer, Box2D.Body body, without Transform) viewers)", null);
            out.line(0, "{", null);
            out.line(1, "foreach (var row in viewers)", null);
            out.line(2, "Chunks.WantAt(s, row.viewer, float3(row.body.position.x, row.body.position.y, 0.0));", null);
            out.line(0, "}", null);
        }
        for (const ent of this.attachParts) this.attachPartsFunction(ent);
        if (this.camera) {
            out.blank();
            for (const line of PAGE_CAMERA) out.line(0, line, null);
        }
        for (const name of [...this.support].sort()) {
            out.blank();
            for (const line of SUPPORT[name]!) out.line(0, line, null);
        }
        for (const name of [...this.customSupport.keys()].sort()) {
            out.blank();
            for (const line of this.customSupport.get(name)!) out.line(0, line, null);
        }
        // A method body can be the only reference to an enum. Emit after all bodies have been visited.
        if (this.classes.enums.size) {
            const names = new Set([...this.classes.all, ...this.classes.entities].map(c => c.name));
            for (const node of this.classes.enums) {
                const name = purrWord(node.name.text);
                if (names.has(name)) {
                    this.problems.push(problemAt("PTS0008", node.name,
                        `${name} is already the name of a simulated type. Rename one.`));
                    continue;
                }
                names.add(name);
                if (!node.members.length) {
                    this.problems.push(problemAt("PTS0001", node.name, "A simulated enum needs at least one numeric member"));
                    continue;
                }
                out.blank();
                out.line(0, `enum ${name}`, node.name);
                out.line(0, "{", node);
                node.members.forEach((member, i) => {
                    const value = this.checker.getConstantValue(member);
                    if (typeof value !== "number" || !Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
                        this.problems.push(problemAt("PTS0001", member,
                            "A simulated enum member needs a whole number from -2147483648 to 2147483647"));
                        return;
                    }
                    const key = this.checker.getSymbolAtLocation(member.name)?.name;
                    if (!key) {
                        this.problems.push(problemAt("PTS0001", member.name, "This enum member needs a plain name"));
                        return;
                    }
                    out.line(1, `${purrWord(key)} = ${intText(value)}${i + 1 < node.members.length ? "," : ""}`, member);
                });
                out.line(0, "}", node);
            }
        }
        this.writeStructs();
        return out;
    }

    /**
     * The structs the game's TypeScript declares (notes/three/structs.md), each as Purr's struct of the same name and
     * fields. After every body, since a body's local may be the first to name one.
     */
    private writeStructs(): void {
        const out = this.out;
        const names = new Map<string, string>();
        for (const type of [...this.classes.all, ...this.classes.entities]) names.set(type.name, "a simulated type");
        for (const node of this.classes.enums) names.set(purrWord(node.name.text), "an enum");
        for (const struct of this.classes.structs.values()) {
            const other = names.get(struct.name);
            if (other) {
                this.problems.push(problemAt("PTS0008", struct.node.name, `${struct.name} is already the name of ${other}. Rename one.`));
                continue;
            }
            names.set(struct.name, "a struct");
            if (struct.broken || struct.own === "package") continue; // Said where it is declared; a package's own is its
            if (struct.own) {
                out.blank();
                out.line(0, `struct ${struct.name} { ${struct.fields.map(f => `${purrType(f.type)} ${f.name};`).join(" ")} }`, null);
                continue;
            }
            out.blank();
            out.doc(0, struct.doc, struct.node);
            out.line(0, `struct ${struct.name}`, struct.node.name);
            out.line(0, "{", struct.node);
            for (const field of struct.fields) {
                out.doc(1, field.doc, field.node);
                out.line(1, `${purrType(field.type)} ${field.name};`, field.node);
            }
            out.line(0, "}", struct.node);
        }
    }

    /** A defined entity's marker component (`component Crate { }`). */
    private declareEntity(ent: SimEntity): void {
        const out = this.out;
        out.blank();
        out.doc(0, ent.doc, ent.statement);
        out.line(0, `component ${ent.name} { }`, ent.node.name);
    }

    /** The components that keep an entity's wheels, and its second colliders the code names: each the part's entity. */
    private declareParts(): void {
        const declared = new Set<string>();
        for (const ent of this.classes.entities) {
            for (const slot of ent.slots) {
                if (slot.kind !== "physics" || !slot.part?.kept || declared.has(slot.part.kept)) continue;
                declared.add(slot.part.kept);
                this.out.blank();
                this.out.line(0, `/// The ${slot.key} of an entity: a ${slot.tsName} that is a part of it, on an entity of its own`, slot.node);
                this.out.line(0, `component ${slot.part.kept} { Entity<${isWheel(slot) ? WHEEL_COMPONENT : slot.purr}> of; }`, slot.node);
            }
        }
    }

    /** Attaches extra compound / tilemap `Part` shapes to a spawned `defineEntity`. */
    private attachPartsFunction(ent: SimEntity): void {
        const out = this.out;
        // Use a lightweight dummy Code instance (owner doesn't matter for static entity slot rendering)
        const dummyOwner = this.classes.all[0]!;
        const dummyMethod: SimMethod = dummyOwner?.methods[0] ?? {
            name: "__parts", node: ent.node as unknown as ts.MethodDeclaration, owner: dummyOwner,
            kind: "helper", isStatic: true, event: null, eventOf: null, verified: false,
            withOwnership: false, isAsync: false,
            params: [], sender: null, returns: { k: "void" }, doc: "", purr: "__parts",
            after: [], before: [], isAbstract: false,
        };
        const helper = new Code({
            checker: this.checker, classes: this.classes, tree: this.tree, helperNeeds: this.helperNeeds,
            shownIndex: this.shownIndex, support: this.support, customSupport: this.customSupport, use: () => {}, useAny: () => {},
        }, dummyMethod, new Out(), this.problems);
        const { params, lines } = helper.compileEntityParts(ent);
        if (!lines.length) return;
        out.blank();
        out.line(0, `Entity<${ent.name}> purrAttachParts_${ent.name}(${[`Entity<${ent.name}> owner`, ...params].join(", ")})`, ent.node.name);
        out.line(0, "{", null);
        for (const line of lines) out.line(1, line, ent.node.name);
        out.line(1, "return owner;", ent.node.name);
        out.line(0, "}", null);
    }

    /** Emits PurrMatchTime, its tick system, clamping/wait helpers, and physics hold when Match.timeScale is written. */
    private writeMatchTime(): void {
        const out = this.out;
        const at = this.classes.timeScaleOrigin;
        out.blank();
        out.line(0, "// The match's own time scale (Match.timeScale), the same on every machine.", at);
        out.line(0, "singleton PurrMatchTime", at);
        out.line(0, "{", null);
        out.line(1, "[Snap] float timeScale = 1;", at);
        out.line(1, "float deltaTime;", at);
        out.line(1, "float time;", at);
        out.line(1, "float fixedTime;", at);
        out.line(1, "double ticks;", at);
        out.line(1, "float owed;", at);
        out.line(1, "long steps;", at);
        out.line(1, "bool fixedStep;", at);
        out.line(0, "}", null);
        out.blank();
        out.line(0, "system PurrMatchTimeTicks(mut PurrMatchTime clock, Time time)", at);
        out.line(0, "{", null);
        out.line(1, "clock.deltaTime = clock.timeScale * time.dt;", at);
        out.line(1, "clock.time = float(clock.ticks) * time.dt;", at);
        out.line(1, "clock.fixedTime = float(clock.steps) * time.dt;", at);
        out.line(1, "clock.ticks = clock.ticks + clock.timeScale;", at);
        out.line(1, "clock.owed = clock.owed + clock.timeScale;", at);
        out.line(1, "clock.fixedStep = clock.owed >= 1;", at);
        out.line(1, "if (clock.fixedStep)", at);
        out.line(1, "{", null);
        out.line(2, "clock.owed = clock.owed - 1;", at);
        out.line(2, "clock.steps = clock.steps + 1;", at);
        out.line(1, "}", null);
        out.line(0, "}", null);
        out.blank();
        out.line(0, "float purrMatchTimeSet(float was, float wanted)", at);
        out.line(0, "{", null);
        out.line(1, "if (wanted != wanted || wanted < 0 || wanted > 100) return was;", at);
        out.line(1, "if (wanted > 1) return 1;", at);
        out.line(1, "return wanted + 0;", at);
        out.line(0, "}", null);
        out.blank();
        out.line(0, "float purrMatchTimeWait(float seconds, float dt)", at);
        out.line(0, "{", null);
        out.line(1, "if (!(seconds > 0)) return 1;", at);
        out.line(1, "float ticks = seconds / dt;", at);
        out.line(1, "if (!(ticks < 2147483520)) return 2147483520;", at);
        out.line(1, "return Math.Max(1, Math.Floor(ticks + 0.5));", at);
        out.line(0, "}", null);
        if (this.classes.physics) {
            const dim = this.classes.physics;
            const nativeFn = dim === 3 ? "b3t_hold" : "b2t_hold";
            out.blank();
            out.line(0, `namespace Box${dim}D`, at);
            out.line(0, "{", null);
            out.line(1, "[After(PurrMatchTimeTicks), Before(Simulate)]", at);
            out.line(1, "system HoldForTimeScale(PurrMatchTime clock)", at);
            out.line(1, "{", null);
            out.line(2, "if (!clock.fixedStep) HoldStep();", at);
            out.line(1, "}", null);
            out.blank();
            out.line(1, `[NativeName("${nativeFn}")]`, at);
            out.line(1, "extern void HoldStep();", at);
            out.line(0, "}", null);
        }
        if (this.classes.usesAnimator) {
            out.blank();
            out.line(0, "[After(PurrMatchTimeTicks), Before(Animator.AnimatorStages.Step)]", at);
            out.line(0, "system PurrWeb_ScaleAnimatorForTimeScale(PurrMatchTime clock, mut Animator.Clock animatorClock)", at);
            out.line(0, "{", null);
            out.line(1, "animatorClock.timeScale = clock.timeScale;", at);
            out.line(0, "}", null);
        }
    }

    /** The `View(...)` calls of a class's simulated methods, in the order they're written. */
    private numberViews(cls: SimClass): void {
        let n = 0;
        const visit = (node: ts.Node): void => {
            if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)
                && ownName(this.checker, this.checker.getSymbolAtLocation(node.expression)) === "View") {
                this.shownIndex.set(node, n++);
            }
            node.forEachChild(visit);
        };
        for (const method of cls.methods) {
            if (method.kind !== "view" && method.kind !== "local" && method.kind !== "viewCall" && method.node.body) visit(method.node.body);
        }
    }

    /** A `@viewCall` method's event: whose and which method, then a value a parameter. */
    private calledEvent(method: SimMethod): void {
        const out = this.out;
        const at = method.node.name;
        out.blank();
        out.line(0, `/// ${method.owner.name}'s @viewCall ${method.name}: sent where simulated code calls it, played by the page`, at);
        out.line(0, "[Shown]", at);
        out.line(0, `event ${viewCallEvent(method).event}`, at);
        out.line(0, "{", null);
        out.line(1, "Entity self;", null);
        out.line(1, "int line;", null);
        method.params.forEach((p, i) => out.line(1, `${purrType(p.type)} a${i};`, p.node));
        out.line(0, "}", null);
    }

    /** A View's event: whose and which line, then what the lambda reads, copied at the line. */
    private shownEvent(shown: Shown): void {
        const out = this.out;
        out.blank();
        out.line(0, `/// ${shown.owner.name}'s View(() => ...) in ${shown.in.name}: sent at its line, heard by the page`, shown.arrow);
        out.line(0, "[Shown]", shown.arrow);
        out.line(0, `event ${shown.event}`, shown.arrow);
        out.line(0, "{", null);
        out.line(1, "Entity self;", null);
        out.line(1, "int line;", null);
        for (const f of shown.fields) out.line(1, `${purrType(f.type)} ${f.name};`, shown.arrow);
        out.line(0, "}", null);
    }

    /** An `@on(...) @local` method: the page's, as a view is. Purr's own events are heard for it by a tap. */
    private heard(method: SimMethod): void {
        this.checkView(method);
        if (method.eventOf) return; // The game's own events are heard already
        const cls = method.owner;
        const out = this.out;
        out.blank();
        out.line(0, `/// What the page hears for ${cls.name}.${method.name}`, method.node.name);
        out.line(0, "[Embed]", method.node.name);
        out.line(0, `local event(${method.verified ? "verified " : ""}${method.event} heard) ` +
            `PurrHeard_${cls.name}_${method.name}(${method.isStatic
                ? method.event === "PlayerJoined" || method.event === "PlayerLeft" || method.changedField?.isStatic ? ""
                : method.params.filter(p => p.component).map(p => `with ${asked(p)}`).join(", ")
                : `with ${cls.name}`}) { }`, method.node.name);
    }

    /** A class's component (or input) and its statics' singleton. */
    private declare(cls: SimClass): void {
        const out = this.out;
        out.blank();
        out.doc(0, cls.doc, cls.node);
        out.line(0, `${cls.kind === "simulated" ? "component" : cls.kind} ${cls.name}`, cls.node.name ?? cls.node);
        out.line(0, "{", null);
        for (const field of cls.fields) this.field(field, cls.kind !== "input");
        // Each state machine's own state: which state it last entered, and since when (notes/state-machines.md)
        for (const sm of cls.stateMachines) out.line(1, `StateMachines.Machine ${sm.machine};`, sm.node.name);
        const sample = cls.methods.find(m => m.kind === "sample");
        if (sample) {
            if (cls.fields.length) out.blank();
            const body = new Out();
            const code = this.code(sample, body);
            if (code.body(2)) {
                // devices.camera and devices.screen: the camera the page wrote this frame, a local singleton
                if (code.usesCamera) this.camera = true;
                const camera = (code.usesCamera ? ", PurrPageCamera purrPage" : "")
                    // devices.camera.fov and the rest by Three.js's names: the camera every input carries, as written this frame
                    + (code.usesCameraNow ? ", PurrCameraNow purrCameraNow" : "");
                out.line(1, `Sample(Devices ${code.purrName(sample.params[0]?.name ?? "devices")}${camera})`, sample.node.name);
                out.line(1, "{", null);
                out.append(body);
                out.line(1, "}", null);
            }
        }
        out.line(0, "}", null);
        if (cls.statics.length) {
            out.blank();
            out.line(0, `/// ${cls.name}'s statics: one value of each for the match`, cls.node.name ?? cls.node);
            out.line(0, `singleton ${cls.staticsName}`, cls.node.name ?? cls.node);
            out.line(0, "{", null);
            for (const field of cls.statics) this.field(field, true);
            out.line(0, "}", null);
        }
    }

    private field(field: SimField, withDefault: boolean): void {
        this.out.doc(1, field.doc, field.node);
        const value = withDefault && field.node.initializer ? this.constant(field.node.initializer, field.type) : null;
        const mark = field.correction ? `[${field.correction}] ` : field.guess ? `[${field.guess}] ` : "";
        this.out.line(1, `${mark}${purrType(field.type)} ${field.purr}${value ? ` = ${value}` : ""};`, field.node);
    }

    /** A field's initializer, as Purr's default: a constant. null for the type's zero. */
    private constant(node: ts.Expression, type: PType): string | null {
        const resolveConst = (e: ts.Expression): ts.Expression | null => {
            if (!ts.isIdentifier(e)) return null;
            const sym = this.checker.getSymbolAtLocation(e);
            const target = sym && (sym.flags & ts.SymbolFlags.Alias) ? this.checker.getAliasedSymbol(sym) : sym;
            const declared = target?.valueDeclaration ?? target?.declarations?.[0];
            if (declared && ts.isVariableDeclaration(declared) && declared.initializer
                && (ts.getCombinedNodeFlags(declared) & ts.NodeFlags.Const) !== 0) return declared.initializer;
            return null;
        };
        const number = (e: ts.Expression): number | null => {
            if (ts.isNumericLiteral(e)) return Number(e.text.replace(/_/g, ""));
            const init = resolveConst(e);
            if (init) return number(init);
            if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken) {
                const n = number(e.operand);
                return n === null ? null : -n;
            }
            if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.TildeToken) {
                const n = number(e.operand);
                return n !== null && Number.isInteger(n) ? ~n : null;
            }
            if (ts.isParenthesizedExpression(e)) return number(e.expression);
            if (ts.isBinaryExpression(e)) {
                const l = number(e.left);
                const r = number(e.right);
                if (l === null || r === null) return null;
                switch (e.operatorToken.kind) {
                case ts.SyntaxKind.PlusToken: return l + r;
                case ts.SyntaxKind.MinusToken: return l - r;
                case ts.SyntaxKind.AsteriskToken: return l * r;
                case ts.SyntaxKind.LessThanLessThanToken: return Number.isInteger(l) && Number.isInteger(r) ? (l << r) : null;
                case ts.SyntaxKind.GreaterThanGreaterThanToken: return Number.isInteger(l) && Number.isInteger(r) ? (l >> r) : null;
                case ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken: return Number.isInteger(l) && Number.isInteger(r) ? (l >>> r) : null;
                case ts.SyntaxKind.BarToken: return Number.isInteger(l) && Number.isInteger(r) ? (l | r) : null;
                case ts.SyntaxKind.AmpersandToken: return Number.isInteger(l) && Number.isInteger(r) ? (l & r) : null;
                case ts.SyntaxKind.CaretToken: return Number.isInteger(l) && Number.isInteger(r) ? (l ^ r) : null;
                }
            }
            return null;
        };
        const refuse = (why: string) => {
            this.problems.push(problemAt("PTS0002", node, `Expected a constant: ${why}. Set computed values in @on(Events.EarlySpawned) or spawn.`));
            return null;
        };
        switch (type.k) {
        case "enum": {
            let expr = resolveConst(node) ?? node;
            while (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr)) expr = expr.expression;
            const member = this.classes.enumMember(expr);
            if (member && sameType(member.type, type)) return member.code;
            return refuse(`a member of ${type.of.name.text}`);
        }
        case "float": case "int": {
            const n = number(node);
            if (n === null) {
                let expr = resolveConst(node) ?? node;
                while (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr)) expr = expr.expression;
                const member = this.classes.enumMember(expr);
                if (!member) return refuse("a literal number");
                this.problems.push(problemAt("PTS0001", node,
                    `Expected ${spoken(type)}, got ${spoken(member.type)}. Use the enum type for this value.`));
                return null;
            }
            if (type.k === "int" && !Number.isInteger(n)) {
                this.problems.push(problemAt("PTS0005", node, `This field is an i32, and ${node.getText()} is a fraction`));
                return null;
            }
            if (type.k === "int" && (n < -2147483648 || n > 2147483647)) {
                this.problems.push(problemAt("PTS0005", node, "An i32 field needs a whole number from -2147483648 to 2147483647"));
                return null;
            }
            if (!Number.isFinite(Math.fround(n))) return refuse("a number that fits in an f32");
            if (n === 0) return null;
            return type.k === "int" ? intText(n) : floatText(n);
        }
        case "bool": {
            const expr = resolveConst(node) ?? node;
            if (expr.kind === ts.SyntaxKind.TrueKeyword) return "true";
            if (expr.kind === ts.SyntaxKind.FalseKeyword) return null;
            return refuse("true or false");
        }
        case "text": {
            // Written there, or a constant (local or imported: const CALLED = "bumper")
            const written: ts.Expression = resolveConst(node) ?? node;
            const text = textOf(written);
            if (text === null) return refuse("a literal string");
            if (text === "") return null;
            return purrText(text) ?? refuse("a string with no control characters except tabs and line breaks");
        }
        case "list": {
            if (!ts.isArrayLiteralExpression(node)) return refuse("a list literal, like [] or [1, 2]");
            const items: string[] = [];
            for (const element of node.elements) {
                const before = this.problems.length;
                const item = ts.isSpreadElement(element) ? refuse("a value for each item, with no spread")
                    : this.constant(element, type.of);
                if (this.problems.length !== before) return null;
                items.push(item ?? zeroOf(type.of));
            }
            return items.length ? `[${items.join(", ")}]` : null;
        }
        case "map": {
            if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "Map") {
                if (!node.arguments || node.arguments.length === 0) return null;
                return refuse("an empty Map. Add entries in @on(Events.Started)");
            }
            return refuse("new Map<K, V>()");
        }
        case "set": {
            if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "Set") {
                if (!node.arguments || node.arguments.length === 0) return null;
                if (node.arguments.length === 1 && ts.isArrayLiteralExpression(node.arguments[0]!)) {
                    const items: string[] = [];
                    for (const element of node.arguments[0]!.elements) {
                        const before = this.problems.length;
                        const item = ts.isSpreadElement(element) ? refuse("a value for each item, with no spread")
                            : this.constant(element, type.of);
                        if (this.problems.length !== before) return null;
                        items.push(item ?? zeroOf(type.of));
                    }
                    return items.length ? `[${items.join(", ")}]` : null;
                }
                return refuse("new Set<T>() or new Set<T>([1, 2])");
            }
            return refuse("new Set<T>() or new Set<T>([1, 2])");
        }
        case "entity":
            if (node.kind === ts.SyntaxKind.NullKeyword) return null;
            return refuse("null");
        case "player":
            if (ts.isIdentifier(node) && node.text === "noPlayer") return null;
            return refuse("noPlayer");
        case "vec2": case "vec3": case "quat": {
            const text = node.getText().replace(/\s+/g, "");
            const known: Record<string, string | null> = {
                "Vec2.zero": null, "Vec3.zero": null, "Vec2.one": "float2(1, 1)", "Vec3.one": "float3(1, 1, 1)",
                "Vec3.up": "float3(0, 1, 0)", "Vec3.down": "float3(0, -1, 0)", "Vec3.right": "float3(1, 0, 0)",
                "Vec3.left": "float3(-1, 0, 0)", "Vec3.forward": "float3(0, 0, 1)", "Vec3.back": "float3(0, 0, -1)",
                "Quat.identity": "quaternion.identity",
            };
            if (text in known) return known[text]!;
            if (ts.isNewExpression(node) && ts.isIdentifier(node.expression)) {
                const parts = (node.arguments ?? []).map(number);
                const size = type.k === "vec2" ? 2 : type.k === "vec3" ? 3 : 4;
                if (parts.every(p => p !== null) && parts.length <= size) {
                    const values = parts as number[];
                    while (values.length < size) values.push(type.k === "quat" && values.length === 3 ? 1 : 0);
                    if (type.k !== "quat" && values.every(v => v === 0)) return null;
                    return `${type.k === "quat" ? "quaternion" : `float${size}`}(${values.map(v => floatText(v)).join(", ")})`;
                }
            }
            return refuse(`${type.k === "quat" ? "Quat.identity" : "Vec3.zero"}, or new ${type.k === "vec2" ? "Vec2" : type.k === "vec3" ? "Vec3" : "Quat"}(...) with literal numbers`);
        }
        case "struct": {
            // `{ x: 1, y: 2 }`: every field a constant, and Purr's struct literal of those that aren't the field's zero
            let literal: ts.Expression = node;
            while (ts.isParenthesizedExpression(literal) || ts.isAsExpression(literal) || ts.isSatisfiesExpression(literal)) literal = literal.expression;
            const struct = type.of;
            if (!ts.isObjectLiteralExpression(literal)) return refuse(`an object literal with ${struct.said}'s fields, like { ${struct.fields[0]?.name ?? "x"}: ... }`);
            if (struct.broken) return null;
            const given = new Map<string, ts.Expression>();
            for (const property of literal.properties) {
                const name = property.name && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) ? property.name.text : null;
                if (!name || !ts.isPropertyAssignment(property)) return refuse(`a value for each field of ${struct.said}, written field: value`);
                if (!struct.fields.some(f => f.name === name)) {
                    return refuse(`a field of ${struct.said} (${struct.fields.map(f => f.name).join(", ")}), and it has no ${name}`);
                }
                given.set(name, property.initializer);
            }
            const parts: string[] = [];
            for (const field of struct.fields) {
                const value = given.get(field.name);
                if (!value) return refuse(`a value for every field of ${struct.said}, and ${field.name} has none`);
                const before = this.problems.length;
                const constant = this.constant(value, field.type);
                if (this.problems.length !== before) return null;
                if (constant !== null) parts.push(`${field.name} = ${constant}`);
            }
            return parts.length ? `${struct.name} { ${parts.join(", ")} }` : null;
        }
        case "shared":
            if (ts.isNewExpression(node) && node.expression.getText() === type.name && !node.arguments?.length) return null;
            if (ts.isPropertyAccessExpression(node) && this.classes.shared.enums.has(type.name)
                && node.expression.getText() === type.name) return node.getText();
            return refuse("a shared enum member or new " + type.name + "()");
        case "geoMesh":
            if (ts.isNewExpression(node) && node.getText().replace(/\s+/g, "") === "newGeometry.Mesh()") return null;
            return refuse("new Geometry.Mesh()");
        case "geoBounds":
            if (ts.isNewExpression(node) && node.getText().replace(/\s+/g, "") === "newGeometry.Bounds()") return null;
            return refuse("new Geometry.Bounds()");
        case "navMesh":
            if (ts.isNewExpression(node) && node.getText().replace(/\s+/g, "") === "newNavigation.NavMesh()") return null;
            return refuse("new Navigation.NavMesh()");
        case "audience": {
            const text = node.getText().replace(/\s+/g, "");
            if (text === "Audience.none") return null;
            if (text === "Audience.all") return "Audience.All";
            return refuse("Audience.none or Audience.all");
        }
        case "visibilityGroup": {
            const text = node.getText().replace(/\s+/g, "");
            if (text === "VisibilityGroup.none") return null;
            return refuse("VisibilityGroup.none");
        }
        case "navPathStatus": {
            const text = node.getText().replace(/\s+/g, "");
            if (text === "PathStatus.Complete" || text === "Navigation.PathStatus.Complete") return null;
            if (text === "PathStatus.Partial" || text === "Navigation.PathStatus.Partial") return "Navigation.PathStatus.Partial";
            if (text === "PathStatus.Invalid" || text === "Navigation.PathStatus.Invalid") return "Navigation.PathStatus.Invalid";
            return refuse("PathStatus.Complete, PathStatus.Partial or PathStatus.Invalid");
        }
        case "behaviorStatus": {
            const text = node.getText().replace(/\s+/g, "");
            if (text === "BehaviorStatus.Running") return null;
            if (text === "BehaviorStatus.Success") return "BehaviorTrees.Status.Success";
            if (text === "BehaviorStatus.Failure") return "BehaviorTrees.Status.Failure";
            return refuse("BehaviorStatus.Running, BehaviorStatus.Success or BehaviorStatus.Failure");
        }
        default:
            return refuse("a literal value");
        }
    }

    /**
     * Each function's needs (every method of no mark for each set of classes it runs for, and each entry `super`
     * calls as a function), worked out until no call changes them: a function hands on what the ones it calls need.
     */
    private settleHelpers(): void {
        const variants = new Map<string, Variant>();
        const add = (v: Variant) => { if (!variants.has(v.key)) variants.set(v.key, v); };
        for (const cls of this.classes.all) {
            for (const m of cls.methods) {
                if (m.isAbstract) continue;
                if (m.kind === "helper") {
                    if (m.isStatic) add(this.tree.variant(m, cls, "function"));
                    else for (const view of this.tree.subtree(cls)) add(this.tree.variant(m, view, "function"));
                }
                for (const target of this.tree.calls(m).supers) {
                    if (target.kind !== "simulate" && target.kind !== "on") continue;
                    for (const view of this.tree.subtree(cls)) add(this.tree.variant(target, view, "base"));
                }
            }
        }
        const all = [...variants.values()];
        for (const v of all) this.helperNeeds.set(v.key, new Needs());
        for (let round = 0; round < all.length + 1; round++) {
            let changed = false;
            for (const v of all) {
                const before = this.helperNeeds.get(v.key)!.key();
                const code = this.code(v.method, new Out(), [], this.compileOf(v), false);
                code.body(1);
                if (code.needs.key() !== before) {
                    this.helperNeeds.set(v.key, code.needs);
                    changed = true;
                }
            }
            if (!changed) break;
        }
    }

    private compileOf(v: Variant): Compile {
        return { view: v.view, form: v.form === "base" ? "base" : "function" };
    }

    private code(method: SimMethod, out: Out, problems: Problem[] = this.problems, as?: Compile, writing = true, called?: Variant[]): Code {
        const context: Context = {
            checker: this.checker, classes: this.classes, tree: this.tree, helperNeeds: this.helperNeeds,
            shownIndex: this.shownIndex, support: this.support, customSupport: this.customSupport,
            use: v => {
                called?.push(v);
                if (writing && !this.written.has(v.key)) this.pending.push(v);
            },
            useAny: d => { if (writing && !this.written.has(d.key)) this.pending.push(d); },
        };
        return new Code(context, method, out, problems, as);
    }

    /**
     * Each entry's systems by name, for @after and @before, which name the entry: its regions', and those of each
     * override of it under its class (after Unit.prototype.tick is after every unit's tick).
     */
    private planSystems(): void {
        for (const cls of this.classes.all) {
            for (const m of cls.methods) {
                if ((m.kind !== "simulate" && m.kind !== "on") || m.isStatic) continue;
                const names: string[] = [];
                for (const under of this.tree.subtree(cls)) {
                    const own = under.methods.find(x => x.name === m.name && !x.isStatic);
                    if (own) names.push(...this.tree.regions(own).filter(r => r.written).map(r => r.purr));
                }
                this.systemsOf.set(m.purr, names);
            }
        }
        for (const cls of this.classes.all) {
            for (const m of cls.methods) {
                if (m.kind !== "simulate" || m.isAbstract) continue;
                if (m.isStatic) this.ticks.set(m.purr, { method: m, region: null });
                else for (const r of this.tree.regions(m)) if (r.written) this.ticks.set(r.purr, { method: m, region: r });
            }
        }
        this.orderTicks(new Set());
    }

    /**
     * Who each tick system is after and before, by its own marks and by the others' (`@before(...)` of it), but the
     * `@after(Stages.Tick)` of those in `without`, and none of the systems each late one leaves out (lateLeft).
     */
    private orderTicks(without: ReadonlySet<string>): void {
        this.afterOf.clear();
        this.beforeOf.clear();
        for (const [name, { method }] of this.ticks) {
            const after = without.has(name) ? method.ownAfter ?? [] : method.after;
            for (const [dir, names] of [["after", after], ["before", method.before]] as const) {
                const left = dir === "after" ? this.lateLeft.get(name) : undefined;
                for (const other of this.ordered(names, name)) {
                    if (left?.has(other)) continue;
                    const mine = dir === "after" ? this.afterOf : this.beforeOf;
                    const theirs = dir === "after" ? this.beforeOf : this.afterOf;
                    if (!mine.has(name)) mine.set(name, new Set());
                    mine.get(name)!.add(other);
                    if (!this.ticks.has(other)) continue;
                    if (!theirs.has(other)) theirs.set(other, new Set());
                    theirs.get(other)!.add(name);
                }
            }
        }
    }

    /**
     * A `@after(Stages.Tick)` system that is before a step (it changes a body or asks the physics; it sets its
     * animator) is after every other @simulate system but those after that step, and keeps its side of the step (the
     * owner, 2026-12-18: notes/csharp/order.md). Those are found by the orders without its `Stages.Tick`; one whose
     * own orders put it after the step is after every one. Worked out once, before the first system's order.
     */
    private refineLates(): void {
        if (this.latesRefined) return;
        this.latesRefined = true;
        const lates = new Map<string, { physics: boolean; animator: boolean }>();
        for (const [name, { method }] of this.ticks) {
            if (!method.afterTick) continue;
            const tick = this.tickNeeds(name)!;
            const named = method.after.includes(PHYSICS_STEP) || method.before.includes(PHYSICS_STEP);
            const physics = !!this.classes.physics && !named && changesPhysics(method, tick.needs);
            const animator = !method.after.includes(PHYSICS_STEP) && animatorAccess(method, tick.needs) === 2;
            if (physics || animator) lates.set(name, { physics, animator });
        }
        if (!lates.size) return;
        // A late tick's `Stages.Tick` names entries; those it names by its own marks too are its own
        this.orderTicks(new Set(lates.keys()));
        for (const [name, { physics, animator }] of lates) {
            const p = physics && !this.afterTheStep(name, new Set());
            const a = animator && !this.afterTheAnimator(name, new Set());
            const left = new Set<string>();
            for (const [other, { method }] of this.ticks) {
                if (other === name || method.afterTick) continue;
                if (p && this.afterTheStep(other, new Set()) || a && this.afterTheAnimator(other, new Set())) left.add(other);
            }
            if (left.size) this.lateLeft.set(name, left);
        }
        this.orderTicks(new Set());
    }

    /** The systems `@after`/`@before` names name, each entry's as its regions' and its overrides', but `self`. */
    private ordered(names: readonly string[], self: string): string[] {
        return [...new Set(names.flatMap(n => this.systemsOf.get(n) ?? [n]))].filter(n => n !== self);
    }

    /** A tick system's needs, as its entry is written, worked out once where its order asks for them. */
    private tickNeeds(name: string): { method: SimMethod; needs: Needs } | undefined {
        const tick = this.ticks.get(name);
        if (!tick) return undefined;
        let needs = this.tickNeedsOf.get(name);
        if (!needs) {
            const code = this.code(tick.method, new Out(), [], { view: tick.region?.root ?? tick.method.owner, form: "entry" }, false);
            code.body(1);
            needs = code.needs;
            this.tickNeedsOf.set(name, needs);
        }
        return { method: tick.method, needs };
    }

    /**
     * Whether a tick system runs after the physics step by its order: `@after(Stages.Physics)`, after a system that
     * does, or before none but one that does (`@before` of it from one after the step). Followed through each system
     * once, so a loop of marks ends.
     */
    private afterTheStep(name: string, seen: Set<string>): boolean {
        this.refineLates();
        if (seen.has(name)) return false;
        seen.add(name);
        for (const other of this.afterOf.get(name) ?? []) {
            if (other === PHYSICS_STEP || this.afterTheStep(other, seen)) return true;
        }
        return false;
    }

    /**
     * Whether a tick system runs after the animator's step: after the physics step (a system that reads its animator
     * is between them), after a system that does, or by itself, where it only reads its animator and nothing puts it
     * before.
     */
    private afterTheAnimator(name: string, seen: Set<string>): boolean {
        this.refineLates();
        if (seen.has(`${name}/after`)) return false;
        seen.add(`${name}/after`);
        for (const other of this.afterOf.get(name) ?? []) {
            if (other === PHYSICS_STEP || other === ANIMATOR_STEP || this.afterTheAnimator(other, seen)) return true;
        }
        const tick = this.tickNeeds(name);
        return !!tick && animatorAccess(tick.method, tick.needs) === 1 && !this.beforeTheAnimator(name, seen);
    }

    /** ...and before it: before a system that is, or by itself, where it sets its animator and nothing puts it after. */
    private beforeTheAnimator(name: string, seen: Set<string>): boolean {
        this.refineLates();
        if (seen.has(`${name}/before`)) return false;
        seen.add(`${name}/before`);
        for (const other of this.beforeOf.get(name) ?? []) {
            if (other === ANIMATOR_STEP || this.beforeTheAnimator(other, seen)) return true;
        }
        const tick = this.tickNeeds(name);
        return !!tick && animatorAccess(tick.method, tick.needs) === 2 && !this.afterTheAnimator(name, seen);
    }

    /** The views and compound entity parts the code reaches of what's written. */
    private keepShown(code: Code): void {
        for (const shown of code.shown) if (!this.shown.some(s => s.event === shown.event)) this.shown.push(shown);
        for (const ent of code.needs.attachParts) this.attachParts.add(ent);
    }

    /** A function: a method of no mark compiled for a set of classes, or an entry as one, for `super`. */
    private function(variant: Variant): void {
        if (this.written.has(variant.key)) return;
        this.written.add(variant.key);
        const method = variant.method;
        const body = new Out();
        const code = this.code(method, body, this.problems, this.compileOf(variant));
        if (!code.body(1)) return;
        this.keepShown(code);
        const needs = code.needs;
        const cls = method.owner;
        const out = this.out;
        const name = (n: string) => code.purrName(n);
        const params: string[] = [];
        for (const [c, access] of componentsOf(needs, cls)) {
            params.push(`${access === 2 ? "mut " : ""}${c.name} ${componentName(c, cls)}`);
        }
        if (!method.isStatic) {
            if (needs.transform) params.push(`${needs.transform === 2 ? "mut " : ""}Transform purrTransform`);
            if (needs.body) params.push(`${needs.body === 2 ? "mut " : ""}Body purrBody`);
            if (needs.capsule) params.push(`${needs.capsule === 2 ? "mut " : ""}Capsule purrCapsule`);
            if (needs.entity) params.push(`Entity<${cls.name}> purrEntity`);
        }
        if (needs.time) params.push("Time purrTime");
        if (needs.viewTime) params.push("ViewTime purrViewTime");
        if (needs.matchTime) params.push(`${needs.matchTime === 2 ? "mut " : ""}PurrMatchTime purrMatchTime`);
        if (needs.chunksStreaming) params.push(`${needs.chunksStreaming === 2 ? "mut " : ""}Chunks.Streaming purrChunksStreaming`);
        if (needs.behaviorAgent) params.push("mut BehaviorTrees.Agent purrAgent");
        for (const bt of [...needs.behaviorTrees].sort((a, b) => a.holder < b.holder ? -1 : 1)) {
            params.push(`${bt.holder} ${bt.param}`);
        }
        if (needs.physics) params.push(`${needs.physics === 2 ? "mut " : ""}Physics purrPhysics`);
        for (const s of sortedStatics(needs)) params.push(`${needs.statics.get(s) === 2 ? "mut " : ""}${s.staticsName} purr${s.name}Statics`);
        needs.appendQueries(params, "parameters");
        if (needs.world) params.push(`${needs.world === 2 ? "mut " : ""}World purrWorld`);
        for (const p of method.params) {
            // A component of the entity's, which super.drive(body) hands on: one that is a part goes as its own entity
            const type = !p.component ? purrType(p.type)
                : p.part ? (p.type.k === "physicsComp" ? `Entity<${purrType(p.type)}>` : purrType(p.type))
                : `${needs.paramAccess.get(p.name) === 2 ? "mut " : ""}${asked(p)}`;
            params.push(`${type} ${name(p.name)}`);
        }
        out.blank();
        if (variant.form === "base") {
            out.line(0, `/// ${cls.name}.${method.name} as a function, for super.${method.name}() in an override` +
                (variant.view === cls ? "" : `, run for ${variant.view.name}`), method.node.name);
        } else if (variant.view !== cls) {
            out.line(0, `/// ${cls.name}.${method.name}, run for ${variant.view.name}: its calls on this run ` +
                `${variant.view.name}'s overrides`, method.node.name);
        } else {
            out.doc(0, method.doc, method.node);
        }
        out.line(0, `${method.isAsync ? "async " : ""}${purrType(method.returns)} ${variant.purr}(${params.join(", ")})`, method.node.name);
        out.line(0, "{", null);
        out.append(body);
        out.line(0, "}", null);
    }

    /**
     * A `@worker`: a worker another program starts (notes/language/embed-workers.md), which the page's binding does
     * with the values its call is given. Its body is simulated code that has only its parameters.
     */
    private worker(method: SimMethod): void {
        const body = new Out();
        const called: Variant[] = [];
        const code = this.code(method, body, this.problems, { view: method.owner, form: "function" }, true, called);
        const ok = code.body(1);
        this.workerReach(method, called);
        if (!ok) return;
        const out = this.out;
        out.blank();
        out.doc(0, method.doc, method.node);
        const native = method.kind === "native";
        out.line(0, native ? "[Native]" : "[Embed]", method.node.name);
        out.line(0, `${native ? "" : "local worker "}${purrType(method.returns)} ${method.purr}(` +
            method.params.map(p => `${native && p.type.k === "list" ? "mut " : ""}${purrType(p.type)} ${code.purrName(p.name)}`).join(", ") + ")", method.node.name);
        out.line(0, "{", null);
        out.append(body);
        out.line(0, "}", null);
    }

    /**
     * What a worker calls is held to the worker's rules, at its own lines: each method it reaches is lowered once more
     * as a worker's, for what that says alone (its other problems are said where it is written).
     */
    private workerReach(worker: SimMethod, called: Variant[]): void {
        for (let next = called.shift(); next; next = called.shift()) {
            if (this.workerChecked.has(next.key)) continue;
            this.workerChecked.add(next.key);
            const problems: Problem[] = [];
            this.code(next.method, new Out(), problems, { ...this.compileOf(next), worker }, false, called).body(1);
            for (const p of problems) if (p.code === "PTS0013") this.problems.push(p);
        }
    }

    /**
     * A call through a reference whose classes under it run other bodies: tests the entity's class, deepest first,
     * and runs that class's body in an Edit of the components it changes; the last case untested.
     */
    private anyFunction(dispatch: Dispatch): void {
        this.written.add(dispatch.key);
        const method = this.tree.method(dispatch.name, dispatch.on)!;
        const { needs } = anyNeeds(dispatch, this.helperNeeds);
        const origin = method.node.name;
        const out = this.out;
        const on = dispatch.on;
        const target = (cls: SimClass) => cls === on ? "purrTarget" : `Entity<${cls.name}>(purrTarget)`;
        const values = method.params.map(p => purrLocal(p.name, this.classes.all));
        const params = [`Entity<${on.name}> purrTarget`];
        if (needs.time) params.push("Time purrTime");
        if (needs.viewTime) params.push("ViewTime purrViewTime");
        if (needs.matchTime) params.push(`${needs.matchTime === 2 ? "mut " : ""}PurrMatchTime purrMatchTime`);
        if (needs.physics) params.push(`${needs.physics === 2 ? "mut " : ""}Physics purrPhysics`);
        for (const s of sortedStatics(needs)) params.push(`${needs.statics.get(s) === 2 ? "mut " : ""}${s.staticsName} purr${s.name}Statics`);
        needs.appendQueries(params, "parameters");
        params.push(`${needs.world === 2 ? "mut " : ""}World purrWorld`);
        method.params.forEach((p, i) => params.push(`${purrType(p.type)} ${values[i]}`));
        out.blank();
        out.line(0, `/// ${on.name}.${dispatch.name} called through a reference: the body that runs for the entity's class`, origin);
        out.line(0, `${purrType(method.returns)} ${dispatch.purr}(${params.join(", ")})`, origin);
        out.line(0, "{", null);
        dispatch.cases.forEach((c, i) => {
            const last = i === dispatch.cases.length - 1;
            const v = c.variant;
            if (!this.written.has(v.key)) this.pending.push(v);
            const n = this.helperNeeds.get(v.key) ?? new Needs();
            const owner = v.method.owner;
            const indent = last ? 1 : 2;
            if (!last) {
                out.line(1, `if (purrWorld.Has<${c.cls.name}>(purrTarget))`, origin);
                out.line(1, "{", null);
            }
            const edits: string[] = [];
            const passed: string[] = [];
            const component = (name: string, access: number, entity: string) => {
                if (access === 1) return `purrWorld.Get<${name}>(${entity})`;
                const edit = `purrEdit${edits.length + 1}`;
                edits.push(`purrWorld.Edit<${name}>(${entity}, ${edit})`);
                return edit;
            };
            for (const [cls, access] of componentsOf(n, owner)) passed.push(component(cls.name, access, target(cls)));
            if (n.transform) passed.push(component("Transform", n.transform, "purrTarget"));
            if (n.body) passed.push(component("Body", n.body, "purrTarget"));
            if (n.capsule) passed.push(component("Capsule", n.capsule, "purrTarget"));
            if (n.entity) passed.push(target(owner));
            if (n.time) passed.push("purrTime");
            if (n.viewTime) passed.push("purrViewTime");
            if (n.matchTime) passed.push("purrMatchTime");
            if (n.physics) passed.push("purrPhysics");
            for (const s of sortedStatics(n)) passed.push(`purr${s.name}Statics`);
            n.appendQueries(passed, "arguments");
            if (n.world) passed.push("purrWorld");
            const call = `${v.purr}(${[...passed, ...values].join(", ")})`;
            if (edits.length) {
                out.line(indent, edits.join(", "), origin);
                out.line(indent, "{", null);
                out.line(indent + 1, `${call};`, origin);
                out.line(indent, "}", null);
            } else {
                out.line(indent, method.returns.k === "void" ? `${call};` : `return ${call};`, origin);
            }
            if (!last) {
                if (method.returns.k === "void") out.line(2, "return;", origin);
                out.line(1, "}", null);
            }
        });
        out.line(0, "}", null);
    }

    /**
     * A command, an event's handler or a tick's system: for an entry a class under overrides, or whose calls on `this`
     * resolve otherwise for classes under it, one region's (`region`), with those it isn't for left out.
     */
    private entry(method: SimMethod, region: Region | null): void {
        if (method.kind === "command" && this.commandOverridden(method)) return;
        const body = new Out();
        const code = this.code(method, body, this.problems, { view: region?.root ?? method.owner, form: "entry" });
        if (!code.body(1)) return;
        this.keepShown(code);
        const needs = code.needs;
        const cls = method.owner;
        const out = this.out;
        const params: string[] = [];
        const name = (n: string) => code.purrName(n);
        for (const p of method.params) if (p.type.k === "input") params.push(`${purrType(p.type)} ${name(p.name)}`);
        if (method.eventChunk) {
            const chunkParam = method.params.find(p => p.type.k === "chunk");
            params.push(chunkParam ? `Chunks.Chunk ${name(chunkParam.name)}` : "with Chunks.Chunk");
        } else if (!method.isStatic) {
            params.push(needs.self === 2 ? `mut ${cls.name} purrSelf` : needs.self ? `${cls.name} purrSelf` : `with ${cls.name}`);
            for (const [c, access] of componentsOf(needs, cls)) {
                if (c !== cls) params.push(`${access === 2 ? "mut " : ""}${c.name} ${componentName(c, cls)}`);
            }
            if (needs.transform) params.push(`${needs.transform === 2 ? "mut " : ""}Transform purrTransform`);
        } else if (method.event === "Started") {
            params.push("with Main");
        }
        if (needs.body) params.push(`${needs.body === 2 ? "mut " : ""}Body purrBody`);
        if (needs.capsule) params.push(`${needs.capsule === 2 ? "mut " : ""}Capsule purrCapsule`);
        const rowStart = params.length;
        // Sibling / ECS component parameters (`body: Physics3D.Body`, `crate: CrateState`, etc.)
        for (const p of method.params) {
            if (!p.component) continue;
            const compType = asked(p);
            const access = needs.paramAccess.get(p.name) ?? 0;
            if (access === 2) params.push(`mut ${compType} ${name(p.name)}`);
            else if (access === 1) params.push(`${compType} ${name(p.name)}`);
            else params.push(`with ${compType}`);
        }
        const rowEnd = params.length;
        if (needs.time) params.push("Time purrTime");
        if (needs.viewTime) params.push("ViewTime purrViewTime");
        if (needs.matchTime) params.push(`${needs.matchTime === 2 ? "mut " : ""}PurrMatchTime purrMatchTime`);
        if (needs.chunksStreaming) params.push(`${needs.chunksStreaming === 2 ? "mut " : ""}Chunks.Streaming purrChunksStreaming`);
        if (needs.behaviorAgent) params.push("mut BehaviorTrees.Agent purrAgent");
        for (const bt of [...needs.behaviorTrees].sort((a, b) => a.holder < b.holder ? -1 : 1)) {
            params.push(`${bt.holder} ${bt.param}`);
        }
        if (needs.physics) params.push(`${needs.physics === 2 ? "mut " : ""}Physics purrPhysics`);
        for (const s of sortedStatics(needs)) params.push(`${needs.statics.get(s) === 2 ? "mut " : ""}${s.staticsName} purr${s.name}Statics`);
        needs.appendQueries(params, "parameters");
        if (needs.world) params.push(`${needs.world === 2 ? "mut " : ""}World purrWorld`);
        if (region) {
            // The classes it runs for: its region's, not those under it that run another body
            if (region.root !== cls && !needs.components.has(region.root)) params.push(`with ${region.root.name}`);
            for (const w of region.without) params.push(`without ${w.name}`);
        }
        const purr = region?.purr ?? method.purr;
        out.blank();
        out.doc(0, method.doc, method.node);
        if (method.kind === "simulate") this.refineLates();
        const left = this.lateLeft.get(purr);
        const after = this.ordered(method.after, purr).filter(n => !left?.has(n)), before = this.ordered(method.before, purr);
        if (method.kind === "simulate") {
            this.tickNeedsOf.set(purr, needs);
            // Before the physics step where it changes a body or asks the physics, and on its side of the animator's
            // step, whatever else orders it, but where its order puts it on the other side (notes/three/order.md)
            if (this.classes.physics && changesPhysics(method, needs) && !before.includes(PHYSICS_STEP)
                && !this.afterTheStep(purr, new Set())) {
                before.push(PHYSICS_STEP);
            }
            const anim = animatorAccess(method, needs);
            if (anim === 2 && !this.afterTheAnimator(purr, new Set())) before.push(ANIMATOR_STEP);
            else if (anim === 1 && !this.beforeTheAnimator(purr, new Set())) after.push(ANIMATOR_STEP);
        }
        if (method.kind === "simulate" && needs.matchTime && !after.includes("PurrMatchTimeTicks")) {
            after.unshift("PurrMatchTimeTicks");
        }
        const order = [...after.length ? [`After(${after.join(", ")})`] : [],
                       ...before.length ? [`Before(${before.join(", ")})`] : []];
        if (method.isStatic && rowEnd > rowStart && (method.event === "PlayerJoined" ||
            method.event === "PlayerLeft" || method.changedField?.isStatic)) {
            // A match-wide event has no target. Call the body once per row so a return exits just that call.
            if (method.isAsync) {
                this.problems.push(problemAt("PTS0004", method.node.name,
                    "A match event cannot await between entities. Send each entity its own event."));
                return;
            }
            const rows: string[] = [], edits: string[] = [], args: string[] = [], taken: string[] = [];
            const values = method.params.filter(p => !p.component);
            const eventName = method.changedField ? "purrChange" : values.length ? name(values[0]!.name) : "";
            for (const [i, p] of values.entries()) {
                taken.push(`${purrType(p.type)} ${name(p.name)}`);
                args.push(method.changedField ? i === 0 && values.length === 2 ? "purrChange.old" : "purrChange.value" : eventName);
            }
            for (const p of method.params) {
                if (!p.component) continue;
                const type = asked(p);
                const access = needs.paramAccess.get(p.name) ?? 0;
                const id = name(p.name);
                rows.push(access === 1 ? `${type} ${id}` : `with ${type}`);
                if (!access) continue;
                taken.push(`${access === 2 ? "mut " : ""}${type} ${id}`);
                if (access === 2) edits.push(`purrWorld.Edit<${type}>(purrRow.entity, ${id})`);
                args.push(access === 1 ? `purrRow.${id}` : id);
            }
            params.splice(rowStart, rowEnd - rowStart);
            for (const param of params) {
                taken.push(param);
                args.push(param.slice(param.lastIndexOf(" ") + 1));
            }
            if (edits.length) {
                if (!needs.world) params.push("mut World purrWorld");
                else if (needs.world === 1) params[params.indexOf("World purrWorld")] = "mut World purrWorld";
            }
            const helper = `${purr}_Each`;
            out.line(0, `void ${helper}(${taken.join(", ")})`, method.node.name);
            out.line(0, "{", null);
            out.append(body);
            out.line(0, "}", null);
            out.blank();
            if (order.length) out.line(0, `[${order.join(", ")}]`, method.node.name);
            params.unshift(`query (${rows.join(", ")}) purrMatches`);
            out.line(0, `event(${method.event}${eventName ? " " + eventName : ""}) ${purr}(${params.join(", ")})`, method.node.name);
            out.line(0, "{", null);
            out.line(1, "foreach (var purrRow in purrMatches)", null);
            edits.forEach((edit, i) => { out.line(2 + i, edit, null); out.line(2 + i, "{", null); });
            out.line(2 + edits.length, `${helper}(${args.join(", ")});`, null);
            for (let i = edits.length - 1; i >= 0; i--) out.line(2 + i, "}", null);
            out.line(0, "}", null);
            return;
        }
        if (method.secret) order.push("Secret");
        if (order.length) out.line(0, `[${order.join(", ")}]`, method.node.name);
        if (method.kind === "simulate") {
            out.line(0, `system ${purr}(${params.join(", ")})`, method.node.name);
        } else if (method.kind === "on") {
            const event = method.event === "Started" ? "EarlySpawned" : method.event!;
            if (method.changedField) {
                out.line(0, `${method.isAsync ? "async " : ""}event(${event} purrChange) ${purr}(${params.join(", ")})`,
                         method.node.name);
            } else {
                const param = method.params.find(p => p.type.k === "event");
                out.line(0, `${method.isAsync ? "async " : ""}event(${event}${param ? ` ${name(param.name)}` : ""}) ${purr}(${params.join(", ")})`,
                         method.node.name);
            }
        } else {
            const values = method.params.filter(p => !p.component).map(p => `${purrType(p.type)} ${name(p.name)}`);
            if (method.withOwnership) params.push("with ownership");
            if (method.sender) params.push(`PlayerID ${name(method.sender.name)}`);
            out.line(0, `${method.dev ? "dev " : ""}command(${values.join(", ")}) ${purr}(${params.join(", ")})`, method.node.name);
        }
        out.line(0, "{", null);
        out.append(body);
        out.line(0, "}", null);
    }

    /** A command is one for every class under its own: one that calls what a class under overrides is refused. */
    private commandOverridden(method: SimMethod): boolean {
        const own = this.tree.reach(method, method.owner);
        for (const cls of this.tree.subtree(method.owner)) {
            for (const [called, body] of this.tree.reach(method, cls)) {
                if (own.get(called) === body) continue;
                this.problems.push(problemAt("PTS0004", method.node.name, `Command ${method.name} calls ${called}, which ${body.owner.name} overrides. Send an event and override its @on method.`));
                return true;
            }
        }
        return false;
    }

    private writeBehaviorTrees(): void {
        const out = this.out;
        for (const cls of this.classes.all) {
            const usedTrees = cls.behaviorTrees.filter(b => b.used);
            if (usedTrees.length > 1) {
                for (const extra of usedTrees.slice(1)) {
                    this.problems.push(problemAt(
                        "PTS0002",
                        extra.node.name,
                        `${cls.name} can only run one BehaviorTree. Combine ${usedTrees[0]!.name} and ${extra.name}, ` +
                        "for example with BehaviorTree.sequence.",
                    ));
                }
            }
            for (const bt of cls.behaviorTrees) {
                if (!bt.used) continue;
                const origin = bt.node.name;
                out.blank();
                out.line(0, `singleton ${bt.holder}`, origin);
                out.line(0, "{", null);
                out.line(1, "BehaviorTrees.Tree tree;", origin);
                out.line(0, "}", null);
                out.blank();
                out.line(0, `event(EarlySpawned) ${bt.holder}_Init(with Main, mut ${bt.holder} holder)`, origin);
                out.line(0, "{", null);
                for (const op of bt.buildOps) out.line(1, op, origin);
                out.line(0, "}", null);

                const u = new Needs();
                for (const leaf of bt.leaves) {
                    const v = this.tree.variant(leaf, bt.owner, "function");
                    const ln = this.helperNeeds.get(v.key);
                    if (ln) mergeNeeds(u, ln);
                }
                const params: string[] = ["mut BehaviorTrees.Agent purrAgent", `${bt.holder} holder`, "Time purrTime"];
                for (const [c, access] of componentsOf(u, bt.owner)) {
                    params.push(`${access === 2 ? "mut " : ""}${c.name} ${componentName(c, bt.owner)}`);
                }
                if (u.transform) params.push(`${u.transform === 2 ? "mut " : ""}Transform purrTransform`);
                if (u.body) params.push(`${u.body === 2 ? "mut " : ""}Body purrBody`);
                if (u.capsule) params.push(`${u.capsule === 2 ? "mut " : ""}Capsule purrCapsule`);
                if (u.entity) params.push(`Entity<${bt.owner.name}> purrEntity`);
                if (u.viewTime) params.push("ViewTime purrViewTime");
                if (u.matchTime) params.push(`${u.matchTime === 2 ? "mut " : ""}PurrMatchTime purrMatchTime`);
                if (u.chunksStreaming) params.push(`${u.chunksStreaming === 2 ? "mut " : ""}Chunks.Streaming purrChunksStreaming`);
                if (u.physics) params.push(`${u.physics === 2 ? "mut " : ""}Physics purrPhysics`);
                for (const s of sortedStatics(u)) params.push(`${u.statics.get(s) === 2 ? "mut " : ""}${s.staticsName} purr${s.name}Statics`);
                u.appendQueries(params, "parameters");
                if (u.world) params.push(`${u.world === 2 ? "mut " : ""}World purrWorld`);

                out.blank();
                out.line(0, `BehaviorTrees.Status ${bt.run}(${params.join(", ")})`, origin);
                out.line(0, "{", null);
                out.line(1, "while (purrAgent.Next(holder.tree, purrTime.tick, out var purrLeaf))", origin);
                out.line(1, "{", null);
                out.line(2, "BehaviorTrees.Status purrStatus = purrLeaf switch", origin);
                out.line(2, "{", null);
                bt.leaves.forEach((leaf, i) => {
                    const v = this.tree.variant(leaf, bt.owner, "function");
                    const ln = this.helperNeeds.get(v.key) ?? new Needs();
                    const args: string[] = [];
                    for (const [c] of componentsOf(ln, bt.owner)) args.push(componentName(c, bt.owner));
                    if (ln.transform) args.push("purrTransform");
                    if (ln.body) args.push("purrBody");
                    if (ln.capsule) args.push("purrCapsule");
                    if (ln.entity) args.push("purrEntity");
                    if (ln.time) args.push("purrTime");
                    if (ln.viewTime) args.push("purrViewTime");
                    if (ln.matchTime) args.push("purrMatchTime");
                    if (ln.chunksStreaming) args.push("purrChunksStreaming");
                    if (ln.physics) args.push("purrPhysics");
                    for (const s of sortedStatics(ln)) args.push(`purr${s.name}Statics`);
                    ln.appendQueries(args, "arguments");
                    if (ln.world) args.push("purrWorld");
                    out.line(3, `${i} => ${v.purr}(${args.join(", ")}),`, origin);
                });
                out.line(3, "_ => BehaviorTrees.Status.Failure", origin);
                out.line(2, "};", null);
                out.line(2, "purrAgent.Report(holder.tree, purrStatus);", origin);
                out.line(1, "}", null);
                out.line(1, "return purrAgent.last;", origin);
                out.line(0, "}", null);
            }
        }
    }

    /**
     * Each state machine run in the match: `<Class>_<name>_Which`, the state's place in its table, and `<Class>_<name>_Run`,
     * which enters a state set since the last run (the old state's exit, the new one's enter) and runs the state's
     * simulate (notes/state-machines.md)
     */
    private writeStateMachines(): void {
        const out = this.out;
        for (const cls of this.classes.all) {
            for (const sm of cls.stateMachines) {
                if (!sm.used && sm.touched) {
                    this.problems.push(problemAt("PTS0004", sm.node.name, `${sm.name} is restarted or read but never run, so its states ` +
                        `never run. Call ${cls.name}.${sm.name}.run(this) from a @simulate method of ${cls.name}.`));
                }
                if (!sm.used) continue;
                const origin = sm.node.name;
                out.blank();
                out.line(0, `int ${sm.which}(${sm.enumName} purrState)`, origin);
                out.line(0, "{", null);
                sm.states.forEach((s, i) => out.line(1, `if (purrState == ${sm.enumName}.${s.member}) return ${i};`, origin));
                out.line(1, "return -1;", origin);
                out.line(0, "}", null);

                const methodNeeds = (m: SimMethod) => this.helperNeeds.get(this.tree.variant(m, cls, "function").key) ?? new Needs();
                const u = new Needs();
                for (const s of sm.states) for (const m of [s.enter, s.simulate, s.exit]) if (m) mergeNeeds(u, methodNeeds(m));
                u.self = 2;
                u.time = true;
                const call = (m: SimMethod) => `${this.tree.variant(m, cls, "function").purr}(${neededArgs(methodNeeds(m), cls).join(", ")})`;
                const exits = sm.states.some(s => s.exit);
                out.blank();
                out.line(0, `void ${sm.run}(${neededParams(u, cls).join(", ")})`, origin);
                out.line(0, "{", null);
                out.line(1, `if (purrSelf.${sm.machine}.Change(${sm.which}(purrSelf.${sm.field}), purrTime.tick, ${exits ? "out var purrFrom" : "out _"}))`, origin);
                out.line(1, "{", null);
                sm.states.forEach((s, i) => { if (s.exit) out.line(2, `if (purrFrom == ${i}) ${call(s.exit)};`, origin); });
                sm.states.forEach((s, i) => { if (s.enter) out.line(2, `if (purrSelf.${sm.machine}.entered == ${i}) ${call(s.enter)};`, origin); });
                out.line(1, "}", null);
                sm.states.forEach((s, i) => { if (s.simulate) out.line(1, `if (purrSelf.${sm.machine}.entered == ${i}) ${call(s.simulate)};`, origin); });
                out.line(0, "}", null);
            }
        }
    }

    /** The member of a wheel that `expr` is or is in (`car.frontLeft.steerAngle`, `wheel.suspensionSpring.spring`). */
    private wheelMemberIn(expr: ts.Expression): string | null {
        if (this.classes.physics !== 3) return null;
        for (let at = expr; ts.isPropertyAccessExpression(at); at = at.expression) {
            const type = this.checker.getNonNullableType(this.checker.getTypeAtLocation(at.expression));
            if (ownName(this.checker, type.getSymbol()) === "Physics3D.WheelCollider") return at.name.text;
        }
        return null;
    }

    /** A view, or a method that hears an event here, is the page's: it reads the match, and doesn't set it. */
    private checkView(method: Pick<SimMethod, "owner" | "params" | "name" | "node" | "eventOf">): void {
        const cls = method.owner;
        const visit = (node: ts.Node): void => {
            if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
                const key = ts.isPropertyAccessExpression(node) ? node.name.text
                    : ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined;
                if (key && MATCH_CLOCKS.has(key)
                    && ownName(this.checker, this.checker.getSymbolAtLocation(node.expression)) === "Match") {
                    const fix = method.eventOf ? "include it in the event when you send it" : "store it in a simulated field";
                    this.problems.push(problemAt("PTS0007", node,
                        `Match.${key} only works in simulated code. Use it in @simulate. To show its value, ${fix}.`));
                }
            }
            if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
                && ["run", "restart", "ticksIn"].includes(node.expression.name.text)
                && ownName(this.checker, this.checker.getTypeAtLocation(node.expression.expression).getSymbol()) === "StateMachine") {
                const what = node.expression.name.text;
                this.problems.push(problemAt("PTS0007", node, what === "ticksIn"
                    ? `${method.name} can't read ticksIn: only the match keeps it. Copy it to a field in @simulate, and read the field here.`
                    : `${what} changes the state in the match, which ${method.name} can't change. Call it in @simulate.`));
            }
            const write = ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment
                && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment ? node.left
                : (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node))
                    && (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)
                    ? node.operand : undefined;
            const expr = write ?? (ts.isCallExpression(node) ? node.expression : undefined);
            const wheel = expr && this.wheelMemberIn(expr);
            if (wheel) {
                // Reached from a parameter, an object of the page's or a variable: a wheel is the match's wherever it is
                if (write) {
                    this.problems.push(problemAt("PTS0009", node,
                        `${wheel} is read-only here. Change it in @simulate or store a @local value.`));
                } else if (WHEEL_CHANGES.has(wheel)) {
                    this.problems.push(problemAt("PTS0007", node, `Call ${wheel} in @simulate: it changes the wheel, which is the match's.`));
                }
            } else if (expr && ts.isPropertyAccessExpression(expr)) {
                let access = expr;
                while (ts.isPropertyAccessExpression(access.expression)) access = access.expression;
                const base = access.expression;
                const param = method.params.find(p => p.component && ts.isIdentifier(base) && p.name === base.text);
                const owner = base.kind === ts.SyntaxKind.ThisKeyword ? cls : param?.type.k === "entity" ? param.type.of : null;
                const field = access.name.text;
                if (write && (owner ? this.tree.field(field, owner) || ["position", "rotation", "localPosition", "localRotation", "localScale"].includes(field) : param)) {
                    this.problems.push(problemAt("PTS0009", node,
                        `${field} is read-only here. Change it in @simulate or store a @local value.`));
                }
                if (!write && owner) {
                    const called = this.tree.method(field, owner);
                    if ((called && !["view", "local", "viewCall", "command", "worker", "native"].includes(called.kind))
                        || ["giveOwnership", "removeOwnership", "snap"].includes(field)) {
                        this.problems.push(problemAt("PTS0007", node, `Call ${field} in @simulate. Read its result in ${method.name}.`));
                    }
                }
            }
            node.forEachChild(visit);
        };
        if (method.node.body) visit(method.node.body);
    }
}

/** What the bundle keeps of a class: its views and @local fields; the rest is the match's. */
function bindingOf(cls: SimClass, all: readonly SimClass[], shown: readonly Shown[], classes: Classes): Binding {
    const file = cls.file;
    const blank: { start: number; end: number }[] = [];
    const whole = (node: ts.Node) => blank.push({ start: node.getStart(file), end: node.end });
    const components = (m: SimMethod): Asked[] => m.params.filter(p => p.component).map(p => {
        const of = p.type.k === "physicsComp" ? `Box${p.type.dim}D.${p.type.purr}` : p.type.k === "wheel" ? WHEEL_COMPONENT : asked(p);
        return p.part ? { part: p.part, of } : of;
    });
    const withViews = new Set(shown.map(s => s.in.node));
    for (const member of cls.node.members) {
        const decorators = ts.canHaveDecorators(member) ? ts.getDecorators(member) ?? [] : [];
        const name = member.name && ts.isIdentifier(member.name) ? member.name.text : "";
        if (cls.nativeOnly && !cls.methods.some(m => m.node === member && (m.kind === "native" || m.kind === "worker"))) continue;
        if (cls.kind === "input") { // The page makes one for sim.setInput: its fields stay, and its sample is the match's
            if (ts.isPropertyDeclaration(member)) decorators.forEach(whole);
            else whole(member);
        } else if (ts.isPropertyDeclaration(member)) {
            const isStaticSim = cls.statics.some(f => f.name === name);
            if (cls.locals.includes(name) || isStaticSim) decorators.forEach(whole);
            else whole(member);
        } else if (ts.isMethodDeclaration(member)) {
            if (classes.localCommands.has(member)) continue;
            const method = cls.methods.find(m => m.node === member);
            if (method?.kind === "view" || method?.kind === "local" || method?.kind === "viewCall") decorators.forEach(whole);
            else if (!withViews.has(member)) whole(member); // One with Views is made into the Views' methods
        }
    }
    return {
        name: cls.name,
        kind: cls.kind,
        locals: [],
        end: cls.node.end,
        blank,
        fields: Object.fromEntries(cls.fields.map(f => [f.name, f.purr])),
        staticFields: Object.fromEntries(cls.statics.map(f => [f.name, f.purr])),
        commands: cls.methods.filter(m => m.kind === "command").map(m => ({
            name: m.name, purr: m.purr, ...(m.dev ? { dev: true } : {}),
            values: Object.fromEntries(m.params.filter(p => !p.component).map(p => [p.name, purrLocal(p.name, all)])),
        })),
        // Its own views and those above it: an object of the class runs each, an override in its place
        views: [...new Set([cls, ...ancestors(cls)].flatMap(c => c.methods.filter(m => m.kind === "view" && !m.isStatic).map(m => m.name)))],
        staticViews: cls.methods.filter(m => m.kind === "view" && m.isStatic).map(m => ({
            method: m.name, components: components(m), ...(m.isAsync ? { waits: true as const } : {}),
        })),
        waits: cls.methods.filter(m => m.kind === "view" && !m.isStatic && m.isAsync).map(m => m.name),
        ...(cls.nativeOnly ? { nativeOnly: true } : {}),
        natives: cls.methods.filter(m => m.kind === "native").map(m => ({
            method: m.name, name: m.purr, args: m.params.map(p => purrType(p.type)), result: purrType(m.returns)
        })),
        workers: cls.methods.filter(m => m.kind === "worker").map(m => ({
            method: m.name, worker: m.purr, values: Object.fromEntries(m.params.map(p => [p.name, purrLocal(p.name, all)])),
            ...(m.priority === "urgent" || m.priority === "background" ? { priority: m.priority } : {}),
        })),
        heard: cls.methods.filter(m => m.kind === "local").map(m => ({
            event: m.event!, method: m.name, isStatic: m.isStatic, verified: m.verified,
            ...(m.params.some(p => p.component) ? { components: components(m), eventParam: m.params.some(p => p.type.k === "event") } : {}),
            ...(m.changedField ? { changedParams: m.changedField.paramCount } : {}),
        })),
        shown: shown.map(s => ({
            event: s.event, method: s.method, isStatic: s.in.isStatic, verified: s.verified,
            in: { start: s.in.node.getStart(file), end: s.in.node.end },
            arrow: { start: s.arrow.getStart(file), end: s.arrow.end },
            reads: s.reads,
        })),
        // Its own @viewCall methods (one a class under it overrides is still this class's: the object's is played)
        called: cls.methods.filter(m => m.kind === "viewCall" && viewCallRoot(m) === m).map(m => ({
            event: viewCallEvent(m).event, method: m.name, isStatic: m.isStatic, verified: m.verified, args: m.params.length,
        })),
    };
}

function entityBindingOf(ent: SimEntity): Binding {
    const slots = ent.slots.map(s => s.kind === "simulated"
        ? { key: s.key, kind: "simulated" as const, simulated: s.cls.name }
        : s.kind === "animator"
            ? { key: s.key, kind: "component" as const, componentName: "Animator.Animated" }
            : {
                key: s.key, kind: "component" as const, componentName: s.schemaName, ...(s.part ? { part: s.part.kept } : {}),
            });
    const entityViews = ent.slots
        .filter((s): s is Extract<typeof s, { kind: "simulated" }> => s.kind === "simulated")
        .map(s => ({
            simulated: s.cls.name,
            names: [...new Set([s.cls, ...ancestors(s.cls)].flatMap(c => c.methods.filter(m => m.kind === "view" && !m.isStatic).map(m => m.name)))],
        }))
        .filter(v => v.names.length > 0);
    return {
        name: ent.name,
        kind: "entity",
        end: ent.statement.end,
        blank: [],
        called: [],
        fields: {},
        staticFields: {},
        commands: [],
        views: [], staticViews: [], waits: [], workers: [],
        heard: [],
        shown: [],
        slots,
        entityViews,
    };
}

function ancestors(cls: SimClass): SimClass[] {
    const out: SimClass[] = [];
    for (let at = cls.base; at; at = at.base) out.push(at);
    return out;
}

/** A function of `owner`'s parameters for what `needs` reaches, in the order Code.handed passes them. */
function neededParams(needs: Needs, owner: SimClass): string[] {
    const params: string[] = [];
    for (const [c, access] of componentsOf(needs, owner)) params.push(`${access === 2 ? "mut " : ""}${c.name} ${componentName(c, owner)}`);
    if (needs.transform) params.push(`${needs.transform === 2 ? "mut " : ""}Transform purrTransform`);
    if (needs.body) params.push(`${needs.body === 2 ? "mut " : ""}Body purrBody`);
    if (needs.capsule) params.push(`${needs.capsule === 2 ? "mut " : ""}Capsule purrCapsule`);
    if (needs.entity) params.push(`Entity<${owner.name}> purrEntity`);
    if (needs.time) params.push("Time purrTime");
    if (needs.viewTime) params.push("ViewTime purrViewTime");
    if (needs.matchTime) params.push(`${needs.matchTime === 2 ? "mut " : ""}PurrMatchTime purrMatchTime`);
    if (needs.chunksStreaming) params.push(`${needs.chunksStreaming === 2 ? "mut " : ""}Chunks.Streaming purrChunksStreaming`);
    if (needs.behaviorAgent) params.push("mut BehaviorTrees.Agent purrAgent");
    for (const bt of [...needs.behaviorTrees].sort((a, b) => a.holder < b.holder ? -1 : 1)) params.push(`${bt.holder} ${bt.param}`);
    if (needs.physics) params.push(`${needs.physics === 2 ? "mut " : ""}Physics purrPhysics`);
    for (const s of sortedStatics(needs)) params.push(`${needs.statics.get(s) === 2 ? "mut " : ""}${s.staticsName} purr${s.name}Statics`);
    needs.appendQueries(params, "parameters");
    if (needs.world) params.push(`${needs.world === 2 ? "mut " : ""}World purrWorld`);
    return params;
}

/** The arguments a function of `owner`'s with neededParams(needs, owner) is called with, from one that has them all. */
function neededArgs(needs: Needs, owner: SimClass): string[] {
    const args: string[] = [];
    for (const [c] of componentsOf(needs, owner)) args.push(componentName(c, owner));
    if (needs.transform) args.push("purrTransform");
    if (needs.body) args.push("purrBody");
    if (needs.capsule) args.push("purrCapsule");
    if (needs.entity) args.push("purrEntity");
    if (needs.time) args.push("purrTime");
    if (needs.viewTime) args.push("purrViewTime");
    if (needs.matchTime) args.push("purrMatchTime");
    if (needs.chunksStreaming) args.push("purrChunksStreaming");
    if (needs.behaviorAgent) args.push("purrAgent");
    for (const bt of [...needs.behaviorTrees].sort((a, b) => a.holder < b.holder ? -1 : 1)) args.push(bt.param);
    if (needs.physics) args.push("purrPhysics");
    for (const s of sortedStatics(needs)) args.push(`purr${s.name}Statics`);
    needs.appendQueries(args, "arguments");
    if (needs.world) args.push("purrWorld");
    return args;
}
