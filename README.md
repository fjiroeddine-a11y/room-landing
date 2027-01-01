# room — landing, account, and settings site

The landing, download, and account site for **room**, a local-first desktop AI companion. Built with Vite, React, and TypeScript, with hand-written CSS and locally bundled fonts (Inter and JetBrains Mono).

The site covers the four download platforms (one universal Linux AppImage, Windows, macOS, Android), a profile-gated cloud experience (free cloud models and chat backup), email login/sign-up with 6-digit codes via Resend, Google sign-in, GitHub sign-in, and a profile settings page with custom photo upload, theme presets plus a custom theme editor, and account-synced settings through the Cloudflare Worker in `worker/`.

## Run it

Requires Node 20.19+ (or 22.12+).

```bash
npm install
npm run dev       # local dev server
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build
```

Copy `.env.example` to `.env.local` for local public configuration (`VITE_*` values only). `.env.local` and `worker/.dev.vars` are git-ignored.

## Rename the app

Open `src/config.ts` and change the single line at the top:

```ts
export const APP_NAME = "room";
```

Everything else follows from it: the wordmark, headlines, page title and description, nav, preview window, terminal prompts (`guest@<slug>`), download filenames, account copy, and footer. `APP_SLUG` is derived by lowercasing and stripping non-alphanumeric characters.

The worker uses its own `APP_NAME` variable in `worker/wrangler.toml` (currently `room`) for the verification email sender name and `/status` response; update it too when renaming. The only optional extra touchpoints are the static `<title>` and description in `index.html`, `login.html`, and `settings.html` (pre-hydration fallbacks that are replaced at runtime), and `public/favicon.svg` / the `LogoMark` component, which carry the logo mark rather than the name. Local storage keys (`room:account`, `room:accounts`, `room:auth-session`) are intentionally stable identifiers and do not need to change with the name.

## Pages

The Vite build has three HTML entries (see `rollupOptions.input` in `vite.config.ts`):

- `index.html` → the landing page (`src/main.tsx`, `src/App.tsx`)
- `login.html` → the account page (`src/login.tsx`, `src/components/Login.tsx`)
- `settings.html` → profile settings (`src/settings.tsx`, `src/components/Settings.tsx`)

`LOGIN_HREF`, `SIGNUP_HREF` (`login.html#signup`), `SETTINGS_HREF` (`settings.html`), and `HOME_HREF` in `src/config.ts` are relative so links work in dev and under the GitHub Pages project path. The header and footer both expose **Log in** and **Sign up**; on narrow screens they live in the mobile menu. A floating profile avatar (the portrait at the bottom-right) appears on the landing page: signed out it links to the account page; signed in it shows the custom photo, provider photo, or illustrated portrait (depending on settings) and links to settings.

### Accounts, email codes, and profile settings

- **Email log in / sign up** uses real Resend-delivered 6-digit codes when the site is built with `VITE_AUTH_ENDPOINT` and the Worker has `RESEND_API_KEY` configured. The page calls `GET /status` to choose between live delivery and an honest on-screen preview fallback. In live mode the code is sent by the Worker; in preview mode the code is shown on screen and accounts stay only in this browser.
  - Logging in with an email that has no account shows **"No account for this email yet. Create an account first."** and offers a switch to sign up with the email prefilled.
  - Signing up with an email that already has an account shows **"That email already has an account. Log in instead."** and offers the reverse switch to log in.
  - `login.html#signup` opens the sign-up tab directly.
  - Live mode has a 20-second resend cooldown; preview mode keeps the same flow without sending anything.
