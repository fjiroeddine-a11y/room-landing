# room — landing page

The landing, download, and account preview site for **room**, a local-first desktop AI companion. Built with Vite, React, and TypeScript, with hand-written CSS and locally bundled fonts (Inter and JetBrains Mono).

The site covers the four download platforms (one universal Linux AppImage, Windows, macOS, Android), a profile-gated cloud experience (free cloud models and chat backup), a login/sign-up preview with email OTP, Google sign-in, and GitHub sign-in through an optional token-exchange Worker, plus a profile settings page for display name, provider photo, and chat defaults.

## Run it

Requires Node 20.19+ (or 22.12+).

```bash
npm install
npm run dev       # local dev server
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build
```

## Rename the app

Open `src/config.ts` and change the single line at the top:

```ts
export const APP_NAME = "room";
```

Everything else follows from it: the wordmark, headlines, page title and description, nav, preview window, terminal prompts (`guest@<slug>`), download filenames, account copy, and footer. `APP_SLUG` is derived by lowercasing and stripping non-alphanumeric characters.

The only optional extra touchpoints are the static `<title>` and description in `index.html`, `login.html`, and `settings.html` (pre-hydration fallbacks that are replaced at runtime), and `public/favicon.svg` / the `LogoMark` component, which carry the logo mark rather than the name. Local storage keys (`room:account`, `room:accounts`) are intentionally stable identifiers and do not need to change with the name.

## Pages

The Vite build has three HTML entries (see `rollupOptions.input` in `vite.config.ts`):

- `index.html` → the landing page (`src/main.tsx`, `src/App.tsx`)
- `login.html` → the account page (`src/login.tsx`, `src/components/Login.tsx`)
- `settings.html` → profile settings (`src/settings.tsx`, `src/components/Settings.tsx`)

`LOGIN_HREF`, `SIGNUP_HREF` (`login.html#signup`), `SETTINGS_HREF` (`settings.html`), and `HOME_HREF` in `src/config.ts` are relative so links work in dev and under the GitHub Pages project path. The header and footer both expose **Log in** and **Sign up**; on narrow screens they live in the mobile menu. A floating profile avatar (the portrait at the bottom-right) appears on the landing page: signed out it links to the account page; signed in it shows the profile photo (if available) and links to settings.

### What the login page is (and isn't)

This repo is static, so there is no auth server yet:

- **Email log in / sign up** is a front-end preview of a 6-digit OTP flow. Enter a name (sign up) and email → **Send code** → the verification step shows the preview code on screen (no real email is sent) with a **Use code** shortcut → verify. Accounts are recorded in `localStorage["room:accounts"]` and the current session in `localStorage["room:account"]`; the UI says this is a preview. Wire the two handlers in `Login.tsx` to real endpoints when you have a backend.
  - Logging in with an email that has no account shows **"No account for this email yet. Create an account first."** and offers a switch to sign up with the email prefilled.
  - Signing up with an email that already has an account offers the reverse switch to log in.
  - `login.html#signup` opens the sign-up tab directly.
- **Continue with Google** is real once you add a Google OAuth Client ID (below). It opens Google's popup, gets an access token, reads your name, email, and profile photo (`picture`) from Google's userinfo endpoint, and stores them locally. No password or token is saved.
- **Continue with GitHub** uses GitHub's OAuth redirect flow once a token-exchange Worker is deployed (see below). The browser redirects to GitHub with a random `state`, and the callback sends the one-time code to the Worker, which exchanges it using the client secret and returns the public profile. The access token is never returned to or stored in the browser. The profile photo is taken from the Worker's `avatar_url` when present, otherwise derived in the browser from the GitHub numeric `id` (or `login`), so the existing deployed Worker keeps working without a redeploy. Until both `VITE_GITHUB_CLIENT_ID` and `VITE_GITHUB_TOKEN_ENDPOINT` are set, the button shows a friendly "needs a small server" notice.
- **Profile settings** (`settings.html`) let a signed-in person change their display name, toggle the provider photo on or off (falling back to the illustrated portrait), choose a default model source (free cloud, Ollama, or own API key), and toggle chat backup. Signing in again keeps a saved custom name and preferences; signing out clears the session; deleting a profile removes it and its preferences from this browser. All of it is a local preview — there is no account backend yet.
- **Profile requirement**: the product copy reflects that a profile is required for the free cloud models and chat backup, while running with Ollama or your own provider keys needs no account. The landing page avatar reads the same `room:account` session, shows the provider photo when available, and shows a small accent dot when signed in.

### Turn on Google sign-in

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) → **Google Auth Platform** (or **APIs & Services → Credentials**) and create a project if you don't have one.
2. Open **Clients → Create client** (or "Create credentials → OAuth client ID") and pick **Web application**. If Google asks, configure the consent screen first (External is fine; add yourself as a test user while the app is in testing).
3. Under **Authorized JavaScript origins** add every origin you'll load the site from — scheme + host, **no trailing slash and no path** (so for the Pages project site use `https://fjiroeddine-a11y.github.io`, *not* `.../room-landing/`):
   - `http://localhost:5173` (local `npm run dev`)
   - `http://localhost:4173` (optional: local `npm run preview`)
   - `https://fjiroeddine-a11y.github.io` (GitHub Pages)
   - your custom domain too, if you add one later
   - **Leave "Authorized redirect URIs" empty.** The Google button uses a JavaScript popup (token flow), not a redirect, so it only needs JavaScript origins. There is no redirect URL to find or invent. Origin matching is exact: `http://localhost:5173` and `http://127.0.0.1:5173` are different origins, and `file://` won't work at all — serve the site over http(s).
