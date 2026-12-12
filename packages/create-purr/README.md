# `create-purr`

Scaffolds a ready-to-run Vite + TypeScript + Three.js multiplayer game project using `@purrnet/simulation`, `@purrnet/three`, and `@purrnet/vite`.

If npm returns 404 for the scaffold or a PurrNet package, use a framework checkout with Node 24.22.1 or newer 24.x. Set `PURR_COMMAND` to the absolute path of the matching installed `purr` executable with its engine files. Run these commands from the repository root.

```bash
npm --prefix web ci
npm --prefix web run build
node web/packages/create-purr/index.mjs build/my-game --packages web
cd build/my-game
npm install --install-links
npm run build
```

The install flag copies the local packages so the plugin and the game resolve the same Vite types. Use the same flag with `npm ci` when reinstalling from that lockfile.

When all four packages are available from your registry, use the published starter.

```bash
npm create purr my-game
cd my-game
npm install
npm run dev
```

- `npm run dev` — compiles the simulation to WebAssembly and starts the Vite dev server.
- `npm run build` — builds the simulation + production bundle (`vite build`) and type-checks with `tsc`.

See `node_modules/@purrnet/simulation/README.md` for the full TypeScript simulation guide.
