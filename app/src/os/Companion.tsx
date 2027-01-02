import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./bridge";
import type { ActivityEntry, CompanionStatus, GardenState, ReadPageResult } from "../shared/types";

const STAGE_GLYPHS = ["🌱", "🌿", "🌳", "🌳🌸"];
const STAGE_NAMES = ["Seed", "Sprout", "Sapling", "Young tree", "Tree in bloom"];

const AMBIENT_LINES = [
  "Wandered across the desktop.",
  "Peeked at the terminal.",
  "Checked on the garden.",
  "Stretched and blinked.",
  "Tidied a corner of the screen.",
];

function glyphFor(stage: number): string {
  return STAGE_GLYPHS[Math.min(Math.max(stage, 0), STAGE_GLYPHS.length - 1)];
}

function nameFor(stage: number): string {
  return STAGE_NAMES[Math.min(Math.max(stage, 0), STAGE_NAMES.length - 1)];
}

function hhmm(date: Date): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function CompanionPage() {
  const roomos = window.roomos;
  const [garden, setGarden] = useState<GardenState | null>(null);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [status, setStatus] = useState<CompanionStatus | null>(null);
  const [url, setUrl] = useState("");
  const [page, setPage] = useState<ReadPageResult | null>(null);
  const [reading, setReading] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  const tick = useRef(0);

  const refresh = useCallback(async () => {
    if (!roomos) return;
    const [g, a, s] = await Promise.all([
      roomos.gardenGet(),
      roomos.activityList(20),
      roomos.companionStatus(),
    ]);
    setGarden(g);
    setActivity(a);
    setStatus(s);
  }, [roomos]);

  useEffect(() => {
    void refresh();
    const clockTimer = setInterval(() => setClock(new Date()), 1000);
    const refreshTimer = setInterval(() => void refresh(), 10_000);
    return () => {
      clearInterval(clockTimer);
      clearInterval(refreshTimer);
    };
  }, [refresh]);

  // Ambient life: the companion pokes around every so often and logs it.
  useEffect(() => {
    if (!roomos) return;
    const timer = setInterval(async () => {
      tick.current += 1;
      const n = tick.current;
      if (status?.model && n % 4 === 0) {
        const thought = await roomos.think();
        if (thought.ok && thought.text) {
          await roomos.activityAppend({ ts: Date.now(), kind: "think", text: thought.text });
          void refresh();
          return;
        }
      }
      const line = AMBIENT_LINES[n % AMBIENT_LINES.length];
      await roomos.activityAppend({ ts: Date.now(), kind: "system", text: line });
      void refresh();
    }, 15_000);
    return () => clearInterval(timer);
  }, [roomos, status?.model, refresh]);

  const water = async () => {
    if (!roomos) return;
    const res = await roomos.gardenWater(false);
    setGarden(res.state);
    if (res.counted) {
      await roomos.activityAppend({ ts: Date.now(), kind: "user", text: "You watered the garden." });
    }
    void refresh();
  };

  const read = async () => {
    if (!roomos || !url.trim() || reading) return;
    setReading(true);
    setPage(null);
    const result = await roomos.readPage(url.trim());
    setPage(result);
    setReading(false);
    if (result.ok) {
      await roomos.activityAppend({
        ts: Date.now(),
        kind: "browser",
        text: `Read “${result.title}”.`,
      });
      void refresh();
    }
  };

  const modelLabel = useMemo(() => {
    if (!status) return "booting…";
    if (status.source === "ollama") return status.model ? `Ollama · ${status.model}` : "Ollama · no model picked";
    if (status.source === "openai") return status.model ? `Your key · ${status.model}` : "Your key · no model picked";
    return "No model connected";
  }, [status]);

  return (
    <div className="os">
      <header className="os-topbar">
        <span className="os-title">room's computer</span>
        <span className="os-model">{modelLabel}</span>
        <span className="os-clock">{hhmm(clock)}</span>
      </header>

      <main className="os-desktop">
        <section className="os-panel os-garden-panel">
          <div className="os-panel-head">Garden</div>
          <div className="os-garden-glyph" aria-hidden="true">
            {garden ? glyphFor(garden.stage) : "…"}
          </div>
          <div className="os-garden-meta">
            <strong>{garden ? nameFor(garden.stage) : "Loading"}</strong>
            <span>{garden ? `${garden.points} water${garden.points === 1 ? "" : "s"}` : ""}</span>
          </div>
          <button className="os-btn" onClick={() => void water()}>
            Water the garden
          </button>
        </section>

        <section className="os-panel os-reader-panel">
          <div className="os-panel-head">Reader</div>
          <form
            className="os-reader-form"
            onSubmit={(e) => {
              e.preventDefault();
              void read();
            }}
          >
            <input
              className="os-input"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="wikipedia.org/wiki/Sandbox"
              aria-label="Web address to read"
            />
            <button className="os-btn" type="submit" disabled={reading || !url.trim()}>
              {reading ? "Reading…" : "Read"}
            </button>
          </form>
          {page && (
            <div className="os-reader-result">
              {page.ok ? (
                <>
                  <strong className="os-reader-title">{page.title}</strong>
                  <p className="os-reader-text">{page.text.slice(0, 1200)}</p>
                </>
              ) : (
                <p className="os-reader-error">{page.error ?? "Couldn't read that page."}</p>
              )}
            </div>
          )}
        </section>

        <section className="os-panel os-activity-panel">
          <div className="os-panel-head">
            Activity
            <button className="os-link" onClick={() => roomos?.revealLog()}>
              open log
            </button>
          </div>
          <ul className="os-activity-list">
            {activity.length === 0 && <li className="os-activity-empty">Nothing yet. The computer is quiet.</li>}
            {[...activity].reverse().map((entry, i) => (
              <li key={`${entry.ts}-${i}`} className={`os-activity-item kind-${entry.kind}`}>
                <span className="os-activity-dot" aria-hidden="true" />
                <span className="os-activity-text">{entry.text}</span>
                <time>{hhmm(new Date(entry.ts))}</time>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