- **Continue with Google** opens Google's popup (Google Identity Services), reads name, email, and profile photo from Google's userinfo endpoint, and optionally verifies the token server-side through the Worker's `POST /google/session` to create a session token and account. If the account sync call is unavailable, Google sign-in still completes locally.
- **Continue with GitHub** uses GitHub's OAuth redirect flow. The browser redirects with a random `state` stored in `sessionStorage`, then sends the one-time callback code to the Worker, which exchanges it using the client secret kept server-side. The GitHub access token never reaches the browser. The profile photo comes from the Worker's `avatar_url` when present, otherwise from GitHub's avatar URL derived from the numeric `id` or `login`. When the Worker has KV configured it also returns a session token for account sync. Until both `VITE_GITHUB_CLIENT_ID` and `VITE_GITHUB_TOKEN_ENDPOINT` are set, the button shows a friendly "needs a small server" notice.
- **Custom profile photos**: signed-in people can upload a PNG, JPEG, or WebP up to 8 MB in settings. The browser center-crops and resizes it to a 256px WebP data URL (`src/avatarUpload.ts`), validates the result, and stores it as `customAvatar`. A provider photo stays saved separately as `avatar`; the show-photo switch picks whether any photo is displayed, and removing the custom photo restores the provider photo (or the illustrated portrait). Both URLs and data URLs are sanitized and length-limited on the client and Worker (800,000 characters max).
- **Themes**: settings offers four presets — **Warm** (default charcoal/apricot), **Cold**, **Moss**, and **Dusk** — plus a **Custom** editor for background, surface, foreground, secondary text, and accent colors. Choices preview live and save in the account's `preferences.theme`. `src/theme.ts` applies CSS custom properties, derives surface/border/text/accent variants, switches light/dark `color-scheme` based on background luminance, and raises text/accent contrast for light custom themes. The default is Warm.
- **Chat defaults**: default model source (free cloud, Ollama, or own API key) and chat backup toggle, saved in `preferences`. Copy reflects that free cloud models and chat backup require a profile while Ollama and your own provider keys work locally without one.
- **Sync**: signing in with Google, GitHub, or email creates/loads an account on the Worker and merges the server profile (name, photos, theme, chat defaults) over the local session. Landing, login, and settings call `syncAccountFromServer()` on load using the session token in `localStorage["room:auth-session"]`. Saving settings PATCHes the Worker; if sync fails, the save stays local and the UI says so. Removing a custom photo is sent as `customAvatar: null`, and the server is authoritative for that removal. Signing out clears both local and server session tokens and resets the theme to Warm. Deleting a profile removes it from this browser only; there is no server-side account deletion endpoint yet.

### Preview fallback

If `VITE_AUTH_ENDPOINT` is unset, the whole site is a local preview: email codes show on screen, profiles live in `localStorage`, and no email request is made. If the endpoint is set but the Worker reports `email: false` (for example `RESEND_API_KEY` is missing), email falls back to the on-screen preview while the UI says email delivery isn't connected yet; Google/GitHub sign-in and account sync still work.

## Auth Worker (email codes, OAuth sessions, account sync)

Everything server-side lives in [`worker/`](worker/), a Cloudflare Worker. It keeps all secrets server-side; only public client IDs/URLs belong in `.env.local` and the built site.

### Deploy the Worker

1. Authenticate Wrangler and create/confirm the KV namespace used for accounts, OTPs, and sessions:

   ```bash
   cd worker
   npx wrangler login
   npx wrangler kv namespace create AUTH_KV
   ```

   Put the returned namespace ID into `worker/wrangler.toml` under `[[kv_namespaces]]` (the checked-in config already has the ID for this deployment).

2. Set Worker variables in `worker/wrangler.toml`:

   ```toml
   [vars]
   GITHUB_CLIENT_ID = "Iv23li8ifMn4qjC55Iop"   # public GitHub App client ID
   APP_NAME = "room"
   EMAIL_FROM = "room <login@your-verified-domain.com>"
   ALLOWED_ORIGINS = "https://fjiroeddine-a11y.github.io,http://localhost:5173"
   ALLOWED_REDIRECT_URIS = "https://fjiroeddine-a11y.github.io/room-landing/login.html,http://localhost:5173/login.html"
   ```

   `EMAIL_FROM` must be a sender on a domain verified in your Resend account. Resend's default `onboarding@resend.dev` only delivers to your own Resend account address, so change it before opening sign-up to the public.

3. Set the two Worker secrets (never put them in `wrangler.toml`, `.env.example`, any `VITE_*` variable, or a committed file):

   ```bash
   cd worker
   npx wrangler secret put GITHUB_CLIENT_SECRET
   npx wrangler secret put RESEND_API_KEY
   ```

   For local Worker development, put them in `worker/.dev.vars` instead (git-ignored) and run `npx wrangler dev`.

