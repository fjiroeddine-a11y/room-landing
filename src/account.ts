export type AccountProvider = "email" | "google" | "github";

export type Account = {
  email: string;
  name?: string;
  provider?: AccountProvider;
};

export const SESSION_KEY = "room:account";
export const ACCOUNTS_KEY = "room:accounts";

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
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

/** Save the profile in this browser's account list and start a session. */
export function persistAccount(next: Account): Account {
  const clean = normalizeEmail(next.email);
  const account: Account = { ...next, email: clean };
  const accounts = readAccounts().filter((item) => normalizeEmail(item.email) !== clean);
  accounts.push(account);

  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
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