4. On the **OAuth consent screen / Audience** page, choose **External**; while the app's publishing status is **Testing**, add your own Google account under **Test users** (or publish the app; basic `openid email profile` scopes don't need verification). If you see `origin_mismatch` / "Access blocked" in the popup, the browser origin isn't listed in step 3 yet — save the change and wait a minute before retrying.
5. Create the client and copy the **Client ID** (ends in `.apps.googleusercontent.com`). Ignore the client secret — never put it in this repo.
6. Copy `.env.example` to `.env.local` and paste the ID:

   ```bash
   cp .env.example .env.local
   # then edit .env.local:
   # VITE_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   ```

7. Rebuild and redeploy. `.env.local` is git-ignored but Vite reads it during `npm run build`, so the client ID is baked into the build. Without it, the Google button shows a friendly "not connected yet" notice instead.

Common Google errors: `origin_mismatch` / "Access blocked" means the origin in step 3 doesn't match the browser address (check `http://` vs `https://`, port, no trailing slash, and whether you used `localhost` or `127.0.0.1`); a blocked popup is a browser setting. Because the token is only used in the browser, a production app should verify Google ID tokens on a server — do that when you add one.

### Turn on GitHub sign-in

Security first: never put a GitHub client secret, personal access token (`github_pat_…`), or Google client secret in `VITE_*` variables, this repo, or a chat message. If one leaks, revoke/rotate it right away. Only the **Client ID** (and the numeric App ID) are public and safe to embed in the site.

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

2. Deploy the token-exchange Worker in [`worker/`](worker/). GitHub's token endpoint (`POST https://github.com/login/oauth/access_token`) requires `client_secret` and has no browser CORS, so this small server is what makes static-page GitHub login possible:

   ```bash
   cd worker
   npx wrangler login
   npx wrangler deploy
   npx wrangler secret put GITHUB_CLIENT_SECRET   # paste the GitHub App client secret when prompted
   ```

   `worker/wrangler.toml` already sets the public `GITHUB_CLIENT_ID`, `ALLOWED_ORIGINS`, and `ALLOWED_REDIRECT_URIS` for the production site and `http://localhost:5173`. Update them if your site origin, Worker path, or callback URL changes. For local Worker testing, put the secret in `worker/.dev.vars` (git-ignored) and run `npx wrangler dev`.

   The Worker only accepts `POST` from allowed origins with a redirect URI on its allowlist. It exchanges the one-time code, fetches `/user` (and `/user/emails` when needed), and returns `{ profile: { login, id, name, email, avatar_url } }`; the access token stays server-side. Never use a personal access token where an OAuth client secret belongs, and never commit the secret. The frontend falls back to `https://avatars.githubusercontent.com/u/<id>?v=4` (or `https://github.com/<login>.png?size=160`) when `avatar_url` is absent, so the site does not require a Worker redeploy for avatars.

3. In `.env.local`, set the public client ID and the deployed Worker URL (no trailing slash):

   ```bash
   VITE_GITHUB_CLIENT_ID=Iv23li8ifMn4qjC55Iop
   VITE_GITHUB_TOKEN_ENDPOINT=https://room-auth-worker.<your-subdomain>.workers.dev
   ```

4. Rebuild and redeploy the site. The button redirects to GitHub, verifies `state` from `sessionStorage`, exchanges the code through the Worker, and stores only the name, email, avatar URL, and `provider: "github"` locally (no token). Rotating the client secret later only requires `wrangler secret put GITHUB_CLIENT_SECRET`; no site rebuild is needed. If the Worker URL isn't set, the GitHub button keeps showing its notice and Google/email continue to work.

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

Until those exact files are attached to a GitHub Release with tag `v0.1.0`, clicking a download would show GitHub's **404 — Page not found**. To avoid that, `DOWNLOADS_AVAILABLE` in `src/config.ts` defaults to `false`: all four cards say **Coming soon**, the cards are non-clickable, the hero CTA scrolls to `#download` (it does not start a download), and a notice links to GitHub Releases. Set `DOWNLOADS_AVAILABLE = true` only after **all four** assets are uploaded, then rebuild and redeploy. (If you want to ship platforms one at a time later, switch the flag to per-platform booleans before flipping it.)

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

For a later version, bump `APP_VERSION` in `src/config.ts`, rebuild, redeploy, and create the matching tag/Release. If you need to replace an asset on the same tag, delete the old asset first (`gh release delete-asset v0.1.0 <name> -R fjiroeddine-a11y/room-landing`). This landing repo does **not** contain the desktop/mobile app source, so the binaries have to come from wherever the app is built. The old placeholder install command (`get.room.app/install.sh`) and its install bar have been removed; there is no hosted install script.

