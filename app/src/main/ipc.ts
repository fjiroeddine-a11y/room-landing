// IPC surface. Two bridges, both contextIsolation-only:
//   chat:* — the main window's renderer (chat UI)
//   os:*   — the companion's computer (sandboxed webview)
import { app, ipcMain, shell } from "electron";
import path from "node:path";
import { APP_NAME, APP_VERSION, SYSTEM_PROMPT } from "../shared/brand";
import type {
  ActivityEntry,
  ChatMessage,
  ChatMeta,
  CompanionStatus,
  GardenState,
  ReadPageResult,
  SettingsView,
  SourceTestResult,
  ThinkResult,
} from "../shared/types";
import * as store from "./store";
import * as ollama from "./providers/ollama";
import * as openai from "./providers/openai";
import { markThink, readPage, thinkGate, thinkSystemPrompt } from "./reader";

type BrowserWindowLike = { webContents: { send: (channel: string, ...args: unknown[]) => void } } | null;

const SMOKE = process.argv.includes("--smoke");

let getWindow: () => BrowserWindowLike = () => null;
export function registerIpc(getWin: () => BrowserWindowLike): void {
  getWindow = getWin;
}

function send(channel: string, ...args: unknown[]): void {
  getWindow()?.webContents.send(channel, ...args);
}

// ── Shared helpers ───────────────────────────────────────────

async function companionStatus(): Promise<CompanionStatus> {
  const s = await store.getSettings();
  return {
    source: s.source,
    model: s.source === "ollama" ? s.ollamaModel || null : s.source === "openai" ? s.openaiModel || null : null,
    version: APP_VERSION,
    dataPath: store.dataPath(),
  };
}

type ResolvedModel =
  | { ok: true; kind: "ollama"; host: string; model: string }
  | { ok: true; kind: "openai"; baseUrl: string; key: string; model: string }
  | { ok: false; error: string };

async function resolveModel(): Promise<ResolvedModel> {
  const s = await store.getSettings();
  if (s.source === "ollama") {
    if (!s.ollamaModel) return { ok: false, error: "No Ollama model picked yet — choose one from the model menu." };
    return { ok: true, kind: "ollama", host: s.ollamaHost, model: s.ollamaModel };
  }
  if (s.source === "openai") {
    const key = store.decryptOpenaiKey(s);
    if (!key) return { ok: false, error: "No API key saved for this source yet." };
    if (!s.openaiModel) return { ok: false, error: "No model id set for this source yet." };
    return { ok: true, kind: "openai", baseUrl: s.openaiBaseUrl, key, model: s.openaiModel };
  }
  return { ok: false, error: "No model source connected yet — pick Ollama or your own key from the model menu." };
}

// ── Chat window bridge ───────────────────────────────────────

ipcMain.handle("app:info", () => ({
  name: APP_NAME,
  version: APP_VERSION,
  dev: process.env.ROOM_DEV === "1",
  smoke: SMOKE,
  dataPath: store.dataPath(),
  osPreloadPath: path.join(__dirname, "os-preload.cjs"),
  chatPreloadPath: path.join(__dirname, "chat-preload.cjs"),
}));

ipcMain.handle("settings:get", (): Promise<SettingsView> => store.getSettings().then(store.settingsView));

ipcMain.handle("settings:set", (_e, patch) => store.saveSettings(patch));

ipcMain.handle("settings:set-key", (_e, key: string) => store.setOpenaiKey(key));

ipcMain.handle("source:test", async (_e, source: "ollama" | "openai"): Promise<SourceTestResult> => {
  const s = await store.getSettings();
  if (source === "ollama") return ollama.testSource(s.ollamaHost);
  return openai.testSource(s.openaiBaseUrl, store.decryptOpenaiKey(s));
});

ipcMain.handle("chats:list", (): Promise<ChatMeta[]> => store.listChats());
ipcMain.handle("chats:new", (_e, title?: string) => store.createChat(title ?? "New chat"));
ipcMain.handle("chats:load", (_e, id: string) => store.loadChat(id));
ipcMain.handle("chats:delete", async (_e, id: string): Promise<ChatMeta[]> => {
  await store.deleteChat(id);
  return store.listChats();
});
ipcMain.handle("chats:clear-all", () => store.clearAllChats());
ipcMain.handle("chats:export", async (_e, id: string) => {
  const metas = await store.listChats();
  const meta = metas.find((m) => m.id === id);
  if (!meta) return { error: "Chat not found." };
  const messages = await store.loadChat(id);
  const file = await store.exportChatMarkdown(id, meta.title, messages);
  shell.showItemInFolder(file);
  return { ok: true };
});

// Streaming chat. The renderer picks the requestId so it can filter events.
const activeStreams = new Map<string, AbortController>();

