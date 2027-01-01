export type AccountProvider = "email" | "google" | "github";
export type ModelSource = "cloud" | "ollama" | "own";

export type AccountPreferences = {
  modelSource?: ModelSource;
  backupChats?: boolean;
};

export type Account = {
  email: string;
  name?: string;
  provider?: AccountProvider;
  /** Provider profile photo URL (Google picture or GitHub avatar). */
  avatar?: string;
  /** Set to false when the person prefers the default illustrated portrait. */
  showPhoto?: boolean;
  preferences?: AccountPreferences;
};

export const SESSION_KEY = "room:account";
export const ACCOUNTS_KEY = "room:accounts";

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

/** Only allow https image URLs from providers; never render arbitrary URLs. */
export function sanitizeAvatarUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

/** Photo to display for an account, respecting the settings toggle. */
export function accountPhotoUrl(account: Account | null | undefined): string | null {
  if (!account || account.showPhoto === false) return null;
  return sanitizeAvatarUrl(account.avatar) ?? null;
}

export function providerName(provider?: AccountProvider) {
  if (provider === "google") return "Google";
  if (provider === "github") return "GitHub";
  return "email";
}

function isAccount(value: unknown): value is Account {
  if (!value || typeof value !== "object") return false;
  const email = (value as { email?: unknown }).email;
  return typeof email === "string";
}

export function readSession(): Account | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isAccount(parsed) ? parsed : null;
  } catch {
    // Storage can be unavailable in private modes; the page still works signed out.
    return null;
  }
}

export function readAccounts(): Account[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isAccount) : [];
  } catch {
    return [];
  }
}

export function findAccount(email: string): Account | undefined {
  const clean = normalizeEmail(email);
  return readAccounts().find((account) => normalizeEmail(account.email) === clean);
}

/**
 * Save the profile in this browser's account list and start a session.
 * Existing settings are preserved when a sign-in only supplies identity fields.
 */
export function persistAccount(next: Account): Account {
  const clean = normalizeEmail(next.email);
  const accounts = readAccounts();
  const existing = accounts.find((item) => normalizeEmail(item.email) === clean);
  const account: Account = { ...existing, ...next, email: clean };
  const rest = accounts.filter((item) => normalizeEmail(item.email) !== clean);
  rest.push(account);

  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(rest));
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(account));
  } catch {
    // Ignore storage failures; the session still works for this tab.
  }

  return account;
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Nothing to clean up.
  }
}

/** Remove the saved profile and its preferences from this browser. */
export function removeAccount(email: string) {
  const clean = normalizeEmail(email);
  const rest = readAccounts().filter((item) => normalizeEmail(item.email) !== clean);
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(rest));
    const session = readSession();
    if (!session || normalizeEmail(session.email) === clean) {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Nothing else to clean up.
  }
}
