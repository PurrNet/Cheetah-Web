# PurrNet Cheetah for the Web

Add multiplayer prediction and rollback to a TypeScript game. Use Node.js 24.22.1 or a newer 24.x.

## Install in an existing Vite project

```sh
npm install @purrnet/cheetah
npm install -D @purrnet/vite
```

In `vite.config.ts`, import the plugin and add `purr()` to your existing plugins. Keep your other Vite settings.

```ts
import { defineConfig } from "vite";
import purr from "@purrnet/vite";

export default defineConfig({ plugins: [purr()] });
```

For Three.js, run `npm install three @purrnet/three`. See the [Three.js guide](packages/three/README.md),
[simulation API](packages/cheetah/README.md) and [Vite options](packages/vite/README.md).

## Start a new project

The [starter](packages/create-purr/README.md) includes a playable Three.js example.

```sh
npm create purr my-game
cd my-game
npm install
npm run dev
```
