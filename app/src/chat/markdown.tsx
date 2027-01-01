// Markdown-lite rendering for chat bubbles: fenced code blocks, inline `code`,
// **bold**, and paragraphs. Deliberately small — no raw HTML, ever.
import React from "react";

function Inline({ text }: { text: string }): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const re = /(`[^`\n]+`|\*\*[^*\n]+\*\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const token = match[0];
    if (token.startsWith("`")) {
      parts.push(
        <code className="inline-code" key={key++}>
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      parts.push(
        <strong key={key++}>{token.slice(2, -2)}</strong>,
      );
    }
    last = match.index + token.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function Paragraphs({ text }: { text: string }): React.ReactNode[] {
  return text
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para, i) => {
      // Single newlines inside a paragraph stay as line breaks.
      const lines = para.split("\n");
      return (
        <p key={i}>
          {lines.map((line, j) => (
            <React.Fragment key={j}>
              {j > 0 && <br />}
              <Inline text={line} />
            </React.Fragment>
          ))}
        </p>
      );
    });
}

export function RichText({ content }: { content: string }): React.ReactNode {
  const blocks: React.ReactNode[] = [];
  const fence = /```(\w*)\n?([\s\S]*?)(?:```|$)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = fence.exec(content)) !== null) {
    if (match.index > last) {
      blocks.push(...Paragraphs({ text: content.slice(last, match.index) }));
    }
    const code = match[2] ?? "";
    blocks.push(
      <pre key={key++} className="code-block">
        <code>{code.replace(/\n$/, "")}</code>
      </pre>,
    );
    last = match.index + match[0].length;
  }
  if (last < content.length) {
    blocks.push(...Paragraphs({ text: content.slice(last) }));
  }
  return <>{blocks}</>;
}
