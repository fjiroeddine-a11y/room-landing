import type { ThemePreference } from "./theme";

export type AccountProvider = "email" | "google" | "github";
export type ModelSource = "cloud" | "ollama" | "own";

export type AccountPreferences = {
  modelSource?: ModelSource;
  backupChats?: boolean;
  theme?: ThemePreference;
};

export type Account = {
  email: string;
  name?: string;
  provider?: AccountProvider;
  /** Provider profile photo URL (Google picture or GitHub avatar). */
  avatar?: string;
  /** User-imported profile photo, stored as a small data URL. */
  customAvatar?: string;
  /** Set to false when the person prefers the default illustrated portrait. */
  showPhoto?: boolean;
  preferences?: AccountPreferences;
};

export const SESSION_KEY = "room:account";
export const ACCOUNTS_KEY = "room:accounts";
export const AUTH_SESSION_KEY = "room:auth-session";
const MAX_AVATAR_LENGTH = 800000;
const DATA_AVATAR_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

/**
 * Only allow https image URLs or small raster data URLs (imported photos);
 * never render arbitrary URLs or SVG.
 */
export function sanitizeAvatarUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_AVATAR_LENGTH) return undefined;
  if (DATA_AVATAR_PATTERN.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

/** Imported photo takes precedence over a provider photo. */
export function accountPhotoUrl(account: Account | null | undefined): string | null {
  if (!account || account.showPhoto === false) return null;
  return sanitizeAvatarUrl(account.customAvatar) ?? sanitizeAvatarUrl(account.avatar) ?? null;
}

export function hasAccountPhoto(account: Account | null | undefined): boolean {
  if (!account) return false;
  return Boolean(sanitizeAvatarUrl(account.customAvatar) ?? sanitizeAvatarUrl(account.avatar));
}

export type AuthSession = { email: string; token: string };

export function readAuthSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const email = (parsed as { email?: unknown }).email;
    const token = (parsed as { token?: unknown }).token;
    if (typeof email !== "string" || typeof token !== "string" || !token) return null;
    return { email: normalizeEmail(email), token };
  } catch {
    return null;
  }
}

export function saveAuthSession(email: string, token: string) {
  try {
    window.localStorage.setItem(
      AUTH_SESSION_KEY,
      JSON.stringify({ email: normalizeEmail(email), token }),
    );
  } catch {
    // Without storage the session still works for this page view.
  }
}

export function clearAuthSession() {
  try {
    window.localStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Nothing to clean up.
  }
}

function notifyAccountChange() {
  try {
    window.dispatchEvent(new Event("room:account"));
  } catch {
    // Listeners are an enhancement only.
  }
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
  notifyAccountChange();

  return account;
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Nothing to clean up.
  }
  notifyAccountChange();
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
      window.localStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch {
    // Nothing else to clean up.
  }
  notifyAccountChange();
}