If you rename the app via `APP_NAME` and also rename the repository, update `REPO_URL` to match.

## Profiles, cloud models, backup, and backend scope

The product copy promises a free cloud model and chat backup **when signed in**, while local Ollama and users' own provider keys work **without a profile**:

- **Profile-gated features**: free cloud models (owner-hosted provider keys) and chat backup across devices require an account. The login/sign-up page and FAQ explain this, and the account UI states that email codes and profiles are preview-only in this static repo. The settings page's name, photo toggle, model source, and backup toggle are stored in `localStorage` until real account storage exists.
- **Free cloud relay**: the app calls a server endpoint you host (Cloudflare Worker, Fly.io, a small VPS, etc.). That server keeps your provider API keys in environment variables and forwards chat requests, with rate limits per account/install so strangers can't drain your quota. It should check the user's session and refuse free-cloud requests without a profile.
- **Email OTP and accounts**: real email login needs a backend with an email provider, a database of accounts (normalized email, optional name, provider, created date), hashed/expiring one-time codes, rate limiting, and a session cookie/token. The current `Login.tsx` flow generates the code in the browser and shows it on screen; replace `handleRequestCode` / `handleVerify` when the backend exists.
- **Chat backup**: needs per-profile storage on your server, an explicit opt-in in the app, and an API for upload/sync/restore. Leave backup off and chats stay local; don't promise encryption on the site until the backend actually encrypts data.
- **Multi-key failover**: the relay (or the app for BYO keys) keeps a list of keys per provider, e.g. `GEMINI_API_KEYS=key1,key2,key3`. On auth errors, 429s, 5xx, or quota exhaustion it marks that key unhealthy and retries with the next key; when none are healthy it falls back to another provider or tells the client.
- Provider keys users add themselves can stay on their machine (encrypted locally) and go straight to the provider; only the free cloud path and backup touch your server.

This repo intentionally ships only the static frontend plus the small GitHub token-exchange Worker; the free-cloud relay, real email auth, and backup API belong in a separate server/worker backend. Don't put real API keys or the GitHub client secret in `.env.example` or any committed file.

## Structure

```
src/
  config.ts               single source of truth (app name, version, download links, nav, Google/GitHub client IDs, token endpoint)
  account.ts              browser-preview account helpers, avatar sanitizing, preferences, localStorage keys
  vite-env.d.ts           Vite client types for import.meta.env
  App.tsx                 landing page composition + document title/description
  main.tsx                landing entry point, font + stylesheet imports
  login.tsx               login page entry point
  settings.tsx             settings page entry point
  components/
    SiteHeader.tsx        sticky header, scroll-spy nav, Log in + Sign up, mobile menu
    Hero.tsx              headline + CTA that scrolls to the download section
    AppPreview.tsx        interactive app mockup (browser, terminal, game, activity, live cursor)
    Features.tsx          5-card bento grid (incl. model picker with profile-gated free cloud + key fallback)
    HowItWorks.tsx        3-step setup
    Privacy.tsx           local-first privacy strip with opt-in backup wording
    Faq.tsx               expandable questions (cloud, free models, key failover, OS, accounts, platforms)
    Download.tsx          four platform cards (universal Linux, Windows, macOS, Android) + pending notice
    Login.tsx             log in / sign up, email OTP preview, Google + GitHub OAuth, signed-in profile card
    Settings.tsx          profile name, provider photo toggle, chat defaults, sign out / delete profile
    ProfileDock.tsx       floating bottom-right profile avatar on the landing page (links to settings when signed in)
    SiteFooter.tsx        footer
    Icons.tsx             inline SVG icons, platform icons, logo mark, ProfileAvatar photo/portrait
  styles/                 tokens/base, header, hero, preview, preview-tabs, features,
                          sections, profile, motion, responsive, login, settings
login.html                second HTML entry for the account page
settings.html             third HTML entry for profile settings
.env.example              template for VITE_GOOGLE_CLIENT_ID, VITE_GITHUB_CLIENT_ID, VITE_GITHUB_TOKEN_ENDPOINT
worker/
  index.js                GitHub OAuth token-exchange Worker (returns profile, keeps token server-side)
  wrangler.toml           Worker config (public client ID, allowed origins + callback URLs)
public/favicon.svg        favicon matching the logo mark
```

## Notes

- Palette lives in CSS custom properties at the top of `src/styles/base.css`; the single accent is `#e6b58c`. Provider photos render only from sanitized `https:` URLs; a missing or failed photo falls back to the illustrated portrait. The settings page uses the same warm palette and CSS variables.
- Fully responsive from 320px up, with stacked preview panes and a single-column download grid on small screens.
- Respects `prefers-reduced-motion`.
- The hero preview is interactive: Browser, Terminal, Game, and Activity tabs work with mouse and arrow/Home/End keys, a live cursor roams its OS desktop, the composer accepts a message (it shows "Delivered" then "Seen just now"), and the Tiny garden game grows as you water it. All OS and sandbox visuals are illustrative mockups.
