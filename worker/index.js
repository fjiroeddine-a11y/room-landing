/**
 * Small auth Worker for the static site.
 *
 * Routes (all JSON, CORS restricted to ALLOWED_ORIGINS):
 *   POST /  or  POST /github/token
 *     { code, redirect_uri } -> exchanges a GitHub OAuth code using the client
 *     secret kept in this Worker, returns { profile, token? }. The GitHub
 *     access token never reaches the browser. A session token is issued when
 *     the AUTH_KV binding is configured.
 *   POST /google/session
 *     { access_token } -> verifies the Google token with Google's userinfo
 *     endpoint, upserts the account, returns { token, profile }.
 *   POST /email/request
 *     { email, mode: "login"|"signup" } -> sends a 6-digit code with Resend.
 *   POST /email/verify
 *     { email, code, mode, name? } -> verifies the code, returns { token, profile }.
 *   GET /status        -> public capabilities { ok, email, accounts, app }
 *   GET /account       (Authorization: Bearer <session token>) -> { profile }
 *   PATCH /account     (Authorization: Bearer <session token>) -> { profile }
 *     updates name, customAvatar, showPhoto, and preferences (incl. theme).
 *
 * Required secrets/vars:
 *   GITHUB_CLIENT_ID      var in wrangler.toml (public)
 *   GITHUB_CLIENT_SECRET  secret (wrangler secret put GITHUB_CLIENT_SECRET)
 *   RESEND_API_KEY        secret (wrangler secret put RESEND_API_KEY)
 *   EMAIL_FROM            var in wrangler.toml (verified sender/domain)
 *   ALLOWED_ORIGINS       comma-separated browser origins
 *   ALLOWED_REDIRECT_URIS comma-separated callback URLs (must match the app)
 *   AUTH_KV               KV namespace binding (accounts, OTPs, sessions)
 */

const TOKEN_URL = "https://github.com/login/oauth/access_token";
const API_URL = "https://api.github.com";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo";
const RESEND_URL = "https://api.resend.com/emails";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const OTP_TTL_SECONDS = 600;
const OTP_COOLDOWN_SECONDS = 20;
const OTP_MAX_PER_HOUR = 8;
const OTP_MAX_ATTEMPTS = 5;
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const MAX_AVATAR_LENGTH = 800000;
const DATA_AVATAR_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const THEME_PRESETS = ["warm", "cold", "moss", "dusk", "custom"];
const THEME_COLOR_KEYS = ["bg", "surface", "foreground", "muted", "accent"];

