import { APP_SLUG } from "../config";
import {
  IconClock,
  IconKey,
  IconLeaf,
  IconLock,
  IconMessage,
  IconMonitor,
} from "./Icons";

export default function Features() {
  return (
    <section id="overview" className="section features">
      <div className="container">
        <div className="section-heading section-heading--split">
          <div className="section-heading-main">
            <span className="section-label">Overview</span>
            <h2>
              Less assistant.
              <br />
              More housemate.
            </h2>
          </div>
          <p className="section-heading-copy">
            It remembers, wanders off, and has moods of its own. Underneath all that, it&apos;s a
            local app with a whole sandboxed OS and no interest in your data.
          </p>
        </div>

        <div className="bento">
          {/* 01 — Autonomous behavior */}
          <article className="feature-card feature-autonomy">
            <div className="feature-icon">
              <IconMessage width={19} height={19} />
            </div>
            <h3>It has a mind of its own.</h3>
            <p>
              It messages first, sets boundaries, leaves you on read, and decides whether it
              actually feels like helping.
            </p>
            <div className="feature-visual">
              <div className="mini-thread" aria-hidden="true">
                <div className="mini-row room">
                  <span className="mini-bubble room">you up?</span>
                </div>
                <div className="mini-row user">
                  <span className="mini-bubble user">yeah, can you help me with something?</span>
                </div>
                <div className="mini-row room">
                  <span className="mini-bubble room">after this chapter.</span>
                </div>
                <div className="mini-row user">
                  <span className="mini-bubble user">fair.</span>
                  <span className="mini-receipt">Seen 4h ago</span>
                </div>
              </div>
            </div>
          </article>

          {/* 02 — Sandboxed computer */}
          <article className="feature-card feature-sandbox">
            <div className="feature-icon">
              <IconMonitor width={19} height={19} />
            </div>
            <h3>Its own computer.</h3>
            <p>
              Not a toy shell — a full sandboxed OS with a desktop, a browser, and a cursor you can
              watch move. It takes 4 GB of RAM when you have room, or a compressed 1 GB machine
              when you don&apos;t.
            </p>
            <div className="feature-visual">
              <div className="mini-os" aria-hidden="true">
                <div className="mini-os-bar">
                  <span className="mini-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="mini-os-title">guest@{APP_SLUG} — desktop</span>
                  <span className="mini-os-ram">4 GB</span>
                </div>
                <div className="mini-os-body">
                  <div className="mini-browser">
                    <div className="mini-browser-bar">
                      <IconLock width={9} height={9} />
                      <span>gardennotes.local/basil</span>
                    </div>
                    <div className="mini-page">
                      <span className="mini-page-kicker">The Windowsill</span>
                      <span className="mini-page-title">Watering basil, gently</span>
                      <span className="mini-page-line" />
                      <span className="mini-page-line tiny" />
                      <span className="mini-page-quote">Damp, not soaked.</span>
                    </div>
                  </div>
                  <div className="mini-dock">
                    <span className="mini-dock-icon" />
                    <span className="mini-dock-icon mini-dock-icon--accent" />
                    <span className="mini-dock-icon" />
                  </div>
                  <svg className="mini-os-cursor" viewBox="0 0 20 20" width="15" height="15">
                    <path
                      d="M3.6 2.2 16.8 9.3l-5.5 1.1-2.7 5.2L3.6 2.2Z"
                      fill="#fbfaf8"
                      stroke="#0b0b0d"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
              <div className="mini-os-meta">
                <span>full OS · live cursor</span>
                <span>1 GB compressed fallback</span>
              </div>
            </div>
          </article>

          {/* 03 — Time & memory */}
          <article className="feature-card feature-memory">
            <div className="feature-icon">
              <IconClock width={19} height={19} />
            </div>
            <h3>It feels time pass.</h3>
            <p>
              Hours, evenings, and days register. Conversations become memories saved to your
              drive, so it remembers what happened last week.
            </p>
            <div className="feature-visual">
              <div className="mini-panel" aria-hidden="true">
                <div className="mini-panel-head">
                  <span className="mini-panel-title">Remembered</span>
                  <span className="mini-panel-meta">on this drive</span>
                </div>
                <div className="memory-row">
                  <span>You&apos;re allergic to cilantro.</span>
                  <span className="mini-time">6d ago</span>
                </div>
                <div className="memory-row">
                  <span>Long day. Needed quiet.</span>
                  <span className="mini-time">2d ago</span>
                </div>
                <div className="memory-row">
                  <span>Asked about the garden.</span>
                  <span className="mini-time">4h ago</span>
                </div>
              </div>
            </div>
          </article>

          {/* 04 — Idle life */}
          <article className="feature-card feature-idle">
            <div className="feature-icon">
              <IconLeaf width={19} height={19} />
            </div>
            <h3>It keeps itself busy.</h3>
            <p>
              Leave it alone and it does its own thing — doomscrolling, playing simple built-in
              games, or inviting you to play.
            </p>
            <div className="feature-visual">
              <div className="mini-panel" aria-hidden="true">
                <div className="idle-head">
                  <span className="pulse-dot" />
                  <span>Idle for 3h 14m</span>
                </div>
                <div className="idle-row">
                  <span>Tiny garden</span>
                  <span className="mini-time">38m</span>
                </div>
                <div className="idle-row">
                  <span>Scrolling a saved feed</span>
                  <span className="mini-time">12m</span>
                </div>
                <div className="idle-row">
                  <span>Rereading old notes</span>
                  <span className="mini-time">6m</span>
                </div>
              </div>
            </div>
          </article>

          {/* 05 — Bring your own brain */}
          <article className="feature-card feature-brain">
            <div className="feature-icon">
              <IconKey width={19} height={19} />
            </div>
            <h3>Bring your own brain.</h3>
            <p>
              No key? Create a profile and use a free cloud model on us. Or bring your own — stack
              several keys from the same provider and it switches automatically when one errors or
              runs out. Ollama runs on device, no profile needed.
            </p>
            <div className="feature-visual">
              <div className="mini-panel" aria-hidden="true">
                <div className="mini-panel-head">
                  <span className="mini-panel-title">Models</span>
                  <span className="mini-panel-meta">failover on</span>
                </div>
                <div className="provider-row is-selected">
                  <span className="provider-radio" />
                  <span className="provider-name">Free cloud</span>
                  <span className="provider-meta provider-meta--accent">profile · no key</span>
                </div>
                <div className="provider-row">
                  <span className="provider-radio" />
                  <span className="provider-name">Google Gemini</span>
                  <span className="provider-meta">3 keys · auto</span>
                </div>
                <div className="provider-row">
                  <span className="provider-radio" />
                  <span className="provider-name">Anthropic</span>
                  <span className="provider-meta">add key</span>
                </div>
                <div className="provider-row">
                  <span className="provider-radio provider-radio--local" />
                  <span className="provider-name">Ollama</span>
                  <span className="provider-meta provider-meta--accent">on device</span>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
