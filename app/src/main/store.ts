// Local-first storage. Everything lives under Electron's userData directory:
//   settings.json   model source + provider config (key encrypted when possible)
//   chats/index.json + chats/<id>.jsonl
//   garden.json     the companion's plant
//   activity.jsonl  what the companion has been up to (its local log)
import { app } from "electron";
import { promises as fs } from "node:fs";
import path from "node:path";
import { safeStorage } from "electron";
import type { ActivityEntry, ChatMessage, ChatMeta, Settings, SettingsView } from "../shared/types";

const DATA_DIR = () => app.getPath("userData");
const CHATS_DIR = () => path.join(DATA_DIR(), "chats");

export const DEFAULT_SETTINGS: Settings = {
  source: "none",
  ollamaHost: "http://127.0.0.1:11434",
  ollamaModel: "",
  openaiBaseUrl: "https://api.openai.com/v1",
  openaiModel: "",
  openaiKeyBlob: null,
  openaiKeyPlain: null,
};

let settingsCache: Settings | null = null;

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(file, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(fallback)) {
      return (Array.isArray(parsed) ? parsed : fallback) as T;
    }
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return { ...(fallback as object), ...(parsed as object) } as T;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(value, null, 2), "utf8");
}

// ── Settings ─────────────────────────────────────────────────

export async function getSettings(): Promise<Settings> {
  if (settingsCache) return settingsCache;
  settingsCache = await readJson(path.join(DATA_DIR(), "settings.json"), DEFAULT_SETTINGS);
  return settingsCache;
}

export async function saveSettings(patch: Partial<Settings>): Promise<SettingsView> {
  const current = await getSettings();
  const next: Settings = { ...current, ...patch };

  // Never persist a stale plaintext key once the keychain works.
  if (next.openaiKeyBlob && next.openaiKeyPlain) next.openaiKeyPlain = null;

  settingsCache = next;
  await writeJson(path.join(DATA_DIR(), "settings.json"), next);
  return settingsView(next);
}

export function settingsView(s: Settings): SettingsView {
  const key = s.openaiKeyBlob ?? s.openaiKeyPlain ?? "";
  return {
    source: s.source,
    ollamaHost: s.ollamaHost,
    ollamaModel: s.ollamaModel,
    openaiBaseUrl: s.openaiBaseUrl,
    openaiModel: s.openaiModel,
    hasKey: key.length > 0,
    keyPlaintext: Boolean(s.openaiKeyPlain) && !s.openaiKeyBlob,
    keyPreview: key ? `••••${key.slice(-4)}` : "",
  };
}

export async function setOpenaiKey(key: string): Promise<SettingsView> {
  const trimmed = key.trim();
  if (!trimmed) {
    return saveSettings({ openaiKeyBlob: null, openaiKeyPlain: null });
  }
  if (safeStorage.isEncryptionAvailable()) {
    const blob = safeStorage.encryptString(trimmed).toString("base64");
    return saveSettings({ openaiKeyBlob: blob, openaiKeyPlain: null });
  }
  // Honest fallback: no OS keychain on this machine, store plainly and say so.
  return saveSettings({ openaiKeyBlob: null, openaiKeyPlain: trimmed });
}

export function decryptOpenaiKey(s: Settings): string {
  if (s.openaiKeyBlob) {
    try {
      return safeStorage.decryptString(Buffer.from(s.openaiKeyBlob, "base64"));
    } catch {
      return "";
    }
  }
  return s.openaiKeyPlain ?? "";
}

// ── Chats ────────────────────────────────────────────────────

export async function listChats(): Promise<ChatMeta[]> {
  const metas = await readJson<ChatMeta[]>(path.join(CHATS_DIR(), "index.json"), []);
  return [...metas].sort((a, b) => b.updatedAt - a.updatedAt);
}

async function saveIndex(metas: ChatMeta[]): Promise<void> {
  await writeJson(path.join(CHATS_DIR(), "index.json"), metas);
}

export async function createChat(title: string): Promise<ChatMeta> {
  const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const meta: ChatMeta = { id, title, createdAt: Date.now(), updatedAt: Date.now() };
  const metas = await listChats();
  await saveIndex([meta, ...metas]);
  await fs.mkdir(CHATS_DIR(), { recursive: true });
  await fs.writeFile(chatFile(id), "", "utf8");
  return meta;
}

