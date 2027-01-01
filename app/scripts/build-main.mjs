// Bundles the main process and both preloads to CommonJS with esbuild.
// Preloads must be CJS (no ESM in sandboxed preloads), and the main process
// follows suit so `dist-electron/` is a plain folder that works in asar.
import { build } from "esbuild";

const shared = {
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  external: ["electron"],
  sourcemap: false,
  minify: false,
  logLevel: "info",
};

await Promise.all([
  build({
    ...shared,
    entryPoints: ["src/main/index.ts"],
    outfile: "dist-electron/main.cjs",
  }),
  build({
    ...shared,
    entryPoints: ["src/preload/chat.ts"],
    outfile: "dist-electron/chat-preload.cjs",
  }),
  build({
    ...shared,
    entryPoints: ["src/preload/os.ts"],
    outfile: "dist-electron/os-preload.cjs",
  }),
]);
