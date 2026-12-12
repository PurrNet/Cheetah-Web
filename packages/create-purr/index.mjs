#!/usr/bin/env node
// npm create purr [folder]: a new Vite + TypeScript + Three.js project with a PurrNet Framework game in it
// (notes/three/README.md). The template is template/; the project's package.json is written here, with the versions
// of this release's packages.
//
//   npm create purr@latest my-game
//   cd my-game && npm install && npm run dev
//
// `--packages <web folder>` links the packages of a checkout's web/ (file:) in place of the released ones: its tests'.

import { cpSync, existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const own = JSON.parse(readFileSync(join(here, "package.json"), "utf8"));

const args = process.argv.slice(2);
let folder = null;
let packages = null;
for (let i = 0; i < args.length; i++) {
    if (args[i] === "--packages") packages = args[++i];
    else if (args[i] === "--help" || args[i] === "-h") {
        console.log("npm create purr [folder]: a new project with a PurrNet Framework game in it (Vite, TypeScript, Three.js)");
        process.exit(0);
    } else if (args[i].startsWith("-")) {
        fail(`there's no option ${args[i]}: give the new project's folder, like \`npm create purr my-game\``);
    } else if (folder === null) folder = args[i];
    else fail(`give one folder, and was given ${folder} and ${args[i]}`);
}
folder = resolve(folder ?? "purr-game");
const name = basename(folder).toLowerCase().replace(/[^a-z0-9-~._]+/g, "-").replace(/^[-._]+/, "") || "purr-game";
if (existsSync(folder) && readdirSync(folder).length) {
    fail(`${folder} has files in it already: give a folder that's new or empty, like \`npm create purr ${name}-2\``);
}
if (packages !== null && !existsSync(join(packages, "packages", "three", "package.json"))) {
    fail(`--packages names the web/ folder of a PurrNet Framework checkout, and ${resolve(packages)} isn't one`);
}

cpSync(join(here, "template"), folder, { recursive: true });
renameSync(join(folder, "_gitignore"), join(folder, ".gitignore")); // npm leaves a package's .gitignore out
const title = basename(folder);
for (const file of ["index.html"]) {
    const path = join(folder, file);
    writeFileSync(path, readFileSync(path, "utf8").replaceAll("{{title}}", title.replace(/["<>&\\]/g, "")));
}

const ours = package_ => packages !== null
    ? `file:${relative(folder, resolve(packages, "packages", package_)).split("\\").join("/")}`
    : `^${own.version}`;
writeFileSync(join(folder, "package.json"), JSON.stringify({
    name,
    private: true,
    version: "0.0.0",
    type: "module",
    scripts: {
        dev: "vite",
        // vite build builds the game first, which writes src/game: the page's types are checked against it after
        build: "vite build && tsc",
        preview: "vite preview",
    },
    dependencies: {
        "@purrnet/simulation": ours("simulation"),
        "@purrnet/three": ours("three"),
        three: "^0.187.0",
    },
    devDependencies: {
        "@purrnet/vite": ours("vite"),
        "@types/three": "^0.187.0",
        typescript: "^7.0.2",
        vite: "^8.4.0",
    },
}, null, 2) + "\n");

const shownFolder = relative(process.cwd(), folder) || ".";
console.log(`A PurrNet Framework game is in ${shownFolder}. To play it:\n\n  cd ${shownFolder}\n  npm install${packages === null ? "" : " --install-links"}\n  npm run dev\n\n` +
    "The game is src/runner.ts (and the classes beside it that extend Simulated), and the page that shows it src/main.ts.");

function fail(message) {
    console.error(`create-purr: ${message}`);
    process.exit(1);
}