ipcMain.handle("chat:send", async (_e, payload: { requestId: string; chatId: string; content: string }) => {
  const { requestId, chatId, content } = payload;
  const trimmed = content.trim();
  if (!trimmed) return { error: "Empty message." };

  const model = await resolveModel();
  const history = await store.loadChat(chatId);
  const userMessage: ChatMessage = { role: "user", content: trimmed, ts: Date.now() };
  const appended = await store.appendMessage(chatId, userMessage);
  if (!appended) return { error: "That chat is gone — start a new one." };

  if (!model.ok) {
    send("chat:error", { requestId, error: model.error });
    return { ok: false };
  }

  const messages: ChatMessage[] = [{ role: "system", content: SYSTEM_PROMPT }, ...history, userMessage];
  const controller = new AbortController();
  activeStreams.set(requestId, controller);
  let full = "";
  const onDelta = (fragment: string) => {
    full += fragment;
    send("chat:delta", { requestId, fragment });
  };

  const result =
    model.kind === "ollama"
      ? await ollama.streamChat({
          host: model.host,
          model: model.model,
          messages,
          signal: controller.signal,
          onDelta,
        })
      : await openai.streamChat({
          baseUrl: model.baseUrl,
          apiKey: model.key,
          model: model.model,
          messages,
          signal: controller.signal,
          onDelta,
        });

  activeStreams.delete(requestId);

  if (result.error) {
    send("chat:error", { requestId, error: result.error });
    return { ok: false };
  }

  const assistant: ChatMessage = { role: "assistant", content: full || "…", ts: Date.now() };
  const meta = await store.appendMessage(chatId, assistant);
  send("chat:done", { requestId, content: assistant.content, meta });
  return { ok: true };
});

ipcMain.handle("chat:stop", (_e, requestId: string) => {
  activeStreams.get(requestId)?.abort();
  activeStreams.delete(requestId);
});

ipcMain.handle("shell:reveal-data", () => {
  shell.showItemInFolder(path.join(store.dataPath(), "settings.json"));
});

ipcMain.handle("chat:ready", () => {
  if (SMOKE) smokeReady();
  return true;
});

// ── OS (companion computer) bridge ──────────────────────────

ipcMain.handle("os:read-page", (_e, url: string): Promise<ReadPageResult> => readPage(url));

ipcMain.handle("os:garden:get", (): Promise<GardenState> => store.getGarden());
ipcMain.handle("os:garden:water", (_e, byCompanion: boolean) => store.waterGarden(byCompanion));

ipcMain.handle("os:activity:append", (_e, entry: ActivityEntry) => store.appendActivity(entry));
ipcMain.handle("os:activity:list", (_e, limit: number) => store.listActivity(Math.min(limit, 300)));
ipcMain.handle("os:reveal-log", () => {
  shell.showItemInFolder(store.activityFilePath());
});

ipcMain.handle("os:companion-status", (): Promise<CompanionStatus> => companionStatus());

// One-line ambient thoughts, rate-limited so the companion can't drain quota.
ipcMain.handle("os:think", async (): Promise<ThinkResult> => {
  const gate = thinkGate();
  if (!gate.allowed) return { ok: false, error: "cooldown" };
  const model = await resolveModel();
  if (!model.ok) return { ok: false, error: model.error };
  markThink();
  let out = "";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const result =
      model.kind === "ollama"
        ? await ollama.streamChat({
            host: model.host,
            model: model.model,
            messages: [
              { role: "system", content: thinkSystemPrompt() },
              { role: "user", content: "What are you up to right now?" },
            ],
            signal: controller.signal,
            onDelta: (f) => {
              if (out.length < 140) out += f;
            },
          })
        : await openai.streamChat({
            baseUrl: model.baseUrl,
            apiKey: model.key,
            model: model.model,
            messages: [
              { role: "system", content: thinkSystemPrompt() },
              { role: "user", content: "What are you up to right now?" },
            ],
            maxTokens: 48,
            signal: controller.signal,
            onDelta: (f) => {
              if (out.length < 140) out += f;
            },
          });
    if (result.error) return { ok: false, error: result.error };
    const text = out.replace(/\s+/g, " ").trim();
    if (!text) return { ok: false, error: "Empty thought." };
    return { ok: true, text: text.slice(0, 140) };
  } finally {
    clearTimeout(timer);
  }
});

// ── Smoke mode ──────────────────────────────────────────────

let smokeDone = false;

export function smokeReady(): void {
  if (smokeDone) return;
  smokeDone = true;
  const ok = (name: string) => console.log(`smoke: ${name} ok`);
  const fail = (name: string, err: unknown) => {
    console.error(`smoke: ${name} FAILED`, err);
    app.exit(1);
  };
  (async () => {
    try {
      const view = await store.saveSettings({ source: "ollama", ollamaModel: "smoke-model" });
      if (!view.ollamaModel) throw new Error("settings roundtrip");
      ok("settings");
      const chat = await store.createChat("Smoke chat");
      await store.appendMessage(chat.id, { role: "user", content: "hello room", ts: Date.now() });
      const loaded = await store.loadChat(chat.id);
      if (loaded.length !== 1 || loaded[0].content !== "hello room") throw new Error("chat log");
      ok("chats");
      const garden = await store.waterGarden(true);
      if (!garden.counted || garden.state.points !== 1) throw new Error("garden water");
      ok("garden");
      await store.appendActivity({ ts: Date.now(), kind: "system", text: "smoke" });
      const log = await store.listActivity(10);
      if (!log.some((e) => e.text === "smoke")) throw new Error("activity log");
      ok("activity");
      const read = await readPage("not a url at all");
      if (read.ok) throw new Error("reader should reject");
      ok("reader guard");
      const status = await companionStatus();
      if (status.model !== "smoke-model") throw new Error("status");
      ok("status");
      console.log("SMOKE OK");
      app.exit(0);
    } catch (err) {
      fail("suite", err);
    }
  })();
}

export function startSmokeWatchdog(): void {
  setTimeout(() => {
    if (!smokeDone) {
      console.error("smoke: timed out waiting for chat:ready");
      app.exit(1);
    }
  }, 30_000).unref();
}
