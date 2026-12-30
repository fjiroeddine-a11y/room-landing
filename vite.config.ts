import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative base so the built site works at any path (e.g. GitHub Pages project URLs).
  base: "./",
  plugins: [react()],
});
