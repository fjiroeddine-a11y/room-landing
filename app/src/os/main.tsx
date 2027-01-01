import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";
import { CompanionPage } from "./Companion";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <CompanionPage />
  </React.StrictMode>,
);
