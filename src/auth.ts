import {
  clearAuthSession,
  findAccount,
  normalizeEmail,
  persistAccount,
  readAuthSession,
  readSession,
  sanitizeAvatarUrl,
  type Account,
  type AccountProvider,
} from "./account";
import { AUTH_ENDPOINT } from "./config";
import { applyTheme, type ThemePreference } from "./theme";

export const AUTH_ENABLED = Boolean(AUTH_ENDPOINT);

export type AuthMode = "login" | "signup";

export type AuthStatus = {
  ok: boolean;
  email: boolean;
  accounts: boolean;
};

export type ServerProfile = {
  email: string;
  name?: string;
  provider?: AccountProvider;
  avatar?: string;
  customAvatar?: string;
  showPhoto?: boolean;
  preferences?: {
    modelSource?: "cloud" | "ollama" | "own";
    backupChats?: boolean;
    theme?: ThemePreference;
  };
};

export type AccountPatch = {
  name?: string;
  showPhoto?: boolean;
  customAvatar?: string | null;
  preferences?: {
    modelSource?: "cloud" | "ollama" | "own";
    backupChats?: boolean;
    theme?: ThemePreference;
  };
};

export class AuthError extends Error {
  code: string;
  status: number;
  retryAfter?: number;

  constructor(code: string, status: number, retryAfter?: number) {
    super(code);
    this.name = "AuthError";
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function authRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string } = {},
): Promise<T> {
  if (!AUTH_ENDPOINT) throw new AuthError("not_configured", 0);
  let response: Response;
  try {
    response = await fetch(`${AUTH_ENDPOINT}${path}`, {
      method: options.method ?? "POST",
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });
  } catch {
    throw new AuthError("network", 0);
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const body = (data ?? {}) as { error?: unknown; retry_after?: unknown };
    const code = typeof body.error === "string" ? body.error : "server_error";
    const retryAfter = typeof body.retry_after === "number" ? body.retry_after : undefined;
    throw new AuthError(code, response.status, retryAfter);
  }

  return (data ?? {}) as T;
}

export function serverProfileToAccount(profile: ServerProfile): Account {
  const account: Account = {
    email: profile.email,
    provider: profile.provider ?? "email",
  };
  if (typeof profile.name === "string" && profile.name.trim()) account.name = profile.name;
  const avatar = sanitizeAvatarUrl(profile.avatar);
  if (avatar) account.avatar = avatar;
  const customAvatar = sanitizeAvatarUrl(profile.customAvatar);
  if (customAvatar) account.customAvatar = customAvatar;
  if (typeof profile.showPhoto === "boolean") account.showPhoto = profile.showPhoto;
  if (profile.preferences) account.preferences = profile.preferences;
  return account;
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const data = await authRequest<Partial<AuthStatus>>("/status", { method: "GET" });
  return {
    ok: data.ok === true,
    email: data.email === true,
    accounts: data.accounts === true,
  };
}

export async function requestEmailCode(email: string, mode: AuthMode) {
  return authRequest<{ ok: true; expires_in: number; resend_in: number }>("/email/request", {
    body: { email, mode },
  });
}

export async function verifyEmailCode(input: {
  email: string;
  code: string;
  mode: AuthMode;
  name?: string;
}) {
  return authRequest<{ token: string; profile: ServerProfile }>("/email/verify", {
    body: {
      email: input.email,
      code: input.code,
      mode: input.mode,
      ...(input.name ? { name: input.name } : {}),
    },
  });
}

export async function createGoogleSession(accessToken: string) {
  return authRequest<{ token: string; profile: ServerProfile }>("/google/session", {
    body: { access_token: accessToken },
  });
}

export async function fetchAccount(token: string) {
  return authRequest<{ profile: ServerProfile }>("/account", { method: "GET", token });
}

export async function updateAccount(token: string, patch: AccountPatch) {
  return authRequest<{ profile: ServerProfile }>("/account", {
    method: "PATCH",
    token,
    body: patch,
  });
}

/**
 * Pull the latest name, photo, and preferences saved on the account server into
 * this browser. Returns the refreshed local session, or null when there is no
 * server session to sync.
 */
export async function syncAccountFromServer(): Promise<Account | null> {
  if (!AUTH_ENABLED) return null;
  const auth = readAuthSession();
  if (!auth) return null;
  try {
    const { profile } = await fetchAccount(auth.token);
    const serverEmail = normalizeEmail(profile.email || auth.email);
    if (serverEmail !== auth.email) return readSession();
    const serverAccount = serverProfileToAccount({ ...profile, email: serverEmail });
    const existing = findAccount(serverEmail);
    const next = persistAccount({
      ...existing,
      ...serverAccount,
      email: serverEmail,
      // Server is authoritative for photo removal too.
      customAvatar: serverAccount.customAvatar,
      preferences: serverAccount.preferences ?? existing?.preferences,
    });
    applyTheme(next.preferences?.theme);
    return next;
  } catch (error) {
    if (error instanceof AuthError && error.code === "unauthorized") {
      clearAuthSession();
    }
    return readSession();
  }
}

export function authErrorMessage(error: unknown, fallback = "Something went wrong. Try again.") {
  const code = error instanceof AuthError ? error.code : "";
  switch (code) {
    case "account_not_found":
      return "No account for this email yet. Create an account first.";
    case "account_exists":
      return "That email already has an account. Log in instead.";
    case "invalid_code":
      return "That code isn't right. Check it and try again.";
    case "code_expired":
      return "That code expired. Ask for a new one.";
    case "too_many_attempts":
      return "Too many tries. Ask for a new code.";
    case "rate_limited":
      return "Wait a moment before asking for another code.";
    case "email_not_configured":
      return "Email sending isn't set up yet. Try again soon.";
    case "email_send_failed":
    case "upstream_unreachable":
    case "network":
      return "Couldn't send the code right now. Check your connection and try again.";
    case "invalid_email":
      return "Enter a valid email address.";
    case "name_required":
      return "Add a name so it knows what to call you.";
    case "name_too_long":
      return "Keep your name under 60 characters.";
    case "unauthorized":
      return "Your session expired. Log in again to sync changes.";
    case "server_not_configured":
      return "Accounts aren't connected yet. Try again soon.";
    default:
      return fallback;
  }
}
