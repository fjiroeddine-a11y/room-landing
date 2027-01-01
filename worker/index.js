/**
 * Small GitHub OAuth token-exchange Worker for the static site.
 *
 * POST /  (JSON { code, redirect_uri })
 *   -> exchanges the one-time code with GitHub using the client secret kept
 *      in this Worker's environment, fetches the GitHub profile, and returns
 *      { profile: { login, id, name, email } }. The access token never reaches
 *      the browser.
 *
 * Required secrets/vars:
 *   GITHUB_CLIENT_ID      var in wrangler.toml (public)
 *   GITHUB_CLIENT_SECRET  secret (wrangler secret put GITHUB_CLIENT_SECRET)
 *   ALLOWED_ORIGINS       comma-separated browser origins
 *   ALLOWED_REDIRECT_URIS comma-separated callback URLs (must match the app)
 */

const TOKEN_URL = "https://github.com/login/oauth/access_token";
const API_URL = "https://api.github.com";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

export default {
  async fetch(request, env = {}) {
    const origin = request.headers.get("Origin") || "";
    const allowOrigin = list(env.ALLOWED_ORIGINS).includes(origin) ? origin : "";
    const corsHeaders = {
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
      ...(allowOrigin ? { "Access-Control-Allow-Origin": allowOrigin } : {}),
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return json({ error: "method_not_allowed" }, 405, corsHeaders);
    }

    if (!allowOrigin) {
      return json({ error: "origin_not_allowed" }, 403, {});
    }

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

    return json(
      {
        profile: {
          login,
          id,
          name: name || login,
          email: email.toLowerCase(),
          avatar_url: avatarUrl,
        },
      },
      200,
      corsHeaders,
    );
  },
};
