// OpenAI-compatible provider — works with any /v1/chat/completions server:
// OpenAI, OpenRouter, Groq, Together, LM Studio, llama.cpp's server, etc.
// The API key stays on this machine (encrypted with the OS keychain when available).
import type { ChatMessage } from "../../shared/types";

function normalizeBase(raw: string): string {
  let base = (raw || "").trim().replace(/\/+$/, "");
  if (!base) base = "https://api.openai.com/v1";
  if (!/^https?:\/\//.test(base)) base = `https://${base}`;
  if (!/\/v\d+$/.test(base)) base = `${base}/v1`;
  return base;
}

export async function listModels(baseUrl: string, key: string, signal?: AbortSignal): Promise<string[]> {
  const res = await fetch(`${normalizeBase(baseUrl)}/models`, {
    headers: { Authorization: `Bearer ${key}` },
    signal,
  });
  if (!res.ok) throw new Error(`The server answered ${res.status}`);
  const data = (await res.json()) as { data?: { id: string }[] };
  return (data.data ?? []).map((m) => m.id).sort();
}

export async function testSource(baseUrl: string, key: string): Promise<{ ok: boolean; models: string[]; error?: string }> {
  if (!key) return { ok: false, models: [], error: "Add an API key first." };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const models = await listModels(baseUrl, key, controller.signal);
    return { ok: true, models };
  } catch (err) {
    if (controller.signal.aborted) return { ok: false, models: [], error: "The endpoint didn't answer in time." };
    return { ok: false, models: [], error: "Couldn't reach that endpoint with this key. Check the base URL and key." };
  } finally {
    clearTimeout(timer);
  }
}

// Streams from any OpenAI-compatible /chat/completions endpoint (SSE).
export async function streamChat(opts: {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  maxTokens?: number;
  signal: AbortSignal;
  onDelta: (fragment: string) => void;
}): Promise<{ error?: string }> {
  const { baseUrl, apiKey, model, messages, maxTokens, signal, onDelta } = opts;
  if (!apiKey) return { error: "No API key saved for this source yet." };
  if (!model) return { error: "Pick a model id for this source first." };

  let res: Response;
  try {
    res = await fetch(`${normalizeBase(baseUrl)}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        ...(maxTokens ? { max_tokens: maxTokens } : {}),
      }),
      signal,
    });
  } catch (err) {
    if (signal.aborted) return {};
    return { error: "Couldn't reach that endpoint. Check the base URL (it should usually end in /v1)." };
  }
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    if (res.status === 401 || res.status === 403) return { error: "That key was rejected (401/403)." };
    if (res.status === 404) return { error: `No model "${model}" at that endpoint (404).` };
    return { error: `The endpoint answered ${res.status}. ${detail.slice(0, 160)}`.trim() };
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
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") return {};
        try {
          const chunk = JSON.parse(payload) as {
            choices?: { delta?: { content?: string } }[];
            error?: { message?: string };
          };
          if (chunk.error?.message) return { error: chunk.error.message };
          const fragment = chunk.choices?.[0]?.delta?.content;
          if (fragment) onDelta(fragment);
        } catch {
          // Partial or keep-alive line.
        }
      }
    }
    return {};
  } catch (err) {
    if (signal.aborted) return {};
    return { error: "The stream broke partway. Try again." };
  }
}