function list(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function cleanName(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function hasKv(env) {
  return Boolean(env && env.AUTH_KV && typeof env.AUTH_KV.get === "function");
}

function randomHex(bytes = 16) {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return Array.from(data, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function accountKey(email) {
  return `account:${email}`;
}

async function sessionKey(token) {
  return `session:${await sha256Hex(token)}`;
}

async function getJson(kv, key) {
  try {
    const raw = await kv.get(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

async function putJson(kv, key, value, options) {
  await kv.put(key, JSON.stringify(value), options);
}

function sanitizeAvatar(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > MAX_AVATAR_LENGTH) return undefined;
  if (DATA_AVATAR_PATTERN.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.protocol === "https:") return url.toString();
  } catch {
    // Not a URL.
  }
  return undefined;
}

function sanitizeTheme(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const preset = typeof raw.preset === "string" ? raw.preset : "";
  if (!THEME_PRESETS.includes(preset)) return undefined;
  const theme = { preset };
  if (raw.custom && typeof raw.custom === "object") {
    const custom = {};
    for (const key of THEME_COLOR_KEYS) {
      const color = raw.custom[key];
      if (typeof color === "string" && HEX_COLOR.test(color)) custom[key] = color.toLowerCase();
    }
    if (Object.keys(custom).length > 0) theme.custom = custom;
  }
  return theme;
}

function sanitizePreferences(raw, base = {}) {
  const next = { ...base };
  if (!raw || typeof raw !== "object") return next;
  if (raw.modelSource === "cloud" || raw.modelSource === "ollama" || raw.modelSource === "own") {
    next.modelSource = raw.modelSource;
  }
  if (typeof raw.backupChats === "boolean") next.backupChats = raw.backupChats;
  if ("theme" in raw) {
    if (raw.theme === null) delete next.theme;
    else {
      const theme = sanitizeTheme(raw.theme);
      if (theme) next.theme = theme;
    }
  }
  return next;
}

function publicProfile(account) {
  const profile = {
    email: account.email,
    name: account.name || "",
    provider: account.provider || "email",
  };
  if (account.avatar) profile.avatar = account.avatar;
  if (account.customAvatar) profile.customAvatar = account.customAvatar;
  if (typeof account.showPhoto === "boolean") profile.showPhoto = account.showPhoto;
  if (account.preferences && Object.keys(account.preferences).length > 0) {
    profile.preferences = account.preferences;
  }
  if (account.createdAt) profile.createdAt = account.createdAt;
  if (account.updatedAt) profile.updatedAt = account.updatedAt;
  return profile;
}

async function createSession(env, email) {
  const token = randomHex(32);
  await putJson(
    env.AUTH_KV,
    await sessionKey(token),
    { email, createdAt: new Date().toISOString() },
    { expirationTtl: SESSION_TTL_SECONDS },
  );
  return token;
}

async function authenticate(request, env) {
  if (!hasKv(env)) return null;
  const header = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) return null;
  const token = match[1];
  if (token.length > 256) return null;
  const session = await getJson(env.AUTH_KV, await sessionKey(token));
  if (!session || typeof session.email !== "string") return null;
  const account = await getJson(env.AUTH_KV, accountKey(session.email));
  if (!account) return null;
  return { account, session };
}

async function readJson(request) {
  try {
    const payload = await request.json();
    return payload && typeof payload === "object" ? payload : null;
  } catch {
    return null;
  }
}

async function sendOtpEmail(env, email, code) {
  const apiKey = String(env.RESEND_API_KEY || "").trim();
  if (!apiKey) return { ok: false, error: "email_not_configured" };
  const appName = String(env.APP_NAME || "room").trim() || "room";
  const from = String(env.EMAIL_FROM || `${appName} <onboarding@resend.dev>`).trim();
  const text = `Your ${appName} verification code is ${code}. It expires in 10 minutes. If you didn't ask for this code, you can ignore this email.`;
  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;line-height:1.5;color:#1a1a1a"><p>Your ${appName} verification code is:</p><p style="font-size:28px;font-weight:600;letter-spacing:0.18em;margin:18px 0">${code}</p><p>It expires in 10 minutes. If you didn't ask for this code, you can ignore this email.</p></div>`;

  let response;
  try {
    response = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: `${appName} verification code: ${code}`,
        text,
        html,
      }),
    });
  } catch {
    return { ok: false, error: "upstream_unreachable" };
  }

  if (!response.ok) return { ok: false, error: "email_send_failed" };
  return { ok: true };
}

