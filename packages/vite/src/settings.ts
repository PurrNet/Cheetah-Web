import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin, PluginOption } from "vite";
import type { PurrOptions } from "./index.js";
import ts from "@typescript/typescript6";
import { originOf, type Origin } from "./lower/out.js";
import type { Settings } from "./lower/index.js";

/** Read the plugin as vite build would, including nested lists and promises of plugins. */
export async function configuredOptions(root: string): Promise<{ options: PurrOptions; file?: string }> {
    const { loadConfigFromFile } = await import("vite");
    const loaded = await loadConfigFromFile({ command: "build", mode: "production" }, undefined, root);
    if (!loaded) return { options: {} };
    for (const plugin of await pluginsOf(loaded.config.plugins)) {
        if (plugin.name === "@purrnet/vite") return {
            options: (plugin.api as { options?: PurrOptions } | undefined)?.options ?? {},
            file: loaded.path,
        };
    }
    return { options: {} };
}

async function pluginsOf(option: PluginOption): Promise<Plugin[]> {
    const plugin = await option;
    if (Array.isArray(plugin)) return (await Promise.all(plugin.map(pluginsOf))).flat();
    return plugin ? [plugin as Plugin] : [];
}

/** Only inspect the config on a compiler diagnostic. A computed setup can have no unique source. */
export function settingOrigin(file: string | false | undefined, purr: string, line: number, overrides?: Partial<Settings>): Origin | undefined {
    if (!file) return;
    const key = /^\s*(title|tickRate|maxPlayers|maxRewind|hostMigration) = /.exec(purr.split("\n", line)[line - 1] ?? "")?.[1];
    if (!key || overrides?.[key as keyof Settings] !== undefined) return;
    let text: string;
    try { text = readFileSync(file, "utf8"); } catch { return; }
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const names = new Set<string>();
    for (const stmt of source.statements) {
        if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier) &&
            stmt.moduleSpecifier.text === "@purrnet/vite" && stmt.importClause?.name) {
            names.add(stmt.importClause.name.text);
        }
    }
    const calls: ts.CallExpression[] = [];
    function visit(node: ts.Node): void {
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && names.has(node.expression.text)) calls.push(node);
        ts.forEachChild(node, visit);
    }
    visit(source);
    if (calls.length !== 1) return;
    const arg = calls[0]!.arguments[0];
    if (!arg || !ts.isObjectLiteralExpression(arg)) return;
    // A later spread or computed property could replace the value.
    for (let i = arg.properties.length - 1; i >= 0; i--) {
        const prop = arg.properties[i]!;
        if (!prop.name || ts.isComputedPropertyName(prop.name)) return;
        if ((ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) && prop.name.text === key) return originOf(prop.name);
    }
}

/** Only settings shared by the browser and server belong in the simulation. */
export function simulationSettings(root: string, options: Partial<Settings>, defaults: Partial<Settings> = {}): Settings {
    let title = options.title ?? defaults.title;
    if (title === undefined) {
        try {
            title = String(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).name ?? "");
        } catch {
            title = "";
        }
    }
    const tickRate = options.tickRate ?? defaults.tickRate;
    const maxPlayers = options.maxPlayers ?? defaults.maxPlayers;
    const maxRewind = options.maxRewind ?? defaults.maxRewind;
    const hostMigration = options.hostMigration ?? defaults.hostMigration;
    return {
        title: title || "game",
        ...(tickRate !== undefined ? { tickRate } : {}),
        ...(maxPlayers !== undefined ? { maxPlayers } : {}),
        ...(maxRewind !== undefined ? { maxRewind } : {}),
        ...(hostMigration !== undefined ? { hostMigration } : {}),
    };
}
