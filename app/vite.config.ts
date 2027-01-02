import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// The OS page runs from file:// inside a sandboxed webview in production, so:
//  - base "./" keeps asset URLs relative
//  - a strict CSP is injected in production builds (dev needs Vite's HMR)
const prodCsp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'none'",
].join("; ");

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [
    react(),
    {
      name: "prod-csp",
      apply: "build",
      transformIndexHtml(html) {
        return html.replace(
          "</title>",
          `</title>\n  <meta http-equiv="Content-Security-Policy" content="${prodCsp}">`,
        );
      },
    },
  ],
  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        chat: fileURLToPath(new URL("./src/chat/index.html", import.meta.url)),
        os: fileURLToPath(new URL("./src/os/index.html", import.meta.url)),
      },
    },
  },
}));