async function handleEmailRequest(request, env, corsHeaders) {
  if (!hasKv(env)) return json({ error: "server_not_configured" }, 500, corsHeaders);
  const payload = await readJson(request);
  if (!payload) return json({ error: "invalid_json" }, 400, corsHeaders);

  const email = normalizeEmail(payload.email);
  const mode = payload.mode === "signup" ? "signup" : "login";
  if (!EMAIL_PATTERN.test(email)) return json({ error: "invalid_email" }, 400, corsHeaders);

  const kv = env.AUTH_KV;
  const existing = await getJson(kv, accountKey(email));
  if (mode === "login" && !existing) {
    return json({ error: "account_not_found" }, 404, corsHeaders);
  }
  if (mode === "signup" && existing) {
    return json({ error: "account_exists" }, 409, corsHeaders);
  }

  const now = Date.now();
  const cooldown = await kv.get(`otp-cooldown:${email}`);
  if (cooldown) {
    return json({ error: "rate_limited", retry_after: OTP_COOLDOWN_SECONDS }, 429, corsHeaders);
  }

  const hourKey = `otp-hour:${email}`;
  const hour = await getJson(kv, hourKey);
  let hourCount = 0;
  if (hour && typeof hour.count === "number") {
    if (typeof hour.resetAt === "number" && hour.resetAt > now) hourCount = hour.count;
  }
  if (hourCount >= OTP_MAX_PER_HOUR) {
    return json({ error: "rate_limited", retry_after: 900 }, 429, corsHeaders);
  }

  if (!String(env.RESEND_API_KEY || "").trim()) {
    return json({ error: "email_not_configured" }, 503, corsHeaders);
  }

  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  const code = String(100000 + (values[0] % 900000));
  const sent = await sendOtpEmail(env, email, code);
  if (!sent.ok) {
    const status = sent.error === "email_not_configured" ? 503 : 502;
    return json({ error: sent.error }, status, corsHeaders);
  }

  const salt = randomHex(16);
  const hash = await sha256Hex(`${salt}:${code}:${email}`);
  await putJson(
    kv,
    `otp:${email}`,
    { hash, salt, expiresAt: now + OTP_TTL_SECONDS * 1000, attempts: 0 },
    { expirationTtl: OTP_TTL_SECONDS },
  );
  await kv.put(`otp-cooldown:${email}`, "1", { expirationTtl: OTP_COOLDOWN_SECONDS });
  const resetAt = hour && typeof hour.resetAt === "number" && hour.resetAt > now ? hour.resetAt : now + 3600 * 1000;
  await putJson(kv, hourKey, { count: hourCount + 1, resetAt }, { expirationTtl: 3600 });

  return json(
    { ok: true, expires_in: OTP_TTL_SECONDS, resend_in: OTP_COOLDOWN_SECONDS },
    200,
    corsHeaders,
  );
}

async function handleEmailVerify(request, env, corsHeaders) {
  if (!hasKv(env)) return json({ error: "server_not_configured" }, 500, corsHeaders);
  const payload = await readJson(request);
  if (!payload) return json({ error: "invalid_json" }, 400, corsHeaders);

  const email = normalizeEmail(payload.email);
  const mode = payload.mode === "signup" ? "signup" : "login";
  const code = typeof payload.code === "string" ? payload.code.replace(/\D/g, "") : "";
  if (!EMAIL_PATTERN.test(email)) return json({ error: "invalid_email" }, 400, corsHeaders);
  if (code.length !== 6) return json({ error: "invalid_code" }, 400, corsHeaders);

  const kv = env.AUTH_KV;
  const otpKey = `otp:${email}`;
  const otp = await getJson(kv, otpKey);
  if (!otp || typeof otp.hash !== "string" || typeof otp.salt !== "string") {
    return json({ error: "code_expired" }, 400, corsHeaders);
  }
  const now = Date.now();
  if (typeof otp.expiresAt !== "number" || otp.expiresAt <= now) {
    await kv.delete(otpKey);
    return json({ error: "code_expired" }, 400, corsHeaders);
  }
  const attempts = typeof otp.attempts === "number" ? otp.attempts : 0;
  if (attempts >= OTP_MAX_ATTEMPTS) {
    return json({ error: "too_many_attempts" }, 429, corsHeaders);
  }

  const hash = await sha256Hex(`${otp.salt}:${code}:${email}`);
  if (!safeEqual(hash, otp.hash)) {
    const nextAttempts = attempts + 1;
    const remainingTtl = Math.max(60, Math.ceil((otp.expiresAt - now) / 1000));
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      await kv.delete(otpKey);
      return json({ error: "too_many_attempts" }, 429, corsHeaders);
    }
    await putJson(kv, otpKey, { ...otp, attempts: nextAttempts }, { expirationTtl: remainingTtl });
    return json(
      { error: "invalid_code", attempts_left: OTP_MAX_ATTEMPTS - nextAttempts },
      400,
      corsHeaders,
    );
  }

  const existing = await getJson(kv, accountKey(email));
  let account;
  if (mode === "signup") {
    if (existing) return json({ error: "account_exists" }, 409, corsHeaders);
    const name = cleanName(payload.name);
    if (!name) return json({ error: "name_required" }, 400, corsHeaders);
    if (name.length > 60) return json({ error: "name_too_long" }, 400, corsHeaders);
    account = {
      email,
      name,
      provider: "email",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } else {
    if (!existing) return json({ error: "account_not_found" }, 404, corsHeaders);
    account = { ...existing, provider: "email", updatedAt: new Date().toISOString() };
  }

  await putJson(kv, accountKey(email), account);
  await kv.delete(otpKey);
  const token = await createSession(env, email);
  return json({ token, profile: publicProfile(account) }, 200, corsHeaders);
}

