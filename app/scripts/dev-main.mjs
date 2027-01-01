// Dev flow: rebuild main/preloads, then launch Electron pointed at the Vite
// dev server (npm run dev:renderer). Rebuilds on save print a note — quit
// and rerun `npm run dev:main` to pick up main-process changes.
import { build } from "esbuild";
import { spawn } from "node:child_process";
import electron from "electron";

const shared = {
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  external: ["electron"],
  sourcemap: true,
  minify: false,
  logLevel: "silent",
};

async function buildAll() {
  await Promise.all([
    build({ ...shared, entryPoints: ["src/main/index.ts"], outfile: "dist-electron/main.cjs" }),
    build({ ...shared, entryPoints: ["src/preload/chat.ts"], outfile: "dist-electron/chat-preload.cjs" }),
    build({ ...shared, entryPoints: ["src/preload/os.ts"], outfile: "dist-electron/os-preload.cjs" }),
  ]);
  console.log("[main] built");
}

await buildAll();

const child = spawn(electron, ["."], {
  stdio: "inherit",
  env: { ...process.env, ROOM_DEV: "1" },
});

child.on("exit", (code) => process.exit(code ?? 0));

let timer = null;
const watch = async () => {
  const ctxs = await Promise.all([
    build({
      ...shared,
      entryPoints: ["src/main/index.ts"],
      outfile: "dist-electron/main.cjs",
      watch: { onRebuild: () => console.log("[main] rebuilt — restart Electron to apply") },
    }),
    build({
      ...shared,
      entryPoints: ["src/preload/chat.ts"],
      outfile: "dist-electron/chat-preload.cjs",
      watch: { onRebuild: () => console.log("[main] chat preload rebuilt — reload the window") },
    }),
    build({
      ...shared,
      entryPoints: ["src/preload/os.ts"],
      outfile: "dist-electron/os-preload.cjs",
      watch: { onRebuild: () => console.log("[main] os preload rebuilt — reload the webview") },
    }),
  ]);
  timer = setTimeout(() => {}, 1 << 30); // keep alive
};
await watch();
