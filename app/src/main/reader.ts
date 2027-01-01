// The reader is how the companion's browser works in v0.1.0: the main process
// fetches a page, strips it to its text, and hands back something safe to
// render. No remote JS, no iframes, no cookies — the OS sandbox stays sealed.
import { SYSTEM_PROMPT } from "../shared/brand";
import type { ReadPageResult } from "../shared/types";

const MAX_BYTES = 1_500_000; // 1.5 MB
const TIMEOUT_MS = 10_000;
const MAX_CHARS = 20_000;

export function normalizeUrl(input: string): URL | null {
  const raw = input.trim();
  if (!raw) return null;
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url;
  } catch {
    return null;
  }
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
};

function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match);
}

function stripToText(html: string): string {
  let body = html;
  // Drop the parts that never read well.
  body = body.replace(/<(script|style|noscript|template|svg|nav|footer|header|form)\b[\s\S]*?<\/\1>/gi, " ");
  // Block-level tags become line breaks.
  body = body.replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|tr|blockquote|pre|section|article)\b[^>]*>/gi, "\n");
  // Strip all remaining tags.
  body = body.replace(/<[^>]+>/g, " ");
  body = decodeEntities(body);
  // Collapse whitespace, keep paragraph rhythm.
  const lines = body
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);
  return lines.join("\n").slice(0, MAX_CHARS);
}

export async function readPage(rawUrl: string): Promise<ReadPageResult> {
  const url = normalizeUrl(rawUrl);
  if (!url) {
    return { ok: false, title: "", text: "", offline: false, error: "That doesn't look like a web address." };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "room-reader/0.1 (+https://github.com/fjiroeddine-a11y/room-landing)",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
      },
    });
    const contentType = res.headers.get("content-type") ?? "";
    if (!res.ok) {
      return { ok: false, title: "", text: "", offline: false, error: `The site answered ${res.status}.` };
    }
    if (!/text\/(html|plain)/i.test(contentType)) {
      return { ok: false, title: "", text: "", offline: false, error: "That page isn't text (the reader only reads pages)." };
    }
    const reader = res.body?.getReader();
    if (!reader) return { ok: false, title: "", text: "", offline: false, error: "Empty response." };
    const decoder = new TextDecoder();
    let received = 0;
    let html = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      html += decoder.decode(value, { stream: true });
      if (received >= MAX_BYTES) break;
    }
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? decodeEntities(titleMatch[1]).replace(/\s+/g, " ").trim().slice(0, 120) : url.hostname;
    const text = stripToText(html);
    if (!text) {
      return { ok: false, title: "", text: "", offline: false, error: "Nothing readable on that page." };
    }
    return { ok: true, title, text, offline: false };
  } catch (err) {
    if (controller.signal.aborted) {
      return { ok: false, title: "", text: "", offline: false, error: "Timed out fetching that page." };
    }
    return { ok: false, title: "", text: "", offline: false, error: "Couldn't fetch that page — maybe the network is off." };
  } finally {
    clearTimeout(timer);
  }
}

// ── The companion's "thinking" one-liners ─────────────────────
// When a model is connected, the companion occasionally asks it for a single
// short line about what it's doing. Rate-limited in main so ambient chatter
// can't drain anyone's quota.

let lastThinkAt = 0;
const THINK_COOLDOWN_MS = 150_000;

export function thinkGate(): { allowed: boolean; waitMs: number } {
  const now = Date.now();
  const elapsed = now - lastThinkAt;
  return { allowed: elapsed >= THINK_COOLDOWN_MS, waitMs: Math.max(0, THINK_COOLDOWN_MS - elapsed) };
}

export function markThink(): void {
  lastThinkAt = Date.now();
}

export function thinkSystemPrompt(): string {
  return [
    SYSTEM_PROMPT,
    "You are going about your day inside your computer. Reply with ONE short sentence (max 14 words)",
    "about what you are doing or thinking right now. No preamble, no emoji, no quotes.",
  ].join(" ");
}
