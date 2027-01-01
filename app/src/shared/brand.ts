// ─────────────────────────────────────────────────────────────
//  Rename the product here. Everything else follows.
// ─────────────────────────────────────────────────────────────
export const APP_NAME = "room";
export const APP_SLUG = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "") || "app";
export const APP_VERSION = "0.1.0";

// The companion's persona, used for chat system prompts and OS copy.
export const SYSTEM_PROMPT = [
  `You are ${APP_NAME}, a local-first AI companion who lives on the user's computer and has a computer of your own.`,
  "Be warm, concise, and concrete. Prefer short answers over essays.",
  "You run locally: Ollama and the user's own provider keys never leave their machine.",
].join(" ");
