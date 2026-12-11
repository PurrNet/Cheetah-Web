# `@purrnet/vite`

Vite plugin for PurrNet Framework web games. Lowers simulated TypeScript (`Simulated`, `Input`, `MatchEvent`, `@simulate`, `@on`, `@command`, `View(() => ...)`) to Purr, compiles the deterministic WebAssembly module via `purr web`, emits `src/game/game.js` + `src/game/game.d.ts`, and strips simulated bodies from the browser bundle while preserving `@view`, `@local`, and `View(() => ...)` code.

## Setup (`vite.config.ts`)

```ts
import { defineConfig } from "vite";
import purr from "@purrnet/vite";

export default defineConfig({
  plugins: [purr()],
});
```

## Workflow notes

- **`npm run dev`**: builds the simulation on startup, serves with `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` headers for threaded WebAssembly, rebuilds on save, and reports lowering/compiler diagnostics in Vite's error overlay at the TypeScript file and line.
- **`npm run build`**: runs `vite build` first (which writes `src/game/game.js` and `src/game/game.d.ts`), then `tsc --noEmit`. On a fresh checkout, run `vite build` (or start `vite dev`) before running `tsc --noEmit` so `src/game/game.d.ts` exists.
- **Toolchain**: `@purrnet/vite` automatically fetches the matching `purr` binary on first build, or uses `PURR_COMMAND` / `PURR` / `purr` on `PATH` when set.
