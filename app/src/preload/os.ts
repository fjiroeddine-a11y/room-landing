// The companion computer's bridge. The OS renderer is fully sandboxed — no
// node, no direct network; the reader runs in the main process. This is the
// only door out, and it's narrow on purpose.
import { contextBridge, ipcRenderer } from "electron";
import type {
  ActivityEntry,
  GardenState,
  ReadPageResult,
  ThinkResult,
} from "../shared/types";

type GardenWaterResult = { state: GardenState; counted: boolean; byCompanion: boolean };

contextBridge.exposeInMainWorld("roomos", {
  readPage: (url: string): Promise<ReadPageResult> => ipcRenderer.invoke("os:read-page", url),

  gardenGet: (): Promise<GardenState> => ipcRenderer.invoke("os:garden:get"),
  gardenWater: (byCompanion: boolean): Promise<GardenWaterResult> =>
    ipcRenderer.invoke("os:garden:water", byCompanion),

  activityAppend: (entry: ActivityEntry): Promise<void> => ipcRenderer.invoke("os:activity:append", entry),
  activityList: (limit: number): Promise<ActivityEntry[]> => ipcRenderer.invoke("os:activity:list", limit),
  revealLog: (): Promise<void> => ipcRenderer.invoke("os:reveal-log"),

  companionStatus: (): Promise<{
    source: "none" | "ollama" | "openai";
    model: string | null;
    version: string;
    dataPath: string;
  }> => ipcRenderer.invoke("os:companion-status"),

  think: (): Promise<ThinkResult> => ipcRenderer.invoke("os:think"),
});
