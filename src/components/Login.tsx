import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import {
  accountPhotoUrl,
  clearSession,
  findAccount,
  normalizeEmail,
  persistAccount,
  readSession,
  sanitizeAvatarUrl,
  saveAuthSession,
  type Account,
} from "../account";
import {
  AUTH_ENABLED,
  AuthError,
  authErrorMessage,
  createGoogleSession,
  fetchAuthStatus,
  requestEmailCode,
  serverProfileToAccount,
  syncAccountFromServer,
  verifyEmailCode,
  type ServerProfile,
} from "../auth";
import { applyTheme } from "../theme";
import {
  APP_NAME,
  GITHUB_CLIENT_ID,
  GITHUB_TOKEN_ENDPOINT,
  GOOGLE_CLIENT_ID,
  HOME_HREF,
  LOGIN_DESCRIPTION,
  LOGIN_TITLE,
  SETTINGS_HREF,
} from "../config";
import {
  IconCheck,
  IconHardDrive,
  IconKey,
  IconLock,
  IconShield,
  LogoMark,
  ProfileAvatar,
} from "./Icons";

type Mode = "login" | "signup";
type Step = "details" | "verify";
type EmailMode = "checking" | "live" | "preview";
type PendingCode = { email: string; name: string; code?: string; mode: Mode };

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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GIS_SRC = "https://accounts.google.com/gsi/client";
const RESEND_SECONDS = 20;
const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const GITHUB_STATE_KEY = "room:github-oauth-state";

function makeGithubState() {
  const bytes = new Uint8Array(16);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function githubRedirectUri() {
  return `${window.location.origin}${window.location.pathname}`;
}

function saveGithubState(state: string) {
  try {
    window.sessionStorage.setItem(GITHUB_STATE_KEY, state);
  } catch {
    // Without sessionStorage the callback can't be verified; it will show an error.
  }
}

function takeGithubState() {
  try {
    const state = window.sessionStorage.getItem(GITHUB_STATE_KEY);
    window.sessionStorage.removeItem(GITHUB_STATE_KEY);
    return state;
  } catch {
    return null;
  }
}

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

function makeCode() {
  const values = new Uint32Array(1);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(values);
  } else {
    values[0] = Math.floor(Math.random() * 0xffffffff);
  }
  return String(100000 + (values[0] % 900000));
}

function readInitialMode(): Mode {
  return window.location.hash === "#signup" ? "signup" : "login";
}