async function upsertOAuthAccount(env, { email, name, provider, avatar }) {
  const kv = env.AUTH_KV;
  const existing = await getJson(kv, accountKey(email));
  const now = new Date().toISOString();
  let account;
  if (existing) {
    account = {
      ...existing,
      provider,
      name: existing.name || name || email.split("@")[0],
      ...(avatar ? { avatar } : {}),
      updatedAt: now,
    };
  } else {
    account = {
      email,
      name: name || email.split("@")[0],
      provider,
      ...(avatar ? { avatar } : {}),
      createdAt: now,
      updatedAt: now,
    };
  }
  await putJson(kv, accountKey(email), account);
  const token = await createSession(env, email);
  return { account, token };
}

async function handleGoogleSession(request, env, corsHeaders) {
  if (!hasKv(env)) return json({ error: "server_not_configured" }, 500, corsHeaders);
  const payload = await readJson(request);
  if (!payload) return json({ error: "invalid_json" }, 400, corsHeaders);
  const accessToken =
    typeof payload.access_token === "string" ? payload.access_token.trim() : "";
  if (!accessToken || accessToken.length > 4096) {
    return json({ error: "google_token_invalid" }, 401, corsHeaders);
  }

  let response;
  try {
    response = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    return json({ error: "upstream_unreachable" }, 502, corsHeaders);
  }
  if (!response.ok) return json({ error: "google_token_invalid" }, 401, corsHeaders);

  let info;
  try {
    info = await response.json();
  } catch {
    return json({ error: "profile_unavailable" }, 502, corsHeaders);
  }
  if (!info || typeof info !== "object") {
    return json({ error: "profile_unavailable" }, 502, corsHeaders);
  }
  if (info.email_verified === false) {
    return json({ error: "email_unverified" }, 401, corsHeaders);
  }
  const email = normalizeEmail(info.email);
  if (!EMAIL_PATTERN.test(email)) return json({ error: "email_unavailable" }, 502, corsHeaders);
  const name = cleanName(info.name).slice(0, 60);
  const avatar = sanitizeAvatar(info.picture);

  const { account, token } = await upsertOAuthAccount(env, {
    email,
    name,
    provider: "google",
    avatar,
  });
  return json({ token, profile: publicProfile(account) }, 200, corsHeaders);
}

async function handleAccountGet(request, env, corsHeaders) {
  const auth = await authenticate(request, env);
  if (!auth) return json({ error: "unauthorized" }, 401, corsHeaders);
  return json({ profile: publicProfile(auth.account) }, 200, corsHeaders);
}

