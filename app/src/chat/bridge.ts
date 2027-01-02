// Types for the preload bridge exposed on window.room.
import type { ChatMessage, ChatMeta, CompanionStatus, SettingsView, SourceTestResult } from "../shared/types";

export type AppInfo = {
  name: string;
  version: string;
  dev: boolean;
  smoke: boolean;
  dataPath: string;
  osPreloadPath: string;
};

export type SettingsPatch = {
  source?: "none" | "ollama" | "openai";
  ollamaHost?: string;
  ollamaModel?: string;
  openaiBaseUrl?: string;
  openaiModel?: string;
};

export type RoomBridge = {
  appInfo(): Promise<AppInfo>;
  getSettings(): Promise<SettingsView>;
  setSettings(patch: SettingsPatch): Promise<SettingsView>;
  setKey(key: string): Promise<SettingsView>;
  testSource(source: "ollama" | "openai"): Promise<SourceTestResult>;
  listChats(): Promise<ChatMeta[]>;
  newChat(): Promise<ChatMeta>;
  loadChat(id: string): Promise<ChatMessage[]>;
  deleteChat(id: string): Promise<ChatMeta[]>;
  clearAllChats(): Promise<void>;
  exportChat(id: string): Promise<{ ok?: boolean; error?: string }>;
  revealData(): Promise<void>;
  send(
    chatId: string,
    content: string,
    handlers: {
      onDelta?: (fragment: string) => void;
      onDone?: (content: string, meta: ChatMeta | null) => void;
      onError?: (error: string) => void;
    },
  ): Promise<{ ok?: boolean; error?: string }>;
  stop(): void;
  status(): Promise<CompanionStatus>;
  ready(): Promise<boolean>;
};

declare global {
  interface Window {
    room?: RoomBridge;
  }
}