export default function Login() {
  const [mode, setMode] = useState<Mode>(() => readInitialMode());
  const [step, setStep] = useState<Step>("details");
  const [account, setAccount] = useState<Account | null>(() => readSession());
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<PendingCode | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<Mode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [githubBusy, setGithubBusy] = useState(false);
  const [emailMode, setEmailMode] = useState<EmailMode>(() =>
    AUTH_ENABLED ? "checking" : "preview",
  );
  const emailLive = emailMode === "live";

  const timer = useRef<number | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  const ids = useId();
  const nameId = `${ids}-name`;
  const emailId = `${ids}-email`;
  const codeId = `${ids}-code`;
  const previewId = `${ids}-preview`;
  const errorId = `${ids}-error`;
  const noticeId = `${ids}-notice`;

  useEffect(() => {
    let title = LOGIN_TITLE;
    if (account) title = `Signed in — ${APP_NAME}`;
    else if (step === "verify") title = `Verify — ${APP_NAME}`;
    else if (mode === "signup") title = `Sign up — ${APP_NAME}`;
    document.title = title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", LOGIN_DESCRIPTION);
  }, [account, mode, step]);

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === "#signup") setMode("signup");
      else if (window.location.hash === "#login") setMode("login");
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (!AUTH_ENABLED) return;
    let cancelled = false;
    void fetchAuthStatus()
      .then((status) => {
        if (!cancelled) setEmailMode(status.email ? "live" : "preview");
      })
      .catch(() => {
        // If the status check can't be reached, still attempt real email delivery
        // so a network problem is reported instead of quietly faking a code.
        if (!cancelled) setEmailMode("live");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!AUTH_ENABLED) return;
    const params = new URLSearchParams(window.location.search);
    if (params.has("code") || params.has("error")) return;
    let cancelled = false;
    void syncAccountFromServer().then((synced) => {
      if (cancelled || !synced) return;
      setAccount(synced);
      applyTheme(synced.preferences?.theme);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Handle the GitHub OAuth redirect back to this page (?code=...&state=...).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const oauthError = params.get("error");
    if (!code && !oauthError) return;

    let cancelled = false;
    // Defer a tick so React StrictMode's dev-only double mount doesn't consume
    // the state or replay the code before the real effect runs.
    const kickoff = window.setTimeout(() => {
      if (cancelled) return;

      try {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.hash}`,
        );
      } catch {
        // Keeping the query string is harmless; the code is single-use.
      }

      const expectedState = takeGithubState();

      if (!GITHUB_CLIENT_ID || !GITHUB_TOKEN_ENDPOINT) {
        setNotice("GitHub sign-in isn't connected on this site yet. Use Google or email for now.");
        return;
      }
      if (oauthError) {
        setNotice(
          oauthError === "access_denied"
            ? "GitHub sign-in was cancelled."
            : "GitHub sign-in didn't finish. Try again.",
        );
        return;
      }
      if (!code || !params.get("state") || params.get("state") !== expectedState) {
        setNotice("GitHub sign-in couldn't be verified. Try again.");
        return;
      }

      setGithubBusy(true);
      setNotice("Finishing GitHub sign-in…");

      void (async () => {
        try {
          const res = await fetch(GITHUB_TOKEN_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ code, redirect_uri: githubRedirectUri() }),
          });
          const data: unknown = await res.json().catch(() => null);
          const profile =
            data && typeof data === "object"
              ? (data as { profile?: unknown }).profile
              : undefined;
          const rawEmail =
            profile && typeof profile === "object" && typeof (profile as { email?: unknown }).email === "string"
              ? (profile as { email: string }).email
              : "";
          if (!res.ok || !EMAIL_PATTERN.test(rawEmail.trim())) throw new Error("github");
          if (cancelled) return;

          const rawName =
            profile && typeof profile === "object" && typeof (profile as { name?: unknown }).name === "string"
              ? (profile as { name: string }).name
              : "";
          const rawAvatar =
            profile && typeof profile === "object"
              ? (profile as { avatar_url?: unknown; avatar?: unknown }).avatar_url ??
                (profile as { avatar_url?: unknown; avatar?: unknown }).avatar
              : undefined;
          const rawId =
            profile && typeof profile === "object" ? (profile as { id?: unknown }).id : undefined;
          const rawLogin =
            profile && typeof profile === "object" ? (profile as { login?: unknown }).login : undefined;
          const sessionToken =
            data && typeof data === "object" && typeof (data as { token?: unknown }).token === "string"
              ? (data as { token: string }).token
              : "";
          const serverAccount =
            sessionToken && profile && typeof profile === "object"
              ? serverProfileToAccount(profile as ServerProfile)
              : null;

          let avatar = sanitizeAvatarUrl(rawAvatar) ?? serverAccount?.avatar;
          if (!avatar && (typeof rawId === "number" || (typeof rawId === "string" && /^\d+$/.test(rawId)))) {
            avatar = `https://avatars.githubusercontent.com/u/${rawId}?v=4`;
          } else if (!avatar && typeof rawLogin === "string" && rawLogin.trim()) {
            avatar = `https://github.com/${encodeURIComponent(rawLogin.trim())}.png?size=160`;
          }

          const cleanEmail = normalizeEmail(rawEmail);
          const existing = findAccount(cleanEmail);
          const nameValue = existing?.name?.trim() || rawName.trim() || serverAccount?.name;
          if (sessionToken) saveAuthSession(cleanEmail, sessionToken);
          const next = persistAccount({
            ...existing,
            ...serverAccount,
            ...(serverAccount ? { customAvatar: serverAccount.customAvatar } : {}),
            ...(typeof serverAccount?.showPhoto === "boolean"
              ? { showPhoto: serverAccount.showPhoto }
              : {}),
            email: cleanEmail,
            ...(nameValue ? { name: nameValue } : {}),
            provider: "github",
            ...(avatar ? { avatar } : {}),
          });

          setAccount(next);
          applyTheme(next.preferences?.theme);
          setStep("details");
          setPending(null);
          setCode("");
          setResendIn(0);
          setVerifying(false);
          setGithubBusy(false);
          setNotice(null);
        } catch {
          if (cancelled) return;
          setGithubBusy(false);
          setNotice("GitHub sign-in didn't finish. Try again.");
        }
      })();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(kickoff);
    };
  }, []);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    if (step !== "verify") return;
    codeRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (step !== "verify" || resendIn <= 0) return;
    const id = window.setTimeout(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [step, resendIn]);

  const clearFeedback = () => {
    setError(null);
    setSuggestion(null);
    setNotice(null);
  };

  const updateHash = (next: Mode) => {
    try {
      const { pathname, search } = window.location;
      window.history.replaceState(null, "", next === "signup" ? "#signup" : `${pathname}${search}`);
    } catch {
      // Hash updates are cosmetic.
    }
  };

  const switchMode = (next: Mode) => {
    if (next === mode && step === "details") return;
    setMode(next);
    setStep("details");
    setPending(null);
    setCode("");
    setResendIn(0);
    setSubmitting(false);
    setVerifying(false);
    clearFeedback();
    updateHash(next);
  };

  const handleGithub = () => {
    if (githubBusy) return;
    clearFeedback();

    if (!GITHUB_CLIENT_ID || !GITHUB_TOKEN_ENDPOINT) {
      setNotice(
        "GitHub sign-in needs a small server to finish the handshake, and this preview doesn't have one yet. Use Google or email for now.",
      );
      return;
    }

    const state = makeGithubState();
    saveGithubState(state);
    const params = new URLSearchParams({
      client_id: GITHUB_CLIENT_ID,
      redirect_uri: githubRedirectUri(),
      state,
    });
    window.location.assign(`${GITHUB_AUTHORIZE_URL}?${params.toString()}`);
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
            const rawEmail =
              info &&
              typeof info === "object" &&
              typeof (info as { email?: unknown }).email === "string"
                ? (info as { email: string }).email
                : "";
            if (!EMAIL_PATTERN.test(rawEmail.trim())) throw new Error("profile");

            const rawName =
              info && typeof info === "object" ? (info as { name?: unknown }).name : undefined;
            const rawAvatar =
              info && typeof info === "object" ? (info as { picture?: unknown }).picture : undefined;
            const cleanEmail = normalizeEmail(rawEmail);
            let serverAccount: Account | null = null;
            let sessionToken = "";
            if (AUTH_ENABLED) {
              try {
                const session = await createGoogleSession(response.access_token);
                if (session.token && session.profile) {
                  sessionToken = session.token;
                  serverAccount = serverProfileToAccount(session.profile);
                }
              } catch {
                // Keep Google sign-in working locally if account sync is unavailable.
              }
            }
            const avatar = sanitizeAvatarUrl(rawAvatar) ?? serverAccount?.avatar;
            const existing = findAccount(cleanEmail);
            const nameValue =
              existing?.name?.trim() ||
              serverAccount?.name?.trim() ||
              (typeof rawName === "string" && rawName.trim() ? rawName.trim() : undefined);
            if (sessionToken) saveAuthSession(cleanEmail, sessionToken);
            const next = persistAccount({
              ...existing,
              ...serverAccount,
              ...(serverAccount ? { customAvatar: serverAccount.customAvatar } : {}),
              ...(typeof serverAccount?.showPhoto === "boolean"
                ? { showPhoto: serverAccount.showPhoto }
                : {}),
              email: cleanEmail,
              ...(nameValue ? { name: nameValue } : {}),
              provider: "google",
              ...(avatar ? { avatar } : {}),
            });

            setAccount(next);
            applyTheme(next.preferences?.theme);
            setStep("details");
            setPending(null);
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

  const completeSignIn = (next: Account) => {
    setAccount(next);
    applyTheme(next.preferences?.theme);
    setPending(null);
    setCode("");
    setResendIn(0);
    setVerifying(false);
    setSubmitting(false);
    setError(null);
    setSuggestion(null);
    setNotice(null);
    setStep("details");
  };

  const handleRequestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || emailMode === "checking") return;

    const cleanName = name.trim();
    const cleanEmail = normalizeEmail(email);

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

    const existing = findAccount(cleanEmail);

    if (!emailLive) {
      if (mode === "login" && !existing) {
        clearFeedback();
        setEmail(cleanEmail);
        setError("No account for this email yet. Create an account first.");
        setSuggestion("signup");
        return;
      }

      if (mode === "signup" && existing) {
        clearFeedback();
        setEmail(cleanEmail);
        setError("That email already has an account. Log in instead.");
        setSuggestion("login");
        return;
      }
    }

    clearFeedback();
    setEmail(cleanEmail);
    setSubmitting(true);

    if (emailLive) {
      try {
        const result = await requestEmailCode(cleanEmail, mode);
        setPending({
          email: cleanEmail,
          name: cleanName || (mode === "login" ? existing?.name ?? "" : ""),
          mode,
        });
        setCode("");
        setResendIn(
          typeof result.resend_in === "number" && result.resend_in > 0
            ? result.resend_in
            : RESEND_SECONDS,
        );
        setStep("verify");
      } catch (requestError) {
        const code = requestError instanceof AuthError ? requestError.code : "";
        if (code === "account_not_found") {
          setError("No account for this email yet. Create an account first.");
          setSuggestion("signup");
        } else if (code === "account_exists") {
          setError("That email already has an account. Log in instead.");
          setSuggestion("login");
        } else {
          setError(authErrorMessage(requestError, "Couldn't send the code. Try again."));
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    timer.current = window.setTimeout(() => {
      setPending({
        email: cleanEmail,
        name: cleanName || existing?.name || "",
        code: makeCode(),
        mode,
      });
      setCode("");
      setResendIn(RESEND_SECONDS);
      setSubmitting(false);
      setStep("verify");
    }, 550);
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (verifying || !pending) return;

    const cleanCode = code.replace(/\D/g, "");

    if (cleanCode.length !== 6) {
      clearFeedback();
      setError("Enter the 6-digit code.");
      codeRef.current?.focus();
      return;
    }

    clearFeedback();

    if (emailLive) {
      setVerifying(true);
      try {
        const result = await verifyEmailCode({
          email: pending.email,
          code: cleanCode,
          mode: pending.mode,
          ...(pending.mode === "signup" && pending.name ? { name: pending.name } : {}),
        });
        const serverEmail = normalizeEmail(result.profile?.email || pending.email);
        if (!result.token) throw new AuthError("server_error", 500);
        saveAuthSession(serverEmail, result.token);
        const serverAccount = serverProfileToAccount({ ...result.profile, email: serverEmail });
        const existing = findAccount(serverEmail);
        const next = persistAccount({
          ...existing,
          ...serverAccount,
          customAvatar: serverAccount.customAvatar,
          email: serverEmail,
          provider: "email",
        });
        completeSignIn(next);
      } catch (verifyError) {
        setVerifying(false);
        const codeError = verifyError instanceof AuthError ? verifyError.code : "";
        if (codeError === "account_not_found") {
          setError("No account for this email yet. Create an account first.");
          setSuggestion("signup");
        } else if (codeError === "account_exists") {
          setError("That email already has an account. Log in instead.");
          setSuggestion("login");
        } else {
          setError(authErrorMessage(verifyError, "Couldn't verify the code. Try again."));
        }
        if (
          codeError === "invalid_code" ||
          codeError === "code_expired" ||
          codeError === "too_many_attempts"
        ) {
          codeRef.current?.focus();
          codeRef.current?.select();
        }
      }
      return;
    }

    if (cleanCode !== pending.code) {
      setError("That code isn't right. Check it and try again.");
      codeRef.current?.focus();
      codeRef.current?.select();
      return;
    }

    setVerifying(true);

    const current = pending;
    timer.current = window.setTimeout(() => {
      const existing = findAccount(current.email);
      const next = persistAccount({
        ...existing,
        email: current.email,
        ...(current.name
          ? { name: current.name }
          : existing?.name
            ? { name: existing.name }
            : {}),
        provider: "email",
      });

      completeSignIn(next);
    }, 500);
  };

  const handleResend = async () => {
    if (!pending || resendIn > 0 || submitting) return;
    clearFeedback();

    if (emailLive) {
      setSubmitting(true);
      try {
        const result = await requestEmailCode(pending.email, pending.mode);
        setCode("");
        setResendIn(
          typeof result.resend_in === "number" && result.resend_in > 0
            ? result.resend_in
            : RESEND_SECONDS,
        );
        setNotice("A new code was sent.");
        codeRef.current?.focus();
      } catch (resendError) {
        if (resendError instanceof AuthError && resendError.retryAfter) {
          setResendIn(resendError.retryAfter);
        }
        setError(authErrorMessage(resendError, "Couldn't resend the code. Try again."));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setPending({ ...pending, code: makeCode() });
    setCode("");
    setResendIn(RESEND_SECONDS);
    setNotice("A new code is ready.");
    codeRef.current?.focus();
  };

  const handleUsePreviewCode = () => {
    if (!pending?.code) return;
    clearFeedback();
    setCode(pending.code);
    codeRef.current?.focus();
  };

  const handleEditEmail = () => {
    clearFeedback();
    setStep("details");
    setPending(null);
    setCode("");
    setResendIn(0);
    setVerifying(false);
  };

  const handleSwitchFromSuggestion = () => {
    if (!suggestion) return;
    const next = suggestion;
    clearFeedback();
    switchMode(next);
    window.requestAnimationFrame(() => {
      if (next === "signup" && !name.trim()) nameRef.current?.focus();
      else emailRef.current?.focus();
    });
  };

  const handleSignOut = () => {
    clearSession();
    applyTheme(undefined);
    setAccount(null);
    setMode("login");
    setStep("details");
    setPending(null);
    setName("");
    setEmail("");
    setCode("");
    setResendIn(0);
    setGoogleBusy(false);
    setGithubBusy(false);
    clearFeedback();
    updateHash("login");
  };

  const handleHomeClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // Keep "back to home" simple even if a hash is already present.
    if (window.location.hash) {
      event.preventDefault();
      window.location.href = HOME_HREF;
    }
  };

  const heading =
    step === "verify"
      ? "Check your inbox."
      : mode === "login"
        ? "Welcome back."
        : "Create your profile.";

  const intro =
    step === "verify" ? (
      <>
        Enter the 6-digit code for <span className="mono auth-target">{pending?.email}</span>.
      </>
    ) : mode === "login" ? (
      "Log in for the free cloud models and chat backup. The app itself runs locally, and Ollama or your own keys never need a profile."
    ) : (
      "Create a profile for the free cloud models and chat backup across your devices. Ollama and your own keys still work without one."
    );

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
            Optional profile
          </span>
          <h2>A profile for the cloud parts.</h2>
          <p>
            The app runs locally without one. Sign in when you want the free cloud model or chat
            backup across your devices.
          </p>
        </div>

        <ul className="auth-points">
          <li>
            <IconHardDrive width={15} height={15} />
            Chats stay on your drive unless you turn on backup
          </li>
          <li>
            <IconShield width={15} height={15} />
            Free cloud models and backup need a profile
          </li>
          <li>
            <IconKey width={15} height={15} />
            Ollama and your own provider keys stay local
          </li>
        </ul>

        <a className="auth-home-link" href={HOME_HREF} onClick={handleHomeClick}>
          <span aria-hidden="true">←</span> Back to {APP_NAME}
        </a>
      </aside>

      <main className="auth-main" id="main">
        {account ? (
          <div className="auth-card auth-card--done">
            <div className="auth-pfp">
              <ProfileAvatar size={68} src={accountPhotoUrl(account)} />
              <span className="auth-pfp-check" aria-hidden="true">
                <IconCheck width={13} height={13} />
              </span>
            </div>
            <h1>You&apos;re in.</h1>
            <p className="auth-done-copy">
              Signed in
              {account.provider === "google"
                ? " with Google"
                : account.provider === "github"
                  ? " with GitHub"
                  : ""}{" "}
              as <span className="mono">{account.email}</span>. Your profile is ready for free
              cloud models and chat backup.
            </p>
            <p className="auth-done-note">
              {AUTH_ENABLED
                ? "Your profile and settings sync to your account."
                : "This preview keeps the session in your browser only."}
            </p>
            <div className="auth-done-actions">
              <a className="button button-primary auth-submit" href={`${HOME_HREF}#download`}>
                Get it for your device
              </a>
              <a className="auth-secondary" href={SETTINGS_HREF}>
                Profile settings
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
                {AUTH_ENABLED && emailMode !== "preview" ? "account" : "preview"}
              </span>
              <h1>{heading}</h1>
              <p>{intro}</p>
            </header>

            {step === "details" ? (
              <>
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
                    Sign up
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
                    className={`auth-social${githubBusy ? " is-busy" : ""}`}
                    onClick={handleGithub}
                    disabled={githubBusy}
                    aria-label="Continue with GitHub"
                    aria-busy={githubBusy || undefined}
                  >
                    <GitHubMark />
                    <span>GitHub</span>
                  </button>
                </div>

                <div className="auth-divider" aria-hidden="true">
                  <span>or verify with email</span>
                </div>

                <form className="auth-form" onSubmit={handleRequestCode} noValidate>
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
                      aria-invalid={
                        error === "Enter a valid email address." ||
                        error === "No account for this email yet. Create an account first." ||
                        error === "That email already has an account. Log in instead."
                          ? true
                          : undefined
                      }
                      aria-describedby={error ? errorId : undefined}
                    />
                  </div>

                  {error ? (
                    <p className="auth-error" id={errorId} role="alert">
                      {error}
                    </p>
                  ) : null}

                  {suggestion ? (
                    <button
                      type="button"
                      className="auth-inline-switch"
                      onClick={handleSwitchFromSuggestion}
                    >
                      {suggestion === "signup"
                        ? "Create an account with this email"
                        : "Log in with this email instead"}
                    </button>
                  ) : null}

                  {notice ? (
                    <p className="auth-notice" id={noticeId} role="status">
                      {notice}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    className="button button-primary auth-submit"
                    disabled={submitting || emailMode === "checking"}
                  >
                    {emailMode === "checking"
                      ? "Checking email…"
                      : submitting
                        ? "Sending code…"
                        : "Send code"}
                  </button>
                </form>

                <p className="auth-note">
                  {emailLive
                    ? "We'll email you a 6-digit code. Your profile, photo, and theme sync to your account; Google and GitHub sign-in store no passwords."
                    : emailMode === "checking"
                      ? "Checking how email sign-in is set up…"
                      : AUTH_ENABLED
                        ? "Email delivery isn't connected yet, so codes show on screen in preview. Google and GitHub sign-in still work and sync your profile."
                        : GOOGLE_CLIENT_ID || (GITHUB_CLIENT_ID && GITHUB_TOKEN_ENDPOINT)
                          ? "Preview: codes show on screen and profiles stay in this browser. Google sign-in uses Google's popup; social sign-in stores only your name, email, and profile photo."
                          : "Preview only: codes show on screen and profiles stay in this browser — nothing is sent anywhere."}
                </p>
              </>
            ) : (
              <form className="auth-form auth-form--verify" onSubmit={handleVerify} noValidate>
                <div className="auth-field">
                  <label htmlFor={codeId}>6-digit code</label>
                  <input
                    ref={codeRef}
                    id={codeId}
                    name="code"
                    type="text"
                    className="auth-code-input mono"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoComplete="one-time-code"
                    placeholder="000000"
                    value={code}
                    onChange={(event) => {
                      setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                      clearFeedback();
                    }}
                    aria-invalid={
                      error === "Enter the 6-digit code." ||
                      error === "That code isn't right. Check it and try again."
                        ? true
                        : undefined
                    }
                    aria-describedby={
                      pending && !emailLive
                        ? `${previewId}${error ? ` ${errorId}` : ""}`
                        : error
                          ? errorId
                          : undefined
                    }
                  />
                </div>

                {!emailLive && pending?.code ? (
                  <div className="auth-preview-code" id={previewId}>
                    <span>
                      <strong>Preview</strong> — no email was sent. Code:{" "}
                      <span className="mono" aria-live="polite">
                        {pending.code}
                      </span>
                    </span>
                    <button type="button" className="auth-text-button" onClick={handleUsePreviewCode}>
                      Use code
                    </button>
                  </div>
                ) : null}

                {emailLive ? (
                  <p className="auth-note auth-verify-note">
                    The code expires in 10 minutes. Check spam if it doesn&apos;t arrive.
                  </p>
                ) : null}

                {error ? (
                  <p className="auth-error" id={errorId} role="alert">
                    {error}
                  </p>
                ) : null}

                {notice ? (
                  <p className="auth-notice" id={noticeId} role="status">
                    {notice}
                  </p>
                ) : null}

                <button
                  type="submit"
                  className="button button-primary auth-submit"
                  disabled={verifying}
                >
                  {verifying
                    ? "Verifying…"
                    : mode === "login"
                      ? "Verify & log in"
                      : "Verify & create profile"}
                </button>

                <div className="auth-verify-foot">
                  <button type="button" className="auth-text-button" onClick={handleEditEmail}>
                    Use a different email
                  </button>
                  <button
                    type="button"
                    className="auth-text-button"
                    onClick={handleResend}
                    disabled={resendIn > 0 || submitting}
                  >
                    {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        <p className="auth-footnote">
          <IconLock width={11} height={11} />
          <span>The app runs locally — a profile is only for cloud models and backup.</span>
        </p>
      </main>
    </div>
  );
}
