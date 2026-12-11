# `create-purr`

Scaffolds a ready-to-run Vite + TypeScript + Three.js multiplayer game project using `@purrnet/simulation`, `@purrnet/three`, and `@purrnet/vite`.

```bash
npm create purr my-game
cd my-game
npm install
npm run dev
```

- `npm run dev` — compiles the simulation to WebAssembly and starts the Vite dev server.
- `npm run build` — builds the simulation + production bundle (`vite build`) and type-checks with `tsc`.

See `node_modules/@purrnet/simulation/README.md` for the full TypeScript simulation guide.