4. Deploy:

   ```bash
   cd worker
   npx wrangler deploy
   ```

   The deployed Worker for this repo lives at `https://room-auth-worker.room-ai-login.workers.dev`. Requests from origins not listed in `ALLOWED_ORIGINS` are rejected with 403, and GitHub redirect URIs must match `ALLOWED_REDIRECT_URIS` (Google's userinfo call happens from the Worker using the popup access token).

5. Point the site at it in `.env.local`:

   ```bash
   VITE_AUTH_ENDPOINT=https://room-auth-worker.room-ai-login.workers.dev
   VITE_GITHUB_TOKEN_ENDPOINT=https://room-auth-worker.room-ai-login.workers.dev
   ```

   Rebuild and redeploy the site. `VITE_AUTH_ENDPOINT` turns on live email codes and account sync; `VITE_GITHUB_TOKEN_ENDPOINT` is the GitHub token-exchange URL (both can be the same Worker).

### Worker routes

All routes return JSON and set CORS headers for allowed origins. `OPTIONS` preflight is supported for `GET, POST, PATCH`. Secrets/vars are read from the Worker environment.

| Route | Purpose |
| --- | --- |
| `POST /` or `POST /github/token` | `{ code, redirect_uri }` → exchanges GitHub code, returns `{ profile }` (and `{ token }` when KV is configured). GitHub access token stays server-side. |
| `POST /google/session` | `{ access_token }` → verifies with Google userinfo, upserts account, returns `{ token, profile }`. |
| `POST /email/request` | `{ email, mode: "login" \| "signup" }` → validates account existence, generates a 6-digit code, sends via Resend. Returns `{ ok, expires_in, resend_in }`. |
| `POST /email/verify` | `{ email, code, mode, name? }` → verifies code, creates/loads account, returns `{ token, profile }`. |
| `GET /status` | Public capability check: `{ ok, email, accounts, app }`. Never exposes secrets. |
| `GET /account` | `Authorization: Bearer <session token>` → `{ profile }`. |
| `PATCH /account` | Updates `name`, `showPhoto`, `customAvatar` (`null` clears it), and `preferences` (model source, backup, theme). Returns `{ profile }`. |

OTP details: codes are 6 digits, stored only as a salted SHA-256 hash in KV under `otp:<email>` with a 10-minute TTL, 20-second resend cooldown, 8 requests per hour per email, and 5 verification attempts. A failed Resend send does not save the OTP or start the cooldown. Successful verification consumes the OTP. Session tokens are random, stored hashed in KV with a 30-day TTL in `session:<sha256(token)>`, and sent by the browser as a bearer token from `localStorage["room:auth-session"]`. Plaintext codes and Resend/GitHub secrets are never stored in KV or returned to the browser.

Profile data supported by the Worker: `name`, `provider` (`email` / `google` / `github`), `avatar` (https URL from OAuth), `customAvatar` (base64 WebP/PNG/JPEG data URL), `showPhoto`, and `preferences` (`modelSource`, `backupChats`, `theme`). Email login sets `provider: "email"`; OAuth upserts set `provider: "google"` or `"github"`.

## Turn on Google sign-in

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) → **Google Auth Platform** (or **APIs & Services → Credentials**) and create a project if you don't have one.
2. Open **Clients → Create client** (or "Create credentials → OAuth client ID") and pick **Web application**. If Google asks, configure the consent screen first (External is fine; add yourself as a test user while the app is in testing).
3. Under **Authorized JavaScript origins** add every origin you'll load the site from — scheme + host, **no trailing slash and no path** (so for the Pages project site use `https://fjiroeddine-a11y.github.io`, *not* `.../room-landing/`):
   - `http://localhost:5173` (local `npm run dev`)
   - `http://localhost:4173` (optional: local `npm run preview`)
   - `https://fjiroeddine-a11y.github.io` (GitHub Pages)
   - your custom domain too, if you add one later
   - **Leave "Authorized redirect URIs" empty.** The Google button uses a JavaScript popup (token flow), not a redirect, so it only needs JavaScript origins.
