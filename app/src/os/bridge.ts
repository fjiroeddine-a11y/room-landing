import type { ActivityEntry, GardenState, ReadPageResult, ThinkResult } from "../shared/types";

export type RoomOsBridge = {
  readPage(url: string): Promise<ReadPageResult>;
  gardenGet(): Promise<GardenState>;
  gardenWater(byCompanion: boolean): Promise<{ state: GardenState; counted: boolean; byCompanion: boolean }>;
  activityAppend(entry: ActivityEntry): Promise<void>;
  activityList(limit: number): Promise<ActivityEntry[]>;
  revealLog(): Promise<void>;
  companionStatus(): Promise<{
    source: "none" | "ollama" | "openai";
    model: string | null;
    version: string;
    dataPath: string;
  }>;
  think(): Promise<ThinkResult>;
};

declare global {
  interface Window {
    roomos?: RoomOsBridge;
  }
}
