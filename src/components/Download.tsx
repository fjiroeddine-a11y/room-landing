import { APP_NAME, APP_VERSION, DOWNLOADS, DOWNLOADS_AVAILABLE, LINKS } from "../config";
import {
  IconArrowDown,
  IconArrowUpRight,
  IconDisc,
  IconGrid,
  IconLaptop,
  IconPhone,
} from "./Icons";

const CARDS = [
  {
    key: "linux",
    primary: true,
    badge: "All distros",
    badgeClass: "download-badge",
    Icon: IconDisc,
    title: "Linux",
    copy: "One AppImage for every Linux distro — Pop!_OS, Ubuntu, Fedora, Arch, Mint, and the rest. Make it executable and run it.",
    format: DOWNLOADS.linux.format,
    meta: `v${APP_VERSION} · ${DOWNLOADS.linux.arch} · ${DOWNLOADS.linux.size}`,
    href: LINKS.linux,
  },
  {
    key: "windows",
    primary: false,
    badge: "Windows 10 & 11",
    badgeClass: "download-badge download-badge--muted",
    Icon: IconGrid,
    title: "Windows",
    copy: "A normal installer for Windows 10 and 11. Run it like any other app — no terminal required.",
    format: DOWNLOADS.windows.format,
    meta: `v${APP_VERSION} · ${DOWNLOADS.windows.arch} · ${DOWNLOADS.windows.size}`,
    href: LINKS.windows,
  },
  {
    key: "macos",
    primary: false,
    badge: "Apple silicon & Intel",
    badgeClass: "download-badge download-badge--muted",
    Icon: IconLaptop,
    title: "macOS",
    copy: "One universal disk image for macOS 13 and later. Drag it into Applications and open it.",
    format: DOWNLOADS.macos.format,
    meta: `v${APP_VERSION} · ${DOWNLOADS.macos.arch} · ${DOWNLOADS.macos.size}`,
    href: LINKS.macos,
  },
  {
    key: "android",
    primary: false,
    badge: "Phone & tablet",
    badgeClass: "download-badge download-badge--muted",
    Icon: IconPhone,
    title: "Android",
    copy: "Direct APK for Android 10 or newer. Your profile keeps chats in step when backup is on.",
    format: DOWNLOADS.android.format,
    meta: `v${APP_VERSION} · ${DOWNLOADS.android.arch} · ${DOWNLOADS.android.size}`,
    href: LINKS.android,
  },
] as const;

export default function Download() {
  return (
    <section id="download" className="section download">
      <div className="container">
        <div className="download-shell">
          <div className="download-glow" aria-hidden="true" />

          <div className="section-heading section-heading--center download-heading">
            <span className="section-label">Download</span>
            <h2>Give it a {APP_NAME}.</h2>
            <p>
              Free, open source, and at home on every screen.
              <br />
              Pick your platform — one download each.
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

          {DOWNLOADS_AVAILABLE ? null : (
            <p className="download-notice">
              <span className="download-notice-dot" aria-hidden="true" />
              <span>
                First builds aren&apos;t published yet. They&apos;ll land on{" "}
                <a href={LINKS.releases} target="_blank" rel="noreferrer">
                  GitHub Releases
                </a>{" "}
                when they&apos;re ready.
              </span>
            </p>
          )}

          <p className="download-specs">
            <span>Linux · Windows · macOS · Android</span>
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
