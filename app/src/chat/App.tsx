import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChatMeta, ChatMessage, SettingsView } from "../shared/types";
import type { AppInfo } from "./bridge";
import { RichText } from "./markdown";
import { SettingsModal } from "./SettingsModal";

const HINTS = ["What can you do?", "Tell me about your computer.", "Water your plant for me."];

export function App() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [settings, setSettings] = useState<SettingsView | null>(null);
  const [chats, setChats] = useState<ChatMeta[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamText, setStreamText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showComputer, setShowComputer] = useState(true);
  const [webviewReady, setWebviewReady] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;

  const room = window.room;

  // ── Boot ────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!room) return;
      const appInfo = await room.appInfo();
      if (appInfo.smoke) {
        // Smoke mode drives the main-process self-test; don't touch user data here.
        await room.ready();
        return;
      }
      await room.ready();
      const current = await room.getSettings();
      let list = await room.listChats();
      if (list.length === 0) {
        const created = await room.newChat();
        list = [created];
      }
      if (cancelled) return;
      setInfo(appInfo);
      setSettings(current);
      setChats(list);
      const stored = localStorage.getItem("room:active-chat");
      const pick = list.find((c) => c.id === stored) ?? list[0];
      setActiveId(pick.id);
      setMessages(await room.loadChat(pick.id));
    })().catch((err) => console.error("boot", err));
    return () => {
      cancelled = true;
    };
  }, [room]);

  useEffect(() => {
    if (activeId) localStorage.setItem("room:active-chat", activeId);
  }, [activeId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, streamText]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        void newChat();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  // ── Chats ────────────────────────────────────────────────
  const newChat = useCallback(async () => {
    if (!room) return;
    const created = await room.newChat();
    setChats((prev) => [created, ...prev]);
    setActiveId(created.id);
    setMessages([]);
    setStreamText("");
    setNotice(null);
    composerRef.current?.focus();
  }, [room]);

  const selectChat = useCallback(
    async (id: string) => {
      if (!room || streaming) return;
      setActiveId(id);
      setMessages(await room.loadChat(id));
      setStreamText("");
      setNotice(null);
    },
    [room, streaming],
  );

  const removeChat = useCallback(
    async (id: string) => {
      if (!room) return;
      const remaining = await room.deleteChat(id);
      setChats(remaining);
      if (activeIdRef.current === id) {
        if (remaining.length > 0) {
          const next = remaining[0];
          setActiveId(next.id);
          setMessages(await room.loadChat(next.id));
        } else {
          const created = await room.newChat();
          setChats([created]);
          setActiveId(created.id);
          setMessages([]);
        }
      }
    },
    [room],
  );

  // ── Sending ─────────────────────────────────────────────
  const send = useCallback(async () => {
    if (!room || !activeId || streaming) return;
    const content = draft.trim();
    if (!content) return;
    setNotice(null);
    setDraft("");
    setStreaming(true);
    setMessages((prev) => [...prev, { role: "user", content, ts: Date.now() }]);
    setStreamText("");
    let acc = "";
    await room.send(activeId, content, {
      onDelta: (fragment) => {
        acc += fragment;
        setStreamText(acc);
      },
      onDone: (finalText, meta) => {
        setMessages((prev) => [...prev, { role: "assistant", content: finalText, ts: Date.now() }]);
        setStreamText("");
        setStreaming(false);
        if (meta) {
          setChats((prev) => {
            const updated = prev.map((c) => (c.id === meta.id ? { ...c, ...meta } : c));
            return updated.sort((a, b) => b.updatedAt - a.updatedAt);
          });
        }
      },
      onError: (error) => {
        setNotice(error);
        setStreamText("");
        setStreaming(false);
      },
    });
  }, [room, activeId, streaming, draft]);

  const stop = useCallback(() => {
    room?.stop();
    setStreaming(false);
    // Keep whatever arrived before the stop as the assistant message.
    if (streamText.trim()) {
      setMessages((prev) => [...prev, { role: "assistant", content: streamText, ts: Date.now() }]);
    }
    setStreamText("");
  }, [room, streamText]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  // ── The computer (webview) ───────────────────────────────
  const osSrc = useMemo(() => {
    if (!info) return null;
    return info.dev ? "http://localhost:5174/src/os/index.html" : "../os/index.html";
  }, [info]);

  useEffect(() => {
    // The webview needs its preload path before mount; it comes from main.
    if (info?.osPreloadPath) setWebviewReady(true);
  }, [info]);

  const modelLabel = useMemo(() => {
    if (!settings) return "…";
    if (settings.source === "ollama") return settings.ollamaModel ? `Ollama · ${settings.ollamaModel}` : "Ollama · pick a model";
    if (settings.source === "openai") return settings.openaiModel ? `Your key · ${settings.openaiModel}` : "Your key · pick a model";
    return "No model yet";
  }, [settings]);

  const sourceOk = settings?.source === "ollama" || settings?.source === "openai";

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-head">
          <span className="wordmark">room</span>
          <button className="new-chat" onClick={() => void newChat()} title="New chat (Ctrl+N)">
            + New chat
          </button>
        </div>
        <div className="chat-list">
          {chats.map((chat) => (
            <div
              key={chat.id}
              className={`chat-item ${chat.id === activeId ? "active" : ""}`}
              onClick={() => void selectChat(chat.id)}
            >
              <span className="chat-title">{chat.title}</span>
              <button
                className="chat-delete"
                title="Delete chat"
                onClick={(e) => {
                  e.stopPropagation();
                  void removeChat(chat.id);
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="sidebar-foot">
          <button className="foot-link" onClick={() => room?.revealData()}>
            Data folder
          </button>
          <span className="foot-version">{info ? `${info.name} ${info.version}` : ""}</span>
        </div>
      </aside>

      <main className="chat-pane">
        <header className="chat-header">
          <div className="header-left">
            <button className="model-chip" onClick={() => setShowSettings(true)} title="Model and data settings">
              <span className={`chip-dot ${sourceOk ? "on" : ""}`} />
              {modelLabel}
            </button>
          </div>
          <div className="header-right">
            <button
              className={`computer-toggle ${showComputer ? "on" : ""}`}
              onClick={() => setShowComputer((v) => !v)}
              title="Show or hide its computer"
            >
              Its computer
            </button>
          </div>
        </header>

        <div className="chat-scroll" ref={scrollRef}>
          {messages.length === 0 && !streamText && (
            <div className="empty-state">
              <div className="empty-glyph">
                <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
                  <rect x="0.75" y="0.75" width="22.5" height="22.5" rx="6.6" fill="#161619" stroke="rgba(255,255,255,0.16)" />
                  <path d="M7.3 17.2V9.8c0-1.4 1.1-2.5 2.5-2.5h7" fill="none" stroke="#f4f2ed" strokeWidth="1.75" strokeLinecap="round" />
                  <circle cx="16" cy="16" r="1.7" fill="#e6b58c" />
                </svg>
              </div>
              <h1>Say hi to room.</h1>
              <p>Everything stays on this machine unless you connect a cloud key.</p>
              <div className="hint-row">
                {HINTS.map((hint) => (
                  <button
                    key={hint}
                    className="hint-chip"
                    onClick={() => {
                      setDraft(hint);
                      composerRef.current?.focus();
                    }}
                  >
                    {hint}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message, i) => (
            <div key={i} className={`bubble-row ${message.role}`}>
              <div className="bubble">
                {message.role === "assistant" ? <RichText content={message.content} /> : message.content}
              </div>
            </div>
          ))}

          {(streamText || streaming) && (
            <div className="bubble-row assistant">
              <div className="bubble streaming">
                {streamText ? <RichText content={streamText} /> : <span className="thinking">room is thinking…</span>}
                <span className="caret" />
              </div>
            </div>
          )}

          {notice && (
            <div className="notice-row">
              <div className="notice">
                <span>{notice}</span>
                <button className="notice-dismiss" onClick={() => setNotice(null)}>
                  ×
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="composer">
          <textarea
            ref={composerRef}
            value={draft}
            placeholder={sourceOk ? "Message room…" : "Connect a model first — open the chip on the left of the header."}
            rows={1}
            onChange={(e) => {
              setDraft(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
            }}
            onKeyDown={onKeyDown}
          />
          {streaming ? (
            <button className="send stop" onClick={stop} title="Stop">
              ■
            </button>
          ) : (
            <button className="send" onClick={() => void send()} disabled={!draft.trim() || !activeId} title="Send (Enter)">
              ↗
            </button>
          )}
        </div>
      </main>

      {showComputer && (
        <section className="computer-pane" aria-label="Its computer">
          {webviewReady && osSrc ? (
            <webview
              className="computer-webview"
              src={osSrc}
              preload={info!.osPreloadPath}
              partition="room-os"
              allowpopups={false}
              webpreferences="contextIsolation=yes, sandbox=yes, nodeIntegration=no"
            />
          ) : (
            <div className="computer-loading">booting its computer…</div>
          )}
        </section>
      )}

      {showSettings && settings && (
        <SettingsModal
          settings={settings}
          info={info}
          onClose={() => setShowSettings(false)}
          onSaved={(next) => setSettings(next)}
          onReset={(createdId) => {
            if (!room) return;
            void room.listChats().then((list) => {
              setChats(list);
              setActiveId(createdId);
              setMessages([]);
              setStreamText("");
            });
          }}
        />
      )}
    </div>
  );
}