async function handleAccountPatch(request, env, corsHeaders) {
  const auth = await authenticate(request, env);
  if (!auth) return json({ error: "unauthorized" }, 401, corsHeaders);
  const payload = await readJson(request);
  if (!payload) return json({ error: "invalid_json" }, 400, corsHeaders);

  const account = { ...auth.account };
  if ("name" in payload) {
    const name = cleanName(payload.name);
    if (!name) return json({ error: "name_required" }, 400, corsHeaders);
    if (name.length > 60) return json({ error: "name_too_long" }, 400, corsHeaders);
    account.name = name;
  }
  if ("showPhoto" in payload) {
    if (typeof payload.showPhoto !== "boolean") {
      return json({ error: "invalid_show_photo" }, 400, corsHeaders);
    }
    account.showPhoto = payload.showPhoto;
  }
  if ("customAvatar" in payload) {
    if (payload.customAvatar === null || payload.customAvatar === "") {
      delete account.customAvatar;
    } else {
      const avatar = sanitizeAvatar(payload.customAvatar);
      if (!avatar || !DATA_AVATAR_PATTERN.test(avatar)) {
        return json({ error: "invalid_avatar" }, 400, corsHeaders);
      }
      account.customAvatar = avatar;
    }
  }
  if ("preferences" in payload) {
    account.preferences = sanitizePreferences(payload.preferences, auth.account.preferences || {});
  }
  account.updatedAt = new Date().toISOString();
  await putJson(env.AUTH_KV, accountKey(account.email), account);
  return json({ profile: publicProfile(account) }, 200, corsHeaders);
}

async function handleGithubExchange(request, env, corsHeaders) {
  const clientId = String(env.GITHUB_CLIENT_ID || "").trim();
  const clientSecret = String(env.GITHUB_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return json({ error: "server_not_configured" }, 500, corsHeaders);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400, corsHeaders);
  }
  if (!payload || typeof payload !== "object") {
    return json({ error: "invalid_json" }, 400, corsHeaders);
  }

  const code = typeof payload.code === "string" ? payload.code.trim() : "";
  const redirectUri =
    typeof payload.redirect_uri === "string" ? payload.redirect_uri.trim() : "";

  if (!code || !redirectUri) {
    return json({ error: "missing_fields" }, 400, corsHeaders);
  }
  if (!list(env.ALLOWED_REDIRECT_URIS).includes(redirectUri)) {
    return json({ error: "redirect_not_allowed" }, 400, corsHeaders);
  }

  let tokenResponse;
  try {
    tokenResponse = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "room-auth-worker",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });
  } catch {
    return json({ error: "upstream_unreachable" }, 502, corsHeaders);
  }

  let tokenBody = null;
  try {
    tokenBody = await tokenResponse.json();
  } catch {
    tokenBody = null;
  }

  if (
    !tokenResponse.ok ||
    !tokenBody ||
    typeof tokenBody.access_token !== "string" ||
    !tokenBody.access_token
  ) {
    const error =
      tokenBody && typeof tokenBody.error === "string" ? tokenBody.error : "exchange_failed";
    const description =
      tokenBody && typeof tokenBody.error_description === "string"
        ? tokenBody.error_description
        : "GitHub didn't return an access token.";
    return json({ error, error_description: description }, 400, corsHeaders);
  }

  const accessToken = tokenBody.access_token;
  const apiHeaders = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "room-auth-worker",
  };

  let user;
  try {
    const userResponse = await fetch(`${API_URL}/user`, { headers: apiHeaders });
    if (!userResponse.ok) {
      return json({ error: "profile_unavailable" }, 502, corsHeaders);
    }
    user = await userResponse.json();
  } catch {
    return json({ error: "upstream_unreachable" }, 502, corsHeaders);
  }

  if (!user || typeof user !== "object") {
    return json({ error: "profile_unavailable" }, 502, corsHeaders);
  }

  const login = typeof user.login === "string" ? user.login.trim() : "";
  const id = typeof user.id === "number" ? user.id : null;
  const name = typeof user.name === "string" ? user.name.trim() : "";
  const avatarUrl = typeof user.avatar_url === "string" ? user.avatar_url.trim() : "";
  let email = typeof user.email === "string" ? user.email.trim() : "";

  if (!EMAIL_PATTERN.test(email)) {
    try {
      const emailsResponse = await fetch(`${API_URL}/user/emails`, { headers: apiHeaders });
      if (emailsResponse.ok) {
        const emails = await emailsResponse.json();
        if (Array.isArray(emails)) {
          const verified = emails.filter(
            (entry) =>
              entry &&
              typeof entry === "object" &&
              entry.verified === true &&
              typeof entry.email === "string",
          );
          const primary = verified.find((entry) => entry.primary === true) || verified[0];
          if (primary) email = primary.email.trim();
        }
      }
    } catch {
      // Fall through to the public noreply address below.
    }
  }

  if (!EMAIL_PATTERN.test(email) && login) {
    email = `${id ? `${id}+` : ""}${login}@users.noreply.github.com`;
  }
  if (!EMAIL_PATTERN.test(email)) {
    return json({ error: "email_unavailable" }, 502, corsHeaders);
  }

  const normalizedEmail = email.toLowerCase();
  let responseProfile = {
    login,
    id,
    name: name || login,
    email: normalizedEmail,
    avatar_url: avatarUrl,
  };
  let sessionToken;

  if (hasKv(env)) {
    try {
      const { account, token } = await upsertOAuthAccount(env, {
        email: normalizedEmail,
        name: cleanName(name || login).slice(0, 60),
        provider: "github",
        avatar: sanitizeAvatar(avatarUrl),
      });
      sessionToken = token;
      responseProfile = {
        ...responseProfile,
        ...publicProfile(account),
        login,
        id,
        avatar_url: avatarUrl,
      };
    } catch {
      return json({ error: "storage_unavailable" }, 500, corsHeaders);
    }
  }

  return json(
    sessionToken ? { profile: responseProfile, token: sessionToken } : { profile: responseProfile },
    200,
    corsHeaders,
  );
}

