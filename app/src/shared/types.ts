// Types shared between the main process, preloads, and renderers.

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
  ts?: number;
};

export type ChatMeta = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
};

export type ModelSourceId = "none" | "ollama" | "openai";

export type Settings = {
  source: ModelSourceId;
  ollamaHost: string; // e.g. http://127.0.0.1:11434
  ollamaModel: string; // which local model the companion runs on
  openaiBaseUrl: string; // e.g. https://api.openai.com/v1
  openaiModel: string; // model id typed by the user
  openaiKeyBlob: string | null; // encrypted with Electron safeStorage
  openaiKeyPlain: string | null; // only set when safeStorage is unavailable
};

export type SettingsView = Omit<Settings, "openaiKeyPlain" | "openaiKeyBlob"> & {
  hasKey: boolean;
  keyPlaintext: boolean; // true when the OS keychain couldn't be used
  keyPreview: string; // last 4 chars, for a gentle "key saved" hint
};

export type SourceTestResult = {
  ok: boolean;
  models: string[];
  error?: string;
};

export type CompanionStatus = {
  source: ModelSourceId;
  model: string | null;
  version: string;
  dataPath: string;
};

// ── The computer (OS bridge) ──────────────────────────────────

export type GardenState = {
  points: number;
  stage: number; // 0 seed → 4 tree in bloom
  plantedAt: number;
  lastWateredAt: number | null;
};

export type ActivityEntry = {
  ts: number;
  kind: "cursor" | "browser" | "terminal" | "garden" | "think" | "system" | "user";
  text: string;
};

export type ReadPageResult = {
  ok: boolean;
  title: string;
  text: string;
  offline: boolean; // true when a bundled text was served instead
  error?: string;
};

export type ThinkResult = {
  ok: boolean;
  text?: string;
  error?: string;
};
