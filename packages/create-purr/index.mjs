#!/usr/bin/env node
// npm create purr [folder]: a new Vite + TypeScript + Three.js project with a PurrNet Cheetah game in it
// (notes/three/README.md). The template is template/; the project's package.json is written here, with the versions
// of this release's packages.
//
//   npm create purr@latest my-game
//   cd my-game && npm install && npm run dev
//
// `--packages <folder>` links the packages of a checkout (file:) in place of the released ones: the Cheetah-Web
// checkout's root, or the PurrNet Cheetah repository (its web/ folder, or its root). The project then installs them as
// copies whatever npm command is run in it (.npmrc's install-links): a link would find their own dependencies in the
// checkout, which has none installed.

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
        console.log("npm create purr [folder]: creates a PurrNet Cheetah game (Vite, TypeScript, Three.js)");
        process.exit(0);
    } else if (args[i].startsWith("-")) {
        fail(`unknown option ${args[i]}. Pass a folder name, like \`npm create purr my-game\`.`);
    } else if (folder === null) folder = args[i];
    else fail(`pass one folder, not both ${folder} and ${args[i]}`);
}
folder = resolve(folder ?? "purr-game");
const name = basename(folder).toLowerCase().replace(/[^a-z0-9-~._]+/g, "-").replace(/^[-._]+/, "") || "purr-game";
if (existsSync(folder) && readdirSync(folder).length) {
    fail(`${folder} isn't empty. Pick a new folder, like \`npm create purr ${name}-2\`.`);
}
if (packages !== null) {
    // The Cheetah-Web checkout's root and the repository's web/ hold packages/ alike; the repository's root holds web/
    const given = resolve(packages);
    packages = [given, join(given, "web")].find(at => existsSync(join(at, "packages", "three", "package.json"))) ?? null;
    if (packages === null) {
        fail(`--packages takes a checkout's folder of packages: one with packages/three/package.json in it (the ` +
            `Cheetah-Web checkout's root, or web/ of the PurrNet Cheetah repository). ${given} has no ` +
            `packages/three/package.json, nor web/packages/three/package.json.`);
    }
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
        "@purrnet/cheetah": ours("cheetah"),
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

// The checkout's packages as copies, at every npm install in the project (`npm i -D <package>` too): linked, they'd
// look for their own dependencies (magic-string, TypeScript's) in the checkout and not find them
if (packages !== null) writeFileSync(join(folder, ".npmrc"), "install-links=true\n");

const shownFolder = relative(process.cwd(), folder) || ".";
console.log(`Created a PurrNet Cheetah game in ${shownFolder}. To play it:\n\n  cd ${shownFolder}\n  npm install\n  npm run dev\n\n` +
    "The game is in src/runner.ts. The page that shows it is src/main.ts.");

function fail(message) {
    console.error(`create-purr: ${message}`);
    process.exit(1);
}