4. On the **OAuth consent screen / Audience** page, choose **External**; while the app's publishing status is **Testing**, add your own Google account under **Test users** (or publish the app; basic `openid email profile` scopes don't need verification). If you see `origin_mismatch` / "Access blocked" in the popup, the browser origin isn't listed in step 3 yet — save the change and wait a minute before retrying.
5. Create the client and copy the **Client ID** (ends in `.apps.googleusercontent.com`). Ignore the client secret — never put it in this repo.
6. Copy `.env.example` to `.env.local` and paste the ID:

   ```bash
   cp .env.example .env.local
   # then edit .env.local:
   # VITE_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   ```

   If the Worker is configured, also set `VITE_AUTH_ENDPOINT` (same Worker URL) so Google sign-in creates a synced account. Without `VITE_AUTH_ENDPOINT`, Google sign-in still works locally but does not sync.
7. Rebuild and redeploy. `.env.local` is git-ignored but Vite reads it during `npm run build`, so the client ID is baked into the build. Without it, the Google button shows a friendly "not connected yet" notice instead.

Common Google errors: `origin_mismatch` / "Access blocked" means the origin in step 3 doesn't match the browser address (check `http://` vs `https://`, port, and whether you used `localhost` or `127.0.0.1`); a blocked popup is a browser setting. When the Auth Worker is enabled it verifies the access token against Google's userinfo endpoint before creating a session.

## Turn on GitHub sign-in

Security first: never put a GitHub client secret, personal access token (`github_pat_…`), Google client secret, or Resend API key in `VITE_*` variables, this repo, or a chat message. If one leaks, revoke/rotate it right away. Only the **Client ID** (and the numeric App ID) are public and safe to embed in the site.

