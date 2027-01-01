import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import {
  APP_NAME,
  GOOGLE_CLIENT_ID,
  HOME_HREF,
  LOGIN_DESCRIPTION,
  LOGIN_TITLE,
} from "../config";
import {
  IconCheck,
  IconEye,
  IconEyeOff,
  IconHardDrive,
  IconKey,
  IconLock,
  IconShield,
  LogoMark,
} from "./Icons";

type Mode = "login" | "signup";
type Account = { email: string; name?: string; provider?: "email" | "google" };

type GoogleTokenResponse = { access_token?: string; error?: string; error_description?: string };
type GoogleTokenClient = { requestAccessToken: () => void };
type GoogleOAuth2 = {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
    ux_mode?: "popup" | "redirect";
  }) => GoogleTokenClient;
};

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

const STORAGE_KEY = "room:account";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GIS_SRC = "https://accounts.google.com/gsi/client";

let googleScriptPromise: Promise<void> | null = null;

function loadGoogleIdentity(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (googleScriptPromise) return googleScriptPromise;

  googleScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      googleScriptPromise = null;
      script.remove();
      reject(new Error("Google sign-in couldn't load. Check your connection and try again."));
    };
    document.head.appendChild(script);
  });

  return googleScriptPromise;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.82H9v3.44h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.6Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.41 5.41 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"
      />
    </svg>
  );
}

function readAccount(): Account | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof (parsed as Account).email === "string"
    ) {
      return parsed as Account;
    }
  } catch {
    // Storage can be unavailable in private modes; the page still works signed out.
  }
  return null;
}

function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M8 0.6a7.4 7.4 0 0 0-2.34 14.42c.37.07.5-.16.5-.36v-1.4c-2.05.45-2.48-.87-2.48-.87-.34-.85-.83-1.08-.83-1.08-.67-.46.05-.45.05-.45.74.05 1.13.77 1.13.77.66 1.13 1.73.8 2.15.61.07-.48.26-.8.47-.99-1.64-.19-3.36-.82-3.36-3.65 0-.8.29-1.46.76-1.98-.08-.19-.33-.94.07-1.96 0 0 .62-.2 2.03.76a7.05 7.05 0 0 1 3.7 0c1.41-.96 2.03-.76 2.03-.76.4 1.02.15 1.77.07 1.96.47.52.76 1.18.76 1.98 0 2.84-1.73 3.46-3.37 3.65.27.23.5.68.5 1.38v2.04c0 .2.13.43.51.36A7.4 7.4 0 0 0 8 .6Z"
      />
    </svg>
  );
}