const chatFile = (id: string) => path.join(CHATS_DIR(), `${id}.jsonl`);

export async function appendMessage(id: string, message: ChatMessage): Promise<ChatMeta | null> {
  const metas = await listChats();
  const meta = metas.find((m) => m.id === id);
  if (!meta) return null;
  await fs.appendFile(chatFile(id), JSON.stringify(message) + "\n", "utf8");
  const patch: Partial<ChatMeta> = { updatedAt: Date.now() };
  // Title from the first user message, kept short.
  if (message.role === "user" && (meta.title === "New chat" || !meta.title)) {
    patch.title = message.content.replace(/\s+/g, " ").trim().slice(0, 48) || "New chat";
  }
  const updated = { ...meta, ...patch };
  await saveIndex(metas.map((m) => (m.id === id ? updated : m)));
  return updated;
}

export async function loadChat(id: string): Promise<ChatMessage[]> {
  try {
    const raw = await fs.readFile(chatFile(id), "utf8");
    return raw
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line) as ChatMessage);
  } catch {
    return [];
  }
}

export async function deleteChat(id: string): Promise<void> {
  const metas = await listChats();
  await saveIndex(metas.filter((m) => m.id !== id));
  await fs.rm(chatFile(id), { force: true });
}

export async function clearAllChats(): Promise<void> {
  await fs.rm(CHATS_DIR(), { recursive: true, force: true });
}

export async function exportChatMarkdown(id: string, title: string, messages: ChatMessage[]): Promise<string> {
  const dir = path.join(DATA_DIR(), "exports");
  await fs.mkdir(dir, { recursive: true });
  const safe = title.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase() || "chat";
  const file = path.join(dir, `${safe}-${id}.md`);
  const body = messages
    .filter((m) => m.role !== "system")
    .map((m) => `## ${m.role === "user" ? "You" : "room"}\n\n${m.content}\n`)
    .join("\n");
  await fs.writeFile(file, `# ${title}\n\n${body}`, "utf8");
  return file;
}

// ── Garden ──────────────────────────────────────────────────

const GARDEN_FILE = () => path.join(DATA_DIR(), "garden.json");
export const GARDEN_THRESHOLDS = [0, 3, 7, 12, 18];

export async function getGarden() {
  return readJson(path.join(GARDEN_FILE()), {
    points: 0,
    stage: 0,
    plantedAt: Date.now(),
    lastWateredAt: null,
  });
}

export async function waterGarden(byCompanion: boolean) {
  const state = await getGarden();
  const now = Date.now();
  // Watering only counts once a minute — no spam-growing the plant.
  if (state.lastWateredAt && now - state.lastWateredAt < 60_000) return { state, counted: false, byCompanion };
  const points = Math.min(state.points + 1, GARDEN_THRESHOLDS[GARDEN_THRESHOLDS.length - 1]);
  const stage = GARDEN_THRESHOLDS.filter((t) => t <= points).length - 1;
  const next = { ...state, points, stage, lastWateredAt: now };
  await writeJson(GARDEN_FILE(), next);
  return { state: next, counted: true, byCompanion };
}

// ── Activity log (the local log you can read later) ──────────

const ACTIVITY_FILE = () => path.join(DATA_DIR(), "activity.jsonl");

export async function appendActivity(entry: ActivityEntry): Promise<void> {
  await fs.mkdir(DATA_DIR(), { recursive: true });
  await fs.appendFile(ACTIVITY_FILE(), JSON.stringify(entry) + "\n", "utf8");
}

export async function listActivity(limit: number): Promise<ActivityEntry[]> {
  try {
    const raw = await fs.readFile(ACTIVITY_FILE(), "utf8");
    const lines = raw.split("\n").filter((l) => l.trim());
    return lines.slice(-limit).map((l) => JSON.parse(l) as ActivityEntry);
  } catch {
    return [];
  }
}

export function dataPath(): string {
  return DATA_DIR();
}

export function activityFilePath(): string {
  return ACTIVITY_FILE();
}
