import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { APP_NAME, APP_SLUG } from "../config";
import {
  IconArrowUp,
  IconDroplet,
  IconGlobe,
  IconLeaf,
  IconLock,
  IconPulse,
  IconTerminal,
  LogoMark,
} from "./Icons";

type TabId = "browser" | "terminal" | "game" | "activity";

const TABS: { id: TabId; label: string; Icon: typeof IconTerminal }[] = [
  { id: "browser", label: "Browser", Icon: IconGlobe },
  { id: "terminal", label: "Terminal", Icon: IconTerminal },
  { id: "game", label: "Game", Icon: IconLeaf },
  { id: "activity", label: "Activity", Icon: IconPulse },
];

/* ── Chat ───────────────────────────────────────────────────── */

type ChatMessage = {
  id: number;
  from: "user" | "room";
  text: string;
  receipt?: string;
};

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 1,
    from: "room",
    text: "the basil bloomed. you missed it.",
  },
  {
    id: 2,
    from: "user",
    text: "no way. can i see?",
    receipt: "Seen 4h ago",
  },
];

function ChatMock() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState("");
  const threadRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(3);
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
    },
    [],
  );

  const scrollToLatest = () => {
    window.requestAnimationFrame(() => {
      const thread = threadRef.current;
      if (!thread) return;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      thread.scrollTo({
        top: thread.scrollHeight,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    const id = nextId.current++;
    setDraft("");
    setMessages((current) => [...current, { id, from: "user", text, receipt: "Delivered" }]);
    scrollToLatest();

    const timer = window.setTimeout(() => {
      setMessages((current) =>
        current.map((message) =>
          message.id === id ? { ...message, receipt: "Seen just now" } : message,
        ),
      );
      scrollToLatest();
    }, 1200);
    timers.current.push(timer);
  };

  return (
    <section className="chat-pane" aria-label={`Chat with ${APP_NAME}`}>
      <header className="chat-head">
        <div className="avatar">
          <LogoMark size={36} />
          <span className="avatar-presence" aria-hidden="true" />
        </div>
        <div className="chat-identity">
          <span className="chat-name">{APP_NAME}</span>
          <span className="chat-status">
            <span className="status-dot" aria-hidden="true" />
            In its {APP_NAME} · runs locally
          </span>
        </div>
      </header>

      <div
        className="thread"
        ref={threadRef}
        aria-label={`Conversation with ${APP_NAME}`}
        aria-live="polite"
      >
        <div className="day-chip">Yesterday, 21:42</div>
        {messages.map((message) =>
          message.from === "room" ? (
            <div className="msg-row room" key={message.id}>
              <div className="bubble">{message.text}</div>
            </div>
          ) : (
            <div className="msg-row user" key={message.id}>
              <div className="bubble">{message.text}</div>
              {message.receipt ? <span className="receipt">{message.receipt}</span> : null}
            </div>
          ),
        )}
      </div>

      <div className="composer">
        <form className="composer-form" onSubmit={handleSubmit}>
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={`Message ${APP_NAME}…`}
            aria-label={`Message ${APP_NAME} (preview)`}
            maxLength={140}
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="submit"
            className="send-button"
            aria-label="Send message"
            disabled={!draft.trim()}
          >
            <IconArrowUp width={15} height={15} />
          </button>
        </form>
      </div>
    </section>
  );
}

/* ── Browser tab ────────────────────────────────────────────── */

function BrowserView() {
  return (
    <div className="browser">
      <div className="browser-bar">
        <span className="browser-nav" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="12" height="12">
            <path
              d="M10 3.5 5.5 8l4.5 4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <svg viewBox="0 0 16 16" width="12" height="12">
            <path
              d="m6 3.5 4.5 4.5L6 12.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <div className="browser-url">
          <IconLock width={10} height={10} />
          <span>gardennotes.local/basil</span>
        </div>
        <span className="browser-live">
          <span className="live-dot" aria-hidden="true" />
          reading
        </span>
      </div>

      <div className="browser-page">
        <div className="browser-site">
          <span className="browser-site-name">The Windowsill</span>
          <span className="browser-site-meta">Gardening · 4 min read</span>
        </div>
        <p className="browser-headline">How often should you water basil?</p>
        <p className="browser-copy">
          Basil likes its soil damp, not soaked. Water in the morning, when the top inch feels
          dry, and keep the pot somewhere with four hours of sun.
        </p>
        <p className="browser-copy">
          <mark>If the leaves droop at noon, it&apos;s thirsty — not dying.</mark> Give it a drink
          and it will be back by evening.
        </p>
        <div className="browser-foot" aria-hidden="true">
          <span className="browser-link">More on herbs</span>
          <span className="browser-progress">
            <span />
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── Live cursor ────────────────────────────────────────────── */

function LiveCursor() {
  return (
    <div className="desk-cursor" aria-hidden="true">
      <svg viewBox="0 0 20 20" width="18" height="18">
        <path
          d="M3.6 2.2 16.8 9.3l-5.5 1.1-2.7 5.2L3.6 2.2Z"
          fill="#fbfaf8"
          stroke="#0b0b0d"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
      <span className="cursor-ripple" />
    </div>
  );
}

/* ── Terminal tab ───────────────────────────────────────────── */

function TerminalView() {
  return (
    <div className="term">
      <div className="term-head">
        <span className="term-head-left">
          <IconTerminal width={12} height={12} />
          zsh
        </span>
        <span>~/sandbox</span>
      </div>
      <div className="term-body">
        <div className="term-line">
          <span className="t-accent">
            guest@{APP_SLUG}
          </span>
          <span className="t-dim">:~/sandbox</span>
          <span className="t-prompt">$</span>
          <span className="t-cmd">ls</span>
        </div>
        <div className="term-out">notes/&nbsp;&nbsp;&nbsp;garden.log&nbsp;&nbsp;&nbsp;playlist.txt</div>
        <div className="term-gap" />
        <div className="term-line">
          <span className="t-accent">
            guest@{APP_SLUG}
          </span>
          <span className="t-dim">:~/sandbox</span>
          <span className="t-prompt">$</span>
          <span className="t-cmd">cat garden.log</span>
        </div>
        <div className="term-out">
          <span className="t-time">21:04</span>&nbsp;&nbsp;watered the basil
        </div>
        <div className="term-out">
          <span className="t-time">21:12</span>&nbsp;&nbsp;started a playlist, didn&apos;t finish
        </div>
        <div className="term-out">
          <span className="t-time">22:47</span>&nbsp;&nbsp;still here
        </div>
        <div className="term-gap" />
        <div className="term-line">
          <span className="t-accent">
            guest@{APP_SLUG}
          </span>
          <span className="t-dim">:~/sandbox</span>
          <span className="t-prompt">$</span>
          <span className="t-cursor" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

/* ── Game tab ───────────────────────────────────────────────── */

type PlantStage = 0 | 1 | 2 | 3;

const STATIC_PLOTS: PlantStage[] = [
  3, 2, 0, 1,
  0, 3, 1, 0,
  2, 0, 0, 1,
  0, 1, 0, 2,
];

const GROWING_STAGES = 3;
const BASE_DROPS = 124;
const BASE_BLOOMS = 2;
const STATIC_GROWING = STATIC_PLOTS.filter((stage) => stage > 0).length;

function Plant({ stage }: { stage: 1 | 2 | 3 }) {
  return (
    <svg className="plant" viewBox="0 0 48 48" aria-hidden="true">
      <ellipse cx="24" cy="42" rx="9" ry="2.2" fill="rgba(0,0,0,0.32)" />
      <path
        d="M24 41.5V29"
        stroke="#84a888"
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M24 35.2c-5.1 0-8.3-2.7-9.3-7 4.8-.2 8.3 2.1 9.3 7Z"
        fill="#86aa8a"
      />
      <path
        d="M24 32.8c4.4 0 7.3-2.3 8.2-6.2-4.2-.2-7.3 1.9-8.2 6.2Z"
        fill="#a4c1a1"
      />
      {stage >= 2 ? (
        <>
          <path
            d="M24 41.5V24"
            stroke="#84a888"
            strokeWidth="1.9"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M24 28.4c-4.2 0-6.9-2.2-7.8-5.9 4-.1 6.9 1.9 7.8 5.9Z"
            fill="#9dbb9b"
          />
        </>
      ) : null}
      {stage === 3 ? (
        <g>
          <circle cx="19.8" cy="18.9" r="3.4" fill="#e3b188" />
          <circle cx="28.2" cy="18.9" r="3.4" fill="#e3b188" />
          <circle cx="21.3" cy="14.5" r="3.3" fill="#efc6a3" />
          <circle cx="26.7" cy="14.5" r="3.3" fill="#efc6a3" />
          <circle cx="24" cy="17.7" r="4.1" style={{ fill: "var(--accent)" }} />
          <circle cx="24" cy="17.6" r="1.9" fill="#3b2c1f" />
        </g>
      ) : null}
    </svg>
  );
}

function GardenGame() {
  const [tended, setTended] = useState(0);

  const dynamicStage = Math.min(GROWING_STAGES, Math.floor(tended / GROWING_STAGES)) as PlantStage;
  const drops = BASE_DROPS + tended;
  const blooms = BASE_BLOOMS + (dynamicStage === 3 ? 1 : 0);
  const growing = STATIC_GROWING + (dynamicStage > 0 ? 1 : 0);

  let note = "Fully grown — for now.";
  if (dynamicStage < GROWING_STAGES) {
    const remaining = GROWING_STAGES - (tended % GROWING_STAGES);
    const nextStep = ["sprout", "grow a leaf", "bloom"][dynamicStage];
    note = `${remaining} more ${remaining === 1 ? "drop" : "drops"} to ${nextStep}`;
  }

  return (
    <div className="game">
      <div className="game-head">
        <div>
          <div className="game-title">Tiny garden</div>
          <div className="game-sub">An idle game it plays without you</div>
        </div>
        <span className="game-badge">Day 12</span>
      </div>

      <div className="game-body">
        <div
          className="garden-grid"
          role="img"
          aria-label={`A 4 by 4 garden. ${growing} plots are growing and ${blooms} are in bloom.`}
        >
          {STATIC_PLOTS.map((staticStage, index) => {
            const stage = index === 10 ? dynamicStage : staticStage;
            return (
              <div className={`plot${stage > 0 ? " is-planted" : ""}`} key={index}>
                {stage > 0 ? <Plant stage={stage as 1 | 2 | 3} /> : <span className="plot-empty" />}
              </div>
            );
          })}
        </div>

        <div className="garden-panel">
          <div className="garden-stats">
            <div className="garden-stat">
              <span className="garden-stat-label">Water drops</span>
              <span className="garden-stat-value mono" key={drops}>
                {drops}
              </span>
            </div>
            <div className="garden-stat">
              <span className="garden-stat-label">In bloom</span>
              <span className="garden-stat-value mono">{blooms}</span>
            </div>
          </div>

          <button
            type="button"
            className="water-button"
            onClick={() => setTended((value) => value + 1)}
          >
            <IconDroplet width={14} height={14} />
            Water garden
          </button>
          <p className="garden-note" aria-live="polite">
            {note}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Activity tab ───────────────────────────────────────────── */

const ACTIVITY_BARS = [
  28, 46, 34, 62, 42, 76, 52, 38, 66, 88, 58, 44, 72, 50, 36, 64, 80, 48, 70, 40, 54, 84, 60, 38,
  68, 46, 74, 55, 42, 64, 34, 48,
];

const RECENT_ACTIVITY = [
  { time: "00:52", text: "Reread notes it wrote earlier", span: "14m" },
  { time: "00:16", text: "Watered the basil in Tiny garden", span: "8m" },
  { time: "23:40", text: "Browsed a page on basil care", span: "2m" },
  { time: "21:42", text: "Read your message, didn't reply", span: "1m" },
  { time: "20:48", text: "Played a round of Tiny garden", span: "27m" },
];

function ActivityView() {
  return (
    <div className="activity-view">
      <div className="now-card">
        <div className="now-top">
          <span className="now-live">
            <span className="live-dot" aria-hidden="true" />
            Right now
          </span>
          <span className="now-idle">
            Idle for <span className="mono">3h 14m</span>
          </span>
        </div>
        <div className="now-title">Reading up on basil</div>
        <div className="now-sub">
          In its browser · <span className="mono">gardennotes.local/basil</span>
        </div>
        <div className="now-wave" aria-hidden="true">
          {ACTIVITY_BARS.map((height, index) => (
            <span
              key={index}
              style={{ height: `${height}%`, animationDelay: `${(index % 7) * -0.35}s` }}
            />
          ))}
        </div>
      </div>

      <div className="recent">
        <div className="recent-head">
          <span>Lately</span>
          <span className="mono">local log</span>
        </div>
        {RECENT_ACTIVITY.map((item) => (
          <div className="recent-row" key={item.time}>
            <span className="recent-time mono">{item.time}</span>
            <span className="recent-dot" aria-hidden="true" />
            <span className="recent-text">{item.text}</span>
            <span className="recent-span mono">{item.span}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── The window ─────────────────────────────────────────────── */

export default function AppPreview() {
  const [activeTab, setActiveTab] = useState<TabId>("browser");
  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({
    browser: null,
    terminal: null,
    game: null,
    activity: null,
  });

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TABS[nextIndex].id;
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  return (
    <div className="app-preview">
      <div className="app-window" role="group" aria-label={`${APP_NAME} app preview`}>
        <div className="window-bar">
          <div className="traffic" aria-hidden="true">
            <span className="tl tl-red" />
            <span className="tl tl-yellow" />
            <span className="tl tl-green" />
          </div>
          <div className="window-title">
            <LogoMark size={14} />
            <span className="window-app">{APP_NAME}</span>
            <span className="window-slash" aria-hidden="true">
              /
            </span>
            <span className="window-date">Wednesday, 01:42</span>
          </div>
          <div className="window-local">
            <IconLock width={10} height={10} />
            On this device
          </div>
        </div>

        <div className="window-body">
          <ChatMock />

          <section className="desk-pane" aria-label="Its sandboxed computer">
            <div className="desk-head">
              <div className="desk-heading">
                <span className="desk-title">Its computer</span>
                <span className="sandbox-badge">
                  <IconLock width={10} height={10} />
                  sandboxed
                </span>
              </div>
              <div className="tabs" role="tablist" aria-label="Sandbox views">
                {TABS.map((tab, index) => {
                  const selected = activeTab === tab.id;
                  const Icon = tab.Icon;
                  return (
                    <button
                      key={tab.id}
                      ref={(element) => {
                        tabRefs.current[tab.id] = element;
                      }}
                      id={`preview-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      className="tab"
                      aria-selected={selected}
                      aria-controls={`preview-panel-${tab.id}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                    >
                      <Icon width={13} height={13} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="desk-body">
              <div className="desk-screen">
                <div
                  key={activeTab}
                  id={`preview-panel-${activeTab}`}
                  className="tab-panel"
                  role="tabpanel"
                  aria-labelledby={`preview-tab-${activeTab}`}
                >
                  {activeTab === "browser" ? <BrowserView /> : null}
                  {activeTab === "terminal" ? <TerminalView /> : null}
                  {activeTab === "game" ? <GardenGame /> : null}
                  {activeTab === "activity" ? <ActivityView /> : null}
                </div>
                <LiveCursor />
              </div>
            </div>

            <div className="desk-status" aria-hidden="true">
              <span className="desk-status-left">
                <span className="status-dot" />
                sandboxed OS · 4 GB RAM
              </span>
              <span>or 1 GB compressed</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
