// Settings modal — model source (local Ollama or your own OpenAI-compatible
// key) and the honest data controls. The "free cloud" source is intentionally
// shown as not-yet: the relay server doesn't exist yet.
import React, { useState } from "react";
import type { SettingsView, SourceTestResult } from "../shared/types";
import type { AppInfo, RoomBridge, SettingsPatch } from "./bridge";

type Props = {
  settings: SettingsView;
  info: AppInfo | null;
  onClose(): void;
  onSaved(next: SettingsView): void;
  onReset(createdId: string): void;
};

export function SettingsModal({ settings, info, onClose, onSaved, onReset }: Props) {
  const room: RoomBridge | undefined = window.room;
  const [tab, setTab] = useState<"model" | "data">("model");

  const [source, setSource] = useState<SettingsView["source"]>(settings.source);
  const [ollamaHost, setOllamaHost] = useState(settings.ollamaHost || "http://127.0.0.1:11434");
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaModel, setOllamaModel] = useState(settings.ollamaModel);
  const [ollamaTest, setOllamaTest] = useState<SourceTestResult | null>(null);
  const [ollamaBusy, setOllamaBusy] = useState(false);

  const [openaiBaseUrl, setOpenaiBaseUrl] = useState(settings.openaiBaseUrl || "https://api.openai.com/v1");
  const [openaiModel, setOpenaiModel] = useState(settings.openaiModel || "");
  const [apiKey, setApiKey] = useState("");
  const [openaiTest, setOpenaiTest] = useState<SourceTestResult | null>(null);
  const [openaiBusy, setOpenaiBusy] = useState(false);
  const [keyNote, setKeyNote] = useState<string | null>(null);

  const [confirmClear, setConfirmClear] = useState(false);

  const patch = async (p: SettingsPatch) => {
    if (!room) return;
    const next = await room.setSettings(p);
    onSaved(next);
  };

  const testOllama = async () => {
    if (!room) return;
    setOllamaBusy(true);
    setOllamaTest(null);
    await patch({ source: "ollama", ollamaHost, ollamaModel });
    const result = await room.testSource("ollama");
    setOllamaTest(result);
    setOllamaModels(result.models);
    setOllamaBusy(false);
  };

  const pickOllamaModel = async (model: string) => {
    setOllamaModel(model);
    await patch({ source: "ollama", ollamaHost, ollamaModel: model });
  };

  const testOpenai = async () => {
    if (!room) return;
    setOpenaiBusy(true);
    setOpenaiTest(null);
    await patch({ source: "openai", openaiBaseUrl, openaiModel });
    let next: SettingsView | null = null;
    if (apiKey.trim()) {
      next = await room.setKey(apiKey.trim());
      setApiKey("");
      onSaved(next);
      setKeyNote(
        next.keyPlaintext
          ? "Saved — this machine has no OS keychain, so the key is stored in plain text locally."
          : "Saved in your OS keychain.",
      );
    }
    const result = await room.testSource("openai");
    setOpenaiTest(result);
    if (result.models.length > 0 && !openaiModel) {
      await patch({ source: "openai", openaiBaseUrl, openaiModel: result.models[0] });
    }
    setOpenaiBusy(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Settings">
        <div className="modal-head">
          <div className="modal-tabs">
            <button className={tab === "model" ? "on" : ""} onClick={() => setTab("model")}>
              Model
            </button>
            <button className={tab === "data" ? "on" : ""} onClick={() => setTab("data")}>
              Your data
            </button>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close settings">
            ×
          </button>
        </div>

        {tab === "model" && (
          <div className="modal-body">
            <p className="modal-intro">Where room thinks. Local first — pick a source, or keep it disconnected.</p>

            <div className={`source-card ${source === "none" ? "selected" : ""}`}>
              <label className="source-row">
                <input
                  type="radio"
                  name="source"
                  checked={source === "none"}
                  onChange={() => {
                    setSource("none");
                    void patch({ source: "none" });
                  }}
                />
                <span>
                  <strong>Nothing yet</strong>
                  <small>room chats only after you connect a model.</small>
                </span>
              </label>
            </div>

            <div className={`source-card ${source === "ollama" ? "selected" : ""}`}>
              <label className="source-row">
                <input
                  type="radio"
                  name="source"
                  checked={source === "ollama"}
                  onChange={() => {
                    setSource("ollama");
                    void patch({ source: "ollama", ollamaHost });
                  }}
                />
                <span>
                  <strong>Ollama — local, no key, no account</strong>
                  <small>Runs on this machine. Nothing leaves it.</small>
                </span>
              </label>
              {source === "ollama" && (
                <div className="source-fields">
                  <div className="field-row">
                    <label htmlFor="ollama-host">Host</label>
                    <input
                      id="ollama-host"
                      value={ollamaHost}
                      onChange={(e) => setOllamaHost(e.target.value)}
                      placeholder="http://127.0.0.1:11434"
                    />
                    <button className="field-action" onClick={() => void testOllama()} disabled={ollamaBusy}>
                      {ollamaBusy ? "Looking…" : "Find models"}
                    </button>
                  </div>
                  {ollamaModels.length > 0 && (
                    <div className="field-row">
                      <label htmlFor="ollama-model">Model</label>
                      <select
                        id="ollama-model"
                        value={ollamaModel}
                        onChange={(e) => void pickOllamaModel(e.target.value)}
                      >
                        <option value="">Pick a model…</option>
                        {ollamaModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {ollamaTest && (
                    <p className={`source-test ${ollamaTest.ok ? "ok" : "bad"}`}>
                      {ollamaTest.ok
                        ? `Found ${ollamaTest.models.length} model${ollamaTest.models.length === 1 ? "" : "s"}.`
                        : ollamaTest.error}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className={`source-card ${source === "openai" ? "selected" : ""}`}>
              <label className="source-row">
                <input
                  type="radio"
                  name="source"
                  checked={source === "openai"}
                  onChange={() => {
                    setSource("openai");
                    void patch({ source: "openai", openaiBaseUrl });
                  }}
                />
                <span>
                  <strong>My own key — OpenAI-compatible</strong>
                  <small>OpenAI, OpenRouter, Groq, LM Studio… requests go to that endpoint only.</small>
                </span>
              </label>
              {source === "openai" && (
                <div className="source-fields">
                  <div className="field-row">
                    <label htmlFor="openai-base">Base URL</label>
                    <input
                      id="openai-base"
                      value={openaiBaseUrl}
                      onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                      placeholder="https://api.openai.com/v1"
                    />
                  </div>
                  <div className="field-row">
                    <label htmlFor="openai-model">Model id</label>
                    <input
                      id="openai-model"
                      value={openaiModel}
                      onChange={(e) => setOpenaiModel(e.target.value)}
                      placeholder="gpt-4o-mini"
                    />
                  </div>
                  <div className="field-row">
                    <label htmlFor="openai-key">API key</label>
                    <input
                      id="openai-key"
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={
                        settings.hasKey
                          ? `Saved (${settings.keyPreview}) — type to replace`
                          : "sk-…"
                      }
                    />
                    <button className="field-action" onClick={() => void testOpenai()} disabled={openaiBusy}>
                      {openaiBusy ? "Checking…" : "Save + test"}
                    </button>
                  </div>
                  {keyNote && <p className="source-test ok">{keyNote}</p>}
                  {settings.keyPlaintext && !keyNote && (
                    <p className="source-test warn">
                      This machine can't use the OS keychain, so the key is stored in plain text locally.
                    </p>
                  )}
                  {openaiTest && (
                    <p className={`source-test ${openaiTest.ok ? "ok" : "bad"}`}>
                      {openaiTest.ok
                        ? `Key works — ${openaiTest.models.length} models available.`
                        : openaiTest.error}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="source-card disabled" title="The free cloud relay isn't running yet.">
              <div className="source-row">
                <input type="radio" name="source" disabled />
                <span>
                  <strong>Free cloud model</strong>
                  <small>Coming soon — needs the relay server and a profile first.</small>
                </span>
              </div>
            </div>
          </div>
        )}

        {tab === "data" && (
          <div className="modal-body">
            <p className="modal-intro">Local-first. Everything below lives in one folder on this machine.</p>

            <div className="data-block">
              <h3>Where your data lives</h3>
              <p className="mono-path">{info?.dataPath ?? "…"}</p>
              <div className="data-actions">
                <button onClick={() => room?.revealData()}>Open the folder</button>
              </div>
              <p className="data-note">
                Chats are plain JSONL files you can read with anything. Settings hold your model config; the API key uses
                the OS keychain when this machine has one.
              </p>
            </div>

            <div className="data-block">
              <h3>Current chat</h3>
              <div className="data-actions">
                <button
                  onClick={async () => {
                    const active = localStorage.getItem("room:active-chat");
                    if (active && room) await room.exportChat(active);
                  }}
                >
                  Export as Markdown
                </button>
              </div>
            </div>

            <div className="data-block danger">
              <h3>Delete everything</h3>
              <p className="data-note">Removes every chat from this machine. Its plant survives.</p>
              <div className="data-actions">
                {!confirmClear ? (
                  <button className="danger-btn" onClick={() => setConfirmClear(true)}>
                    Clear all chats…
                  </button>
                ) : (
                  <button
                    className="danger-btn confirm"
                    onClick={async () => {
                      if (!room) return;
                      await room.clearAllChats();
                      const created = await room.newChat();
                      onReset(created.id);
                      setConfirmClear(false);
                      onClose();
                    }}
                  >
                    Yes, delete them all
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