export default {
  async fetch(request, env = {}) {
    const origin = request.headers.get("Origin") || "";
    const originAllowed = Boolean(origin) && list(env.ALLOWED_ORIGINS).includes(origin);
    const corsHeaders = {
      "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
      ...(originAllowed ? { "Access-Control-Allow-Origin": origin } : {}),
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const pathname = new URL(request.url).pathname.replace(/\/+$/, "") || "/";

    if (origin && !originAllowed) {
      return json({ error: "origin_not_allowed" }, 403, {});
    }

    const requireBrowserOrigin = () => {
      if (originAllowed) return null;
      return json({ error: "origin_not_allowed" }, 403, {});
    };

    if (pathname === "/status") {
      if (request.method !== "GET") {
        return json({ error: "method_not_allowed" }, 405, corsHeaders);
      }
      return json(
        {
          ok: true,
          email: Boolean(String(env.RESEND_API_KEY || "").trim()),
          accounts: hasKv(env),
          app: String(env.APP_NAME || "room").trim() || "room",
        },
        200,
        corsHeaders,
      );
    }

    if (pathname === "/" || pathname === "/github/token") {
      if (request.method !== "POST") {
        return json({ error: "method_not_allowed" }, 405, corsHeaders);
      }
      const denied = requireBrowserOrigin();
      if (denied) return denied;
      return handleGithubExchange(request, env, corsHeaders);
    }

    if (pathname === "/email/request") {
      if (request.method !== "POST") {
        return json({ error: "method_not_allowed" }, 405, corsHeaders);
      }
      const denied = requireBrowserOrigin();
      if (denied) return denied;
      return handleEmailRequest(request, env, corsHeaders);
    }

    if (pathname === "/email/verify") {
      if (request.method !== "POST") {
        return json({ error: "method_not_allowed" }, 405, corsHeaders);
      }
      const denied = requireBrowserOrigin();
      if (denied) return denied;
      return handleEmailVerify(request, env, corsHeaders);
    }

    if (pathname === "/google/session") {
      if (request.method !== "POST") {
        return json({ error: "method_not_allowed" }, 405, corsHeaders);
      }
      const denied = requireBrowserOrigin();
      if (denied) return denied;
      return handleGoogleSession(request, env, corsHeaders);
    }

    if (pathname === "/account") {
      if (request.method === "GET") return handleAccountGet(request, env, corsHeaders);
      if (request.method === "PATCH") return handleAccountPatch(request, env, corsHeaders);
      return json({ error: "method_not_allowed" }, 405, corsHeaders);
    }

    return json({ error: "not_found" }, 404, corsHeaders);
  },
};
