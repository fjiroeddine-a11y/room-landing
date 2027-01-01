import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles/base.css";
import "./styles/header.css";
import "./styles/hero.css";
import "./styles/preview.css";
import "./styles/preview-tabs.css";
import "./styles/features.css";
import "./styles/sections.css";
import "./styles/profile.css";
import "./styles/motion.css";
import "./styles/responsive.css";
import App from "./App";
import { applyStoredTheme } from "./themeSync";

applyStoredTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
