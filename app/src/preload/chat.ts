// Chat renderer bridge. Everything the UI can do goes through these
// allowlisted calls — no node, no raw ipcRenderer leaks.
import { contextBridge, ipcRenderer } from "electron";
import type {
  ChatMessage,
  ChatMeta,
  CompanionStatus,
  SettingsView,
  SourceTestResult,
} from "../shared/types";

type DeltaHandler = (fragment: string) => void;
type DoneHandler = (content: string, meta: ChatMeta | null) => void;
type ErrorHandler = (error: string) => void;

const deltaHandlers = new Map<string, DeltaHandler>();
const doneHandlers = new Map<string, DoneHandler>();
const errorHandlers = new Map<string, ErrorHandler>();

ipcRenderer.on("chat:delta", (_e, payload: { requestId: string; fragment: string }) => {
  deltaHandlers.get(payload.requestId)?.(payload.fragment);
});
ipcRenderer.on("chat:done", (_e, payload: { requestId: string; content: string; meta?: ChatMeta }) => {
  const h = doneHandlers.get(payload.requestId);
  doneHandlers.delete(payload.requestId);
  deltaHandlers.delete(payload.requestId);
  errorHandlers.delete(payload.requestId);
  h?.(payload.content, payload.meta ?? null);
});
ipcRenderer.on("chat:error", (_e, payload: { requestId: string; error: string }) => {
  const h = errorHandlers.get(payload.requestId);
  doneHandlers.delete(payload.requestId);
  deltaHandlers.delete(payload.requestId);
  errorHandlers.delete(payload.requestId);
  h?.(payload.error);
});

const requestId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

contextBridge.exposeInMainWorld("room", {
  appInfo: (): Promise<{
    name: string;
    version: string;
    dev: boolean;
    smoke: boolean;
    dataPath: string;
    osPreloadPath: string;
  }> => ipcRenderer.invoke("app:info"),

  getSettings: (): Promise<SettingsView> => ipcRenderer.invoke("settings:get"),
  setSettings: (patch: Record<string, unknown>): Promise<SettingsView> => ipcRenderer.invoke("settings:set", patch),
  setKey: (key: string): Promise<SettingsView> => ipcRenderer.invoke("settings:set-key", key),
  testSource: (source: "ollama" | "openai"): Promise<SourceTestResult> => ipcRenderer.invoke("source:test", source),

  listChats: (): Promise<ChatMeta[]> => ipcRenderer.invoke("chats:list"),
  newChat: (): Promise<ChatMeta> => ipcRenderer.invoke("chats:new"),
  loadChat: (id: string): Promise<ChatMessage[]> => ipcRenderer.invoke("chats:load", id),
  deleteChat: (id: string): Promise<ChatMeta[]> => ipcRenderer.invoke("chats:delete", id),
  clearAllChats: (): Promise<void> => ipcRenderer.invoke("chats:clear-all"),
  exportChat: (id: string): Promise<{ ok?: boolean; error?: string }> => ipcRenderer.invoke("chats:export", id),
  revealData: (): Promise<void> => ipcRenderer.invoke("shell:reveal-data"),

  send: (
    chatId: string,
    content: string,
    handlers: { onDelta?: DeltaHandler; onDone?: DoneHandler; onError?: ErrorHandler },
  ): Promise<{ ok?: boolean; error?: string }> => {
    const id = requestId();
    if (handlers.onDelta) deltaHandlers.set(id, handlers.onDelta);
    if (handlers.onDone) doneHandlers.set(id, handlers.onDone);
    if (handlers.onError) errorHandlers.set(id, handlers.onError);
    return ipcRenderer.invoke("chat:send", { requestId: id, chatId, content });
  },
  stop: (): void => {
    // Stop every stream the renderer started; there is only ever one.
    for (const id of [...doneHandlers.keys()]) ipcRenderer.invoke("chat:stop", id);
  },

  status: (): Promise<CompanionStatus> => ipcRenderer.invoke("os:companion-status"),
  ready: (): Promise<boolean> => ipcRenderer.invoke("chat:ready"),
});