1. Create or open the GitHub App / OAuth App settings and use these values (GitHub's labels vary slightly between GitHub Apps and classic OAuth Apps):

   | Field | Value |
   | --- | --- |
   | App name | `room ai` |
   | Description | `Sign in to room for free cloud models and chat backup.` |
   | Homepage URL | `https://fjiroeddine-a11y.github.io/room-landing/` |
   | Authorization callback URL / Callback URL / Redirect URI | `https://fjiroeddine-a11y.github.io/room-landing/login.html` |
   | Local dev callback (GitHub Apps accept multiple callback URLs) | `http://localhost:5173/login.html` |

   - The callback path is case-sensitive and must match exactly, with no query string or hash. Classic OAuth Apps allow only one callback URL; swap it temporarily when testing locally.
   - No webhook URL is needed for sign-in. For a GitHub App, keep installation/repository access minimal; it is not used here. To read verified email addresses, grant the optional account permission **Email addresses: read** in the app settings; without it the Worker falls back to the public email or GitHub's `<id>+<login>@users.noreply.github.com` address.
   - Copy the **Client ID** (`Iv23li8ifMn4qjC55Iop` for this app) and generate/rotate a **Client secret** in the app settings.

2. Deploy the shared Auth Worker in [`worker/`](worker/) as described above and set `GITHUB_CLIENT_SECRET` with `wrangler secret put`. GitHub's token endpoint requires the client secret and has no browser CORS, so this server is what makes static-page GitHub login possible. The access token stays server-side.

   The Worker only accepts `POST` from allowed origins with a redirect URI on its allowlist. It exchanges the one-time code, fetches `/user` (and `/user/emails` when needed), upserts the account when KV is connected, and returns `{ profile: { login, id, name, email, avatar_url }, token? }`. When KV is not connected it still returns the profile without a session token. Never use a personal access token where an OAuth client secret belongs, and never commit the secret. The frontend falls back to `https://avatars.githubusercontent.com/u/<id>?v=4` (or `https://github.com/<login>.png?size=160`) when `avatar_url` is absent.

3. In `.env.local`, set the public client ID and the Worker URL (no trailing slash):

   ```bash
   VITE_GITHUB_CLIENT_ID=Iv23li8ifMn4qjC55Iop
   VITE_GITHUB_TOKEN_ENDPOINT=https://room-auth-worker.room-ai-login.workers.dev
   VITE_AUTH_ENDPOINT=https://room-auth-worker.room-ai-login.workers.dev
   ```

4. Rebuild and redeploy the site. The button redirects to GitHub, verifies `state` from `sessionStorage`, exchanges the code through the Worker, and stores the profile locally; when the Worker returns a session token it is kept separately in `localStorage["room:auth-session"]` for account sync. Rotating the client secret later only requires `wrangler secret put GITHUB_CLIENT_SECRET`; no site rebuild is needed. If the Worker URL isn't set, the GitHub button shows its notice and Google/email continue to work.

## Repo, hosting, and releases

- `REPO_URL` in `src/config.ts` points at the project's GitHub repository (`github.com/fjiroeddine-a11y/room-landing`). Source links, release links, and download asset URLs are derived from it.
- The site is hosted on GitHub Pages from the `gh-pages` branch (`https://fjiroeddine-a11y.github.io/room-landing/`). `vite.config.ts` uses `base: "./"` so assets resolve under the project URL.
- To publish an update after changing the site:

```bash
npm run build
rm -rf /tmp/room-gh-pages && mkdir -p /tmp/room-gh-pages && cp -r dist/. /tmp/room-gh-pages/
touch /tmp/room-gh-pages/.nojekyll
cd /tmp/room-gh-pages && git init -q -b gh-pages && git add -A \
  && git -c user.name="fjiroeddine-a11y" -c user.email="fjiroeddine@gmail.com" commit -q -m "Deploy site" \
  && git push -q --force https://github.com/fjiroeddine-a11y/room-landing.git gh-pages
```

### Download links and `DOWNLOADS_AVAILABLE`

`LINKS` and `DOWNLOADS` in `src/config.ts` define one asset per platform family, all under the `v0.1.0` GitHub Release:

- Linux: `room_0.1.0_linux_amd64.AppImage` (one universal AppImage for all distros; there are no separate `.deb`/distro cards)
- Windows: `room_0.1.0_windows_x64.exe`
- macOS: `room_0.1.0_macos_universal.dmg`
- Android: `room_0.1.0_android_arm64.apk`

Until those exact files are attached to a GitHub Release with tag `v0.1.0`, clicking a download would show GitHub's **404 — Page not found**. To avoid that, `DOWNLOADS_AVAILABLE` in `src/config.ts` defaults to `false`: all four cards say **Coming soon**, the cards are non-clickable, the hero CTA scrolls to `#download` (it does not start a download), and a notice links to GitHub Releases. Set `DOWNLOADS_AVAILABLE = true` only after **all four** assets are uploaded, then rebuild and redeploy.

Upload the real builds to a Release (filenames must match; if your filenames differ, edit `LINKS` in `src/config.ts`):

```bash
gh release create v0.1.0 \
  --repo fjiroeddine-a11y/room-landing \
  --title "room v0.1.0" \
  --notes "First builds for Linux, Windows, macOS, and Android." \
  /path/to/room_0.1.0_linux_amd64.AppImage \
  /path/to/room_0.1.0_windows_x64.exe \
  /path/to/room_0.1.0_macos_universal.dmg \
  /path/to/room_0.1.0_android_arm64.apk
```

For a later version, bump `APP_VERSION` in `src/config.ts`, rebuild, redeploy, and create the matching tag/Release. If you need to replace an asset on the same tag, delete the old asset first (`gh release delete-asset v0.1.0 <name> -R fjiroeddine-a11y/room-landing`). This landing repo does **not** contain the desktop/mobile app source, so the binaries have to come from wherever the app is built. There is no hosted install script.

If you rename the app via `APP_NAME` and also rename the repository, update `REPO_URL` to match.

## Profiles, cloud models, backup, and backend scope

The product copy promises a free cloud model and chat backup **when signed in**, while local Ollama and users' own provider keys work **without a profile**:

- **Implemented here**: account records, email OTP delivery via Resend, Google/GitHub session verification, account profile/preferences sync (name, photos, theme, model default, backup toggle), and the profile settings UI. Email delivery requires `RESEND_API_KEY` and a verified `EMAIL_FROM`; accounts and sessions require the `AUTH_KV` binding.
- **Free cloud relay**: still belongs in a server you host (Cloudflare Worker, Fly.io, a small VPS, etc.). That server keeps provider API keys in environment variables and forwards chat requests, with rate limits per account/install so strangers can't drain your quota. It should check the session token and refuse free-cloud requests without a profile.
- **Chat backup**: still needs per-profile storage on your server, an explicit opt-in in the app, and an API for upload/sync/restore. The current backup toggle only saves the preference to the account; no chat data is uploaded yet. Leave backup off and chats stay local; don't promise encryption on the site until the backend actually encrypts data.
- **Multi-key failover**: the relay (or the app for BYO keys) keeps a list of keys per provider, e.g. `GEMINI_API_KEYS=key1,key2,key3`. On auth errors, 429s, 5xx, or quota exhaustion it marks that key unhealthy and retries with the next key; when none are healthy it falls back to another provider or tells the client.
- Provider keys users add themselves can stay on their machine (encrypted locally) and go straight to the provider; only the free cloud path and backup touch your server.

This repo ships the static frontend plus the Auth Worker; the free-cloud relay and chat-backup storage belong in a separate server/worker backend. Don't put real API keys, Resend keys, or the GitHub client secret in `.env.example`, `.env.local` client variables, or any committed file.

## Structure

```
src/
  config.ts               app name, version, download links, nav, public Google/GitHub IDs, token + auth endpoints
  account.ts              local profile/session helpers, avatar sanitizing, preferences, localStorage keys
  auth.ts                 Auth Worker client, session sync, error copy, server profile mapping
  theme.ts                theme presets, custom colors, contrast-safe tokens, CSS custom property application
  themeSync.ts            applies and watches the stored theme across tabs/visibility changes
  avatarUpload.ts         client crop/resize/validate of custom profile photos to 256px WebP data URLs
  vite-env.d.ts           Vite client types for import.meta.env
  App.tsx                 landing page composition + document title/description
  main.tsx                landing entry point, font + stylesheet imports
  login.tsx               login page entry point
  settings.tsx            settings page entry point
  components/
    SiteHeader.tsx        sticky header, scroll-spy nav, Log in + Sign up, mobile menu
    Hero.tsx              headline + CTA that scrolls to the download section
    AppPreview.tsx        interactive app mockup (browser, terminal, game, activity, live cursor)
    Features.tsx          5-card bento grid (incl. model picker with profile-gated free cloud + key fallback)
    HowItWorks.tsx        3-step setup
    Privacy.tsx           local-first privacy strip with opt-in backup wording
    Faq.tsx               expandable questions (cloud, free models, key failover, OS, accounts, platforms)
    Download.tsx          four platform cards (universal Linux, Windows, macOS, Android) + pending notice
    Login.tsx             log in / sign up, live/preview email OTP, Google + GitHub OAuth, signed-in card
    Settings.tsx          profile name, custom/provider photo, theme picker, chat defaults, sync, sign out
    ThemePicker.tsx       preset swatches + custom 5-color editor with live preview
    ProfileDock.tsx       floating bottom-right profile avatar on the landing page
    SiteFooter.tsx        footer
    Icons.tsx             inline SVG icons, platform icons, logo mark, ProfileAvatar photo/portrait
  styles/                 tokens/base, header, hero, preview, preview-tabs, features,
                          sections, profile, motion, responsive, login, settings
login.html                second HTML entry for the account page
settings.html             third HTML entry for profile settings
.env.example              template for public Vite env (Google/GitHub IDs, endpoints)
worker/
  index.js                Auth Worker: GitHub token exchange, Google session, Resend OTP, accounts, /status
  wrangler.toml           Worker config (public vars, allowed origins/callbacks, KV binding, deploy notes)
public/favicon.svg        favicon matching the logo mark
```

## Notes

- The default theme is the original warm palette (charcoal `#0d0d0f`, warm off-white text, apricot accent `#e6b58c`). Theme values are applied as CSS custom properties by `src/theme.ts`, with presets Warm, Cold, Moss, and Dusk plus a custom editor. Light custom themes automatically switch `color-scheme` and adjust derived text/border/danger/accent-text tokens for contrast. Provider and custom photos render only from sanitized `https:` URLs or validated image data URLs; missing or failed images fall back to the illustrated portrait.
- Fully responsive from 320px up, with stacked preview panes and a single-column download grid on small screens. The auth/settings pages, custom theme editor, and upload controls are checked at mobile widths.
- Respects `prefers-reduced-motion`.
- The hero preview is interactive: Browser, Terminal, Game, and Activity tabs work with mouse and arrow/Home/End keys, a live cursor roams its OS desktop, the composer accepts a message (it shows "Delivered" then "Seen just now"), and the Tiny garden game grows as you water it. All OS and sandbox visuals are illustrative mockups.
