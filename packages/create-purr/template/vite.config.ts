import { defineConfig } from "vite";
import purr from "@purrnet/vite";

// purr() builds the game (the classes that extend Simulated) as the dev server starts and on each save, into
// src/game; its errors show over the page, at their TypeScript lines
export default defineConfig({ plugins: [purr()] });