export default function Login() {
  const [mode, setMode] = useState<Mode>("login");
  const [account, setAccount] = useState<Account | null>(() => readAccount());
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const timer = useRef<number | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const ids = useId();
  const nameId = `${ids}-name`;
  const emailId = `${ids}-email`;
  const passwordId = `${ids}-password`;
  const errorId = `${ids}-error`;

  useEffect(() => {
    document.title =
      mode === "signup" && !account
        ? `Create account — ${APP_NAME}`
        : account
          ? `Signed in — ${APP_NAME}`
          : LOGIN_TITLE;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", LOGIN_DESCRIPTION);
  }, [account, mode]);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const clearFeedback = () => {
    setError(null);
    setNotice(null);
  };

  const persistAccount = (next: Account) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures; the session still works for this tab.
    }
  };

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setPassword("");
    setShowPassword(false);
    clearFeedback();
  };

  const handleGithub = () => {
    clearFeedback();
    setNotice("GitHub sign-in isn't connected yet. Use Google or email for now — this preview has no auth server.");
  };

  const handleGoogle = async () => {
    if (googleBusy) return;
    clearFeedback();

    if (!GOOGLE_CLIENT_ID) {
      setNotice(
        `Google sign-in isn't connected yet. Use email for now${
          import.meta.env.DEV ? " — set VITE_GOOGLE_CLIENT_ID to turn it on." : "."
        }`,
      );
      return;
    }

    setGoogleBusy(true);

    try {
      await loadGoogleIdentity();
      const oauth2 = window.google?.accounts?.oauth2;
      if (!oauth2) {
        throw new Error("Google sign-in didn't load. Refresh the page and try again.");
      }

      const client = oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: "openid email profile",
        ux_mode: "popup",
        callback: async (response) => {
          if (response.error || !response.access_token) {
            setGoogleBusy(false);
            setNotice(
              response.error === "access_denied"
                ? "Google sign-in was cancelled."
                : "Google sign-in didn't finish. Try again.",
            );
            return;
          }

          try {
            const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
              headers: { Authorization: `Bearer ${response.access_token}` },
            });
            if (!res.ok) throw new Error("profile");

            const info: unknown = await res.json();
            const email =
              info && typeof info === "object" && typeof (info as { email?: unknown }).email === "string"
                ? (info as { email: string }).email
                : "";
            if (!EMAIL_PATTERN.test(email)) throw new Error("profile");

            const rawName =
              info && typeof info === "object" ? (info as { name?: unknown }).name : undefined;
            const next: Account = {
              email,
              ...(typeof rawName === "string" && rawName.trim() ? { name: rawName.trim() } : {}),
              provider: "google",
            };

            persistAccount(next);
            setAccount(next);
          } catch {
            setNotice("Signed in with Google, but your profile couldn't be read. Try again.");
          } finally {
            setGoogleBusy(false);
          }
        },
        error_callback: (googleError) => {
          setGoogleBusy(false);
          if (googleError.type === "popup_closed" || googleError.type === "access_denied") {
            setNotice("Google sign-in was cancelled.");
            return;
          }
          if (googleError.type === "popup_failed_to_open") {
            setNotice("Your browser blocked the Google popup. Allow popups and try again.");
            return;
          }
          setNotice(
            "Google sign-in couldn't start. Check that this site's address is an authorized origin in your Google Cloud OAuth client.",
          );
        },
      });

      client.requestAccessToken();
    } catch (googleError) {
      setGoogleBusy(false);
      setNotice(
        googleError instanceof Error && googleError.message
          ? googleError.message
          : "Google sign-in couldn't start. Try again.",
      );
    }
  };

  const handleForgot = () => {
    clearFeedback();
    setNotice("Password resets need an auth server, and this preview doesn't have one yet.");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (mode === "signup" && !cleanName) {
      clearFeedback();
      setError("Add a name so it knows what to call you.");
      nameRef.current?.focus();
      return;
    }

    if (!EMAIL_PATTERN.test(cleanEmail)) {
      clearFeedback();
      setError("Enter a valid email address.");
      emailRef.current?.focus();
      return;
    }

    if (password.length < 8) {
      clearFeedback();
      setError("Use at least 8 characters for your password.");
      passwordRef.current?.focus();
      return;
    }

    clearFeedback();
    setSubmitting(true);

    timer.current = window.setTimeout(() => {
      const next: Account = {
        email: cleanEmail,
        ...(cleanName ? { name: cleanName } : {}),
        provider: "email",
      };
      persistAccount(next);
      setAccount(next);
      setPassword("");
      setShowPassword(false);
      setSubmitting(false);
    }, 700);
  };

  const handleSignOut = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clean up.
    }
    setAccount(null);
    setMode("login");
    clearFeedback();
  };

  const handleHomeClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // Keep "back to home" simple even if a hash is already present.
    if (window.location.hash) {
      event.preventDefault();
      window.location.href = HOME_HREF;
    }
  };

  return (
    <div className="login-page">
      <div className="login-backdrop" aria-hidden="true">
        <div className="login-grid" />
        <div className="login-glow" />
      </div>

      <aside className="auth-aside">
        <a
          className="brand auth-brand"
          href={HOME_HREF}
          onClick={handleHomeClick}
          aria-label={`${APP_NAME} — back to home`}
        >
          <LogoMark size={25} />
          <span className="brand-name">{APP_NAME}</span>
        </a>

        <div className="auth-pitch">
          <span className="auth-kicker">
            <span className="eyebrow-dot" aria-hidden="true" />
            Optional account
          </span>
          <h2>
            Your {APP_NAME} stays on your machine.
          </h2>
          <p>
            An account is just the front desk: manage downloads, keep track of your Linux builds,
            and turn on sync later if you ever want it. Chats and memories never leave your drive.
          </p>
        </div>

        <ul className="auth-points">
          <li>
            <IconHardDrive width={15} height={15} />
            Downloads and devices in one place
          </li>
          <li>
            <IconShield width={15} height={15} />
            No telemetry, ever
          </li>
          <li>
            <IconKey width={15} height={15} />
            Provider keys stay inside the app
          </li>
        </ul>

        <a className="auth-home-link" href={HOME_HREF} onClick={handleHomeClick}>
          <span aria-hidden="true">←</span> Back to {APP_NAME}
        </a>
      </aside>

      <main className="auth-main" id="main">
        {account ? (
          <div className="auth-card auth-card--done">
            <div className="auth-check" aria-hidden="true">
              <IconCheck width={20} height={20} />
            </div>
            <h1>You&apos;re in.</h1>
            <p className="auth-done-copy">
              Signed in{account.provider === "google" ? " with Google" : ""} as{" "}
              <span className="mono">{account.email}</span>. This session is stored in your browser
              only.
            </p>
            <div className="auth-done-actions">
              <a className="button button-primary auth-submit" href={`${HOME_HREF}#download`}>
                Download for Linux
              </a>
              <a className="auth-secondary" href={HOME_HREF} onClick={handleHomeClick}>
                Back to the site
              </a>
            </div>
            <button type="button" className="auth-signout" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        ) : (
          <div className="auth-card">
            <header className="auth-card-head">
              <span className="auth-badge">
                <IconLock width={10} height={10} />
                preview
              </span>
              <h1>{mode === "login" ? "Welcome back." : "Make an account."}</h1>
              <p>
                {mode === "login"
                  ? "Log in to manage downloads and devices. The app itself never asks for this."
                  : "Optional, like the login. It just keeps your downloads and devices together."}
              </p>
            </header>

            <div className="auth-toggle" role="group" aria-label="Account mode">
              <button
                type="button"
                className={mode === "login" ? "is-active" : ""}
                aria-pressed={mode === "login"}
                onClick={() => switchMode("login")}
              >
                Log in
              </button>
              <button
                type="button"
                className={mode === "signup" ? "is-active" : ""}
                aria-pressed={mode === "signup"}
                onClick={() => switchMode("signup")}
              >
                Create account
              </button>
            </div>

            <div className="auth-socials">
              <button
                type="button"
                className={`auth-social${googleBusy ? " is-busy" : ""}`}
                onClick={handleGoogle}
                disabled={googleBusy}
                aria-label="Continue with Google"
                aria-busy={googleBusy || undefined}
              >
                <GoogleMark />
                <span>Google</span>
              </button>
              <button
                type="button"
                className="auth-social"
                onClick={handleGithub}
                aria-label="Continue with GitHub"
              >
                <GitHubMark />
                <span>GitHub</span>
              </button>
            </div>

            <div className="auth-divider" aria-hidden="true">
              <span>or continue with email</span>
            </div>

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {mode === "signup" ? (
                <div className="auth-field">
                  <label htmlFor={nameId}>Name</label>
                  <input
                    ref={nameRef}
                    id={nameId}
                    name="name"
                    type="text"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      clearFeedback();
                    }}
                    placeholder="What should it call you?"
                    autoComplete="name"
                    aria-invalid={error?.startsWith("Add a name") ? true : undefined}
                    aria-describedby={error?.startsWith("Add a name") ? errorId : undefined}
                  />
                </div>
              ) : null}

              <div className="auth-field">
                <label htmlFor={emailId}>Email</label>
                <input
                  ref={emailRef}
                  id={emailId}
                  name="email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    clearFeedback();
                  }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={error === "Enter a valid email address." ? true : undefined}
                  aria-describedby={error === "Enter a valid email address." ? errorId : undefined}
                />
              </div>

              <div className="auth-field">
                <div className="auth-label-row">
                  <label htmlFor={passwordId}>Password</label>
                  {mode === "login" ? (
                    <button type="button" className="auth-text-button" onClick={handleForgot}>
                      Forgot password?
                    </button>
                  ) : null}
                </div>
                <div className="auth-input-wrap">
                  <input
                    ref={passwordRef}
                    id={passwordId}
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      clearFeedback();
                    }}
                    placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    aria-invalid={
                      error === "Use at least 8 characters for your password." ? true : undefined
                    }
                    aria-describedby={
                      error === "Use at least 8 characters for your password." ? errorId : undefined
                    }
                  />
                  <button
                    type="button"
                    className="auth-reveal"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? (
                      <IconEyeOff width={16} height={16} />
                    ) : (
                      <IconEye width={16} height={16} />
                    )}
                  </button>
                </div>
              </div>

              {error ? (
                <p className="auth-error" id={errorId} role="alert">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p className="auth-notice" role="status">
                  {notice}
                </p>
              ) : null}

              <button
                type="submit"
                className="button button-primary auth-submit"
                disabled={submitting}
              >
                {submitting
                  ? mode === "login"
                    ? "Logging in…"
                    : "Creating account…"
                  : mode === "login"
                    ? "Log in"
                    : "Create account"}
              </button>
            </form>

            <p className="auth-note">
              {GOOGLE_CLIENT_ID
                ? "Email sign-up stays a browser-only preview. Google sign-in runs through Google's popup and stores only your name and email, locally."
                : "Preview only — this form runs in your browser, so no account is created or sent anywhere."}
            </p>
          </div>
        )}

        <p className="auth-footnote">
          <IconLock width={11} height={11} />
          {APP_NAME} works without an account. Always.
        </p>
      </main>
    </div>
  );
}
