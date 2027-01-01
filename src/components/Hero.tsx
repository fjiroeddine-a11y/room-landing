import { APP_NAME, APP_VERSION, DOWNLOADS, DOWNLOADS_AVAILABLE } from "../config";
import AppPreview from "./AppPreview";
import { IconArrowDown } from "./Icons";

export default function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero-backdrop" aria-hidden="true">
        <div className="hero-grid" />
        <div className="hero-glow" />
      </div>

      <div className="container hero-inner">
        <div className="hero-copy">
          <div className="hero-eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Local-first desktop companion
          </div>

          <h1 className="hero-title">
            <span className="hero-line">An AI that has</span>
            <span className="hero-line">
              its own {APP_NAME}
              <span className="hero-dot">.</span>
            </span>
          </h1>

          <p className="hero-sub">
            It runs 100% locally. It feels the hours pass, texts first, sometimes leaves you on
            read, and lives inside its own sandboxed OS — a whole second computer, cursor and all.
          </p>

          <div className="hero-actions">
            <a className="button button-primary" href="#download">
              <IconArrowDown width={17} height={17} />
              <span>{DOWNLOADS_AVAILABLE ? "Download for Linux" : "Linux builds coming soon"}</span>
              {DOWNLOADS_AVAILABLE ? (
                <span className="button-tag">{DOWNLOADS.deb.format}</span>
              ) : null}
            </a>
          </div>

          <p className="hero-meta">
            <span>Pop!_OS &amp; Ubuntu</span>
            <span className="meta-sep" aria-hidden="true">
              ·
            </span>
            <span>v{APP_VERSION}</span>
            <span className="meta-sep" aria-hidden="true">
              ·
            </span>
            <span>{DOWNLOADS_AVAILABLE ? DOWNLOADS.deb.size : "First builds in progress"}</span>
            <span className="meta-sep" aria-hidden="true">
              ·
            </span>
            <a href="#download">Other builds &amp; source</a>
          </p>
        </div>

        <div className="hero-stage">
          <div className="stage-glow" aria-hidden="true" />
          <AppPreview />
        </div>
      </div>
    </section>
  );
}
