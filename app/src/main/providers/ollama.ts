// Ollama provider — talks to the local daemon over HTTP. Nothing leaves the machine.
import type { ChatMessage } from "../../shared/types";

export type StreamResult = {
  error?: string;
};

function base(host: string): string {
  const trimmed = (host || "http://127.0.0.1:11434").trim().replace(/\/+$/, "");
  return trimmed.startsWith("http") ? trimmed : `http://${trimmed}`;
}

export async function listModels(host: string, signal?: AbortSignal): Promise<string[]> {
  const res = await fetch(`${base(host)}/api/tags`, { signal });
  if (!res.ok) throw new Error(`Ollama answered ${res.status}`);
  const data = (await res.json()) as { models?: { name: string }[] };
  return (data.models ?? []).map((m) => m.name).sort();
}

export async function testSource(host: string): Promise<{ ok: boolean; models: string[]; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const models = await listModels(host, controller.signal);
    return { ok: true, models };
  } catch (err) {
    const message = controller.signal.aborted
      ? `Couldn't reach Ollama at ${base(host)}. Is it running? Try \`ollama serve\`.`
      : `Couldn't reach Ollama at ${base(host)}. Is it installed and running?`;
    return { ok: false, models: [], error: message };
  } finally {
    clearTimeout(timer);
  }
}

// Streams a chat completion from the local Ollama daemon.
// onDelta receives text fragments as they arrive.
export async function streamChat(opts: {
  host: string;
  model: string;
  messages: ChatMessage[];
  signal: AbortSignal;
  onDelta: (fragment: string) => void;
}): Promise<StreamResult> {
  const { host, model, messages, signal, onDelta } = opts;
  let res: Response;
  try {
    res = await fetch(`${base(host)}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, stream: true }),
      signal,
    });
  } catch (err) {
    if (signal.aborted) return {};
    return { error: `Couldn't reach Ollama at ${base(host)}. Is it running? Try \`ollama serve\`.` };
  }
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    if (res.status === 404) {
      return { error: `Ollama doesn't have a model called "${model}". Pull one: \`ollama pull ${model}\`.` };
    }
    return { error: `Ollama answered ${res.status}. ${detail.slice(0, 160)}`.trim() };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline: number;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (!line) continue;
        try {
          const chunk = JSON.parse(line) as { message?: { content?: string }; error?: string };
          if (chunk.error) return { error: chunk.error };
          if (chunk.message?.content) onDelta(chunk.message.content);
        } catch {
          // Partial line — ignore, the next chunk completes it.
        }
      }
    }
    return {};
  } catch (err) {
    if (signal.aborted) return {};
    return { error: "The stream from Ollama broke partway. Try again." };
  }
}
