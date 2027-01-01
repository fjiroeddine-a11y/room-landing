import { useEffect, useRef, useState } from "react";
import { APP_NAME, APP_VERSION, DOWNLOADS, DOWNLOADS_AVAILABLE, LINKS } from "../config";
import {
  IconArrowDown,
  IconArrowUpRight,
  IconCheck,
  IconCopy,
  IconDisc,
  IconPackage,
  IconTerminal,
} from "./Icons";

// Shown on two lines on small screens so the full command stays readable.
// The leading flags stay on the first line; the URL and pipe stay together.
const INSTALL_TOKENS = LINKS.install.split(" ");
const INSTALL_LEAD = INSTALL_TOKENS.slice(0, 2).join(" ");
const [INSTALL_URL = "", ...INSTALL_TAIL] = INSTALL_TOKENS.slice(2);
const INSTALL_PIPE = INSTALL_TAIL.join(" ");

const CARDS = [
  {
    key: "deb",
    primary: true,
    badge: "Recommended",
    badgeClass: "download-badge",
    Icon: IconPackage,
    title: "Pop!_OS & Ubuntu",
    copy: "Installs like a native app. Built for Pop!_OS 22.04+ and Ubuntu 24.04+ on x86_64.",
    format: DOWNLOADS.deb.format,
    meta: `v${APP_VERSION} · ${DOWNLOADS.deb.arch} · ${DOWNLOADS.deb.size}`,
    href: LINKS.deb,
  },
  {
    key: "appimage",
    primary: false,
    badge: "Portable",
    badgeClass: "download-badge download-badge--muted",
    Icon: IconDisc,
    title: "Any Linux distro",
    copy: "One portable file. Make it executable, run it, and it's home. Nothing to install.",
    format: DOWNLOADS.appImage.format,
    meta: `v${APP_VERSION} · ${DOWNLOADS.appImage.arch} · ${DOWNLOADS.appImage.size}`,
    href: LINKS.appImage,
  },
] as const;

async function writeToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy path below.
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export default function Download() {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    },
    [],
  );

  const handleCopy = async () => {
    const didCopy = await writeToClipboard(LINKS.install);
    if (!didCopy) return;

    setCopied(true);
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section id="download" className="section download">
      <div className="container">
        <div className="download-shell">
          <div className="download-glow" aria-hidden="true" />

          <div className="section-heading section-heading--center download-heading">
            <span className="section-label">Download</span>
            <h2>Give it a {APP_NAME}.</h2>
            <p>
              Free, open source, and built for Linux first.
              <br />
              Pick whichever fits your machine.
            </p>
          </div>

          <div className="download-grid">
            {CARDS.map((card) => {
              const CardIcon = card.Icon;
              const className = `download-card${card.primary ? " download-card--primary" : ""}${
                DOWNLOADS_AVAILABLE ? "" : " is-pending"
              }`;
              const inner = (
                <>
                  <div className="download-card-top">
                    <span className="download-icon">
                      <CardIcon width={20} height={20} />
                    </span>
                    <span className={card.badgeClass}>{card.badge}</span>
                  </div>

                  <div className="download-card-main">
                    <span
                      className={`download-format${
                        card.primary ? "" : " download-format--muted"
                      } mono`}
                    >
                      {card.format}
                    </span>
                    <h3>{card.title}</h3>
                    <p>{card.copy}</p>
                  </div>

                  <div className="download-card-foot">
                    <span className="download-meta mono">{card.meta}</span>
                    {DOWNLOADS_AVAILABLE ? (
                      <span className="download-cta">
                        Download
                        <IconArrowDown width={15} height={15} />
                      </span>
                    ) : (
                      <span className="download-pending-tag">Coming soon</span>
                    )}
                  </div>
                </>
              );

              return DOWNLOADS_AVAILABLE ? (
                <a key={card.key} className={className} href={card.href}>
                  {inner}
                </a>
              ) : (
                <div key={card.key} className={className}>
                  {inner}
                </div>
              );
            })}
          </div>

          {DOWNLOADS_AVAILABLE ? (
            <div className="install-wrap">
              <div className="install-caption">
                <IconTerminal width={15} height={15} />
                <span>Or install with one line</span>
              </div>
              <div className="install-bar">
                <span className="install-prompt mono" aria-hidden="true">
                  $
                </span>
                <code>
                  <span className="install-line">{INSTALL_LEAD}</span>{" "}
                  <span className="install-line">
                    {INSTALL_URL}
                    {INSTALL_PIPE ? (
                      <>
                        {" "}
                        <span className="install-pipe">{INSTALL_PIPE}</span>
                      </>
                    ) : null}
                  </span>
                </code>
                <button
                  type="button"
                  className={`copy-button${copied ? " is-copied" : ""}`}
                  onClick={handleCopy}
                  aria-label="Copy install command to clipboard"
                >
                  {copied ? (
                    <IconCheck width={15} height={15} />
                  ) : (
                    <IconCopy width={15} height={15} />
                  )}
                  <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="download-notice">
              <span className="download-notice-dot" aria-hidden="true" />
              <span>
                First Linux builds aren&apos;t published yet. They&apos;ll land on{" "}
                <a href={LINKS.releases} target="_blank" rel="noreferrer">
                  GitHub Releases
                </a>{" "}
                when they&apos;re ready.
              </span>
            </p>
          )}

          <p className="download-specs">
            <span>x86_64 Linux</span>
            <span aria-hidden="true">·</span>
            <span>8 GB RAM recommended</span>
            <span aria-hidden="true">·</span>
            <span>its OS uses 4 GB, or 1 GB compressed</span>
          </p>

          <p className="download-source">
            Prefer to build it yourself?{" "}
            <a href={LINKS.source} target="_blank" rel="noreferrer">
              Visit the repository
              <IconArrowUpRight width={13} height={13} />
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
