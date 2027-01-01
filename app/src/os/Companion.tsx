import React, { useEffect, useRef, useState, useCallback } from "react";
import { useRoomos } from "../roomos";

type CompanionPageProps = {};

export function CompanionPage(): JSX.Element {
  const roomos = window.roomos;

  const [state, setState] = useState<{
    garden: { stage: number; points: number; name: string };
    activity: { last: string | null };
    readPage: { pending: string; lastResult: ReadPageResult | null };
    modelStatus: { source: string; model: string | null };
    companion: CompanionStatus;
  }>({
    garden: { stage: 0, points: 0, name: "🌱" },
    activity: { last: null },
    readPage: { pending: "", lastResult: null },
    modelStatus: { source: "none", model: null },
    companion: { source: "none", model: null, version: "0.1.0", dataPath: "" },
  });

  const [pageInput, setPageInput] = useState("");
  const [windowFocus, setWindowFocus] = useState(false);
  const [isRead, setIsRead] = useState(false);

  // ── Garden ───────────────────────────────────────────────
  useEffect(() => {
    if (!roomos) return;
    const update = async () => {
      const g = await roomos.gardenGet();
      const stages = [0, 1, 2, 3];
      const name = stages.includes(g.stage)
        ? ["🌱", "🌿", "🌳", "🌳🌸"][g.stage]
        : "🪴";
      setState((s) => ({ ...s, garden: { ...s.garden, stage: g.stage, points: g.points, name } }));
    };
    update();
    const handler = () => update();
    roomos.gardenAppend?.(handler);
    roomos.gardenWater?.(handler);
    return () => {
      roomos.gardenAppend?.(null);
      roomos.gardenWater?.(null);
    };
  }, [roomos]);

  useEffect(() => {
    if (!roomos) return;
    const append = (e: { ts: number; kind: string; text: string }) => {
      setState((s) => {
        const kinds: Record<string, string> = {
          cursor: "cursor moved",
          browser: "web browsing",
          terminal: "terminal",
          garden: "watered the garden",
          think: "thinking…",
          system: "room system",
          user: "you",
        };
        const note = kinds[e.kind] ?? e.kind;
        const last = s.activity.last;
        const newLast =
          !last || last.kind !== e.kind
            ? e
            : last.kind === e.kind && Date.now() - last.ts > 10_000
            ? { ...e, ts: Date.now() }
            : last;
        return {
          ...s,
          activity: {
            last: newLast === s.activity.last ? newLast : newLast,
            recent: [e, ...(s.activity.recent ?? [])].slice(0, 4),
          },
        };
      });
    };
    roomos.activityAppend?.(append);
    const listener = (_ev: Event) => append({ ts: Date.now(), kind: "system", text: "OS booted" });
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, [roomos]);

  // ── Activity list ────────────────────────────────────────
  useEffect(() => {
    if (!roomos) return;
    const list = async () => {
      const recent = await roomos.activityList(15);
      const noteMap: Record<string, string> = {
        cursor: "cursor",
        browser: "web",
        terminal: "terminal",
        garden: "garden",
        think: "thinking",
        system: "system",
        user: "you",
      };
      const formatted = recent.map((e) => ({
        ...e,
        text: noteMap[e.kind] ?? e.kind,
      }));
      setState((s) => ({ ...s, activity: { ...s.activity, recent } }));
    };
    list();
  }, [roomos]);

  // ── Companion status ─────────────────────────────────────
  useEffect(() => {
    if (!roomos) return;
    const update = async () => {
      const c = await roomos.companionStatus();
      setState((s) => ({ ...s, companion: c }));
    };
    update();
    const interval = setInterval(update, 8_000);
    return () => clearInterval(interval);
  }, [roomos]);

  // ── Reader page ──────────────────────────────────────────
  useEffect(() => {
    if (!roomos) return;
    const go = async () => {
      if (!pageInput.trim()) return;
      setIsRead(false);
      const r = await roomos.readPage(pageInput);
      setState((s) => ({ ...s, readPage: { pending: "", lastResult: r } }));
      setIsRead(true);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [roomos, pageInput, isRead]);

  // ── OS thinking ──────────────────────────────────────────
  useEffect(() => {
    if (!roomos) return;
    const go = async () => {
      const res = await roomos.think();
      if (res.ok) {
        setState((s) => {
          const note = res.text ?? "…";
          const kinds: Record<string, string> = {
            think: "thinking…",
            cursor: "cursor moved",
            system: "room system",
          };
          return {
            ...s,
            activity: { last: { ...s.activity.last, kind: "think", text: note, ts: Date.now() } },
          };
        });
      }
    };
    go();
  }, [roomos]);

  return (
    <body className="room-os">
      {/* Garden overlay */}
      <div className="os-garden"
        style={{
          position: "absolute",
          bottom: 20,
          left: 20,
          width: 80,
          height: 80,
          background: "#09090b",
          border: "1px solid var(--border)",
          borderRadius: 12,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#a1a1aa",
          fontSize: 20,
          zIndex: 2,
        }}>
        {state.garden.name}
      </div>

      {/* Activity pane */}
      <div className="os-activity"
        style={{
          position: "absolute",
          top: 20,
          left: 20,
          width: 200,
          maxHeight: 120,
          overflow: "auto",
          background: "#09090b",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: 10px,
          color: "#a1a1aa",
          fontSize: 11,
          zIndex: 2,
        }}>
        <div style={{ fontSize: 11, color: "#71717a", marginBottom: 6 }}>Recent</div>
        {state.activity.recent?.map(
          (e: { kind: string; text: string; ts: number }) => {
            const map: Record<string, string> = {
              cursor: "cursor",
              browser: "web",
              terminal: "terminal",
              garden: "garden",
              think: "thinking…",
              system: "system",
              user: "you",
            };
            return (
              <div
                key={e.ts}
                style={{
                  margin: "3px 0",
                  display: "flex",
                  gap: 4,
                  alignItems: "baseline",
                }}>
                  <div
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      background: e.kind === "garden" ? "#e6b58c" : e.kind === "cursor" ? "#e6b58c" : "#a1a1aa",
                    }}
                  />
                  <span style={{ color: "#71717a", fontSize: 11 }}>{map[e.kind] ?? e.kind}</span>
                </div>
              )
            );
          }
        )}
      </div>

      {/* Read page */}
      <div className="os-reader"
        style={{
          position: "absolute",
          top: 20,
          right: 20,
          width: 300,
          maxHeight: 60,
          overflow: "auto",
          background: "#09090b",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: 10px,
          color: "#a1a1aa",
          fontSize: 11,
          zIndex: 2,
        }}>
        <div style={{ fontSize: 11, color: "#71717a", marginBottom: 4 }}>
          {isRead
            ? "Last page read"
            : "Enter a web address"}
        </div>
        {isRead
          ? (state.readPage.lastResult?.ok && (
            <div style={{ whiteSpace: "pre-wrap", fontFamily: "inherit" }}>
              {state.readPage.lastResult.text.slice(0, 60)}…
            </div>
          ) : (
            <p style={{ color: "#71717a" }}>Reading…</p>
          )}
        </div>
      </div>

      {/* Webview — the companion's own sandboxed OS */}
      <webview
        className="os-webview"
        src={require("../os-page.html").default}
        style={{
          position: "fixed",
          inset: 0,
          border: "none",
          zIndex: 1,
          display: "block",
        }}
        preload="scripts/os-preload.cjs"
        partition="room-os"
        allowpopups="no"
        sandbox="allow-forms allow-scripts allow-same-origin"
      />

      {/* Model status banner */}
      <div className="os-model-banner"
        style={{
          position: "absolute",
          bottom: 80,
          left: 20,
          background: "#09090b",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: 8px 12px,
          color: "#a1a1aa",
          fontSize: 11,
          zIndex: 2,
        }}>
        {state.companion.source === "ollama"
          ? state.companion.model
            ? `Ollama · ${state.companion.model}`
            : "Ollama · no model picked"
          : state.companion.source === "openai"
          ? state.companion.model
            ? `Your key · ${state.companion.model}`
            : "Your key · no key saved"
          : "No model"}
      </div>

      {/* Web address form */}
      <div className="os-input-wrapper"
        style={{
          position: "absolute",
          bottom: 20,
          right: 20,
          background: "#09090b",
          border: "1px solid var(--border)",
          borderRadius: 12,
          padding: 8px 10px,
          zIndex: 2,
        }}>
        <input
          type="text"
          value={pageInput}
          onChange={(e) => setPageInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && setIsRead(true)}
          style={{
            background: "transparent",
            border: "none",
            color: "#f4f2ed",
            fontSize: 12,
            outline: "none",
            width: "calc(100% - 130px)",
            fontFamily: "inherit",
          }}
        />
        <button
          style={{
            background: "transparent",
            border: "none",
            color: "#e6b58c",
            fontSize: 12,
            padding: 0,
          }}
        >
          ↗
        </button>
      </div>
    </body>
  );
}
