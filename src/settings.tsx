import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles/base.css";
import "./styles/login.css";
import "./styles/settings.css";
import Settings from "./components/Settings";
import { applyStoredTheme } from "./themeSync";

applyStoredTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Settings />
  </StrictMode>,
);
