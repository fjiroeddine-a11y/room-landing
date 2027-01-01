# room — landing page

The landing and download site for **room**, a local-first desktop AI companion. Built with Vite, React, and TypeScript, with hand-written CSS and locally bundled fonts (Inter and JetBrains Mono).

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

Everything else follows from it: the wordmark, headlines, page title and description, nav, preview window, terminal prompts (`guest@<slug>`), download filenames, install command, and footer. `APP_SLUG` is derived by lowercasing and stripping non-alphanumeric characters.

The only optional extra touchpoints are the static `<title>` and description in `index.html` and `login.html` (pre-hydration fallbacks that are replaced at runtime), and `public/favicon.svg` / the `LogoMark` component, which carry the logo mark rather than the name.

## Pages

The Vite build has two HTML entries (see `rollupOptions.input` in `vite.config.ts`):

- `index.html` → the landing page (`src/main.tsx`, `src/App.tsx`)
- `login.html` → the optional account page (`src/login.tsx`, `src/components/Login.tsx`)

`LOGIN_HREF` and `HOME_HREF` in `src/config.ts` are relative so links work in dev and under the GitHub Pages project path.

### What the login page is (and isn't)

This repo is a static site, so there is no auth server:

- **Email log in / create account** is a front-end preview. It validates fields, stores the "signed-in" state in `localStorage` under `room:account`, and says so in the UI. Wire `handleSubmit` in `Login.tsx` to a real endpoint when you have one.
- **Continue with GitHub** is a placeholder notice.
- **Continue with Google** is real once you add a Google OAuth Client ID (below). It opens Google's popup, gets an access token, reads your name and email from Google's userinfo endpoint, and stores them locally. No password or token is saved.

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
- Download links are built as `https://github.com/fjiroeddine-a11y/room-landing/releases/download/v<version>/<slug>_<version>_amd64.deb` (and `.AppImage`). Until you attach those exact files to a GitHub Release with tag `v0.1.0`, clicking a download link would show GitHub's **404 — Page not found**. To avoid that, `DOWNLOADS_AVAILABLE` in `src/config.ts` defaults to `false`: the cards say **Coming soon**, the one-line install bar is hidden, and a notice links to GitHub Releases. Set `DOWNLOADS_AVAILABLE = true` only after the assets are uploaded, then rebuild and redeploy.
- To publish the real builds, upload them to a Release (filename must match; if your filenames differ, edit `LINKS` in `src/config.ts`), then flip `DOWNLOADS_AVAILABLE` to `true`:

  ```bash
  gh release create v0.1.0 \
    --repo fjiroeddine-a11y/room-landing \
    --title "room v0.1.0" \
    --notes "First Linux builds." \
    /path/to/room_0.1.0_amd64.deb /path/to/room_0.1.0_amd64.AppImage
  ```

  For a later version, bump `APP_VERSION` in `src/config.ts`, rebuild, redeploy, and create the matching tag/Release. If you need to replace an asset on the same tag, delete the old asset first (`gh release delete-asset v0.1.0 <name> -R fjiroeddine-a11y/room-landing`). This landing repo does **not** contain the desktop app source, so the binaries have to come from wherever the app is built.
- `LINKS.install` (`get.room.app/install.sh`) is still a placeholder domain for the one-line install script — there is no installer at that address yet. Point it at a real script (or remove the install bar) before promoting it.
- If you rename the app via `APP_NAME` and also rename the repository, update `REPO_URL` to match.

## Cloud models, key fallback, and backend scope

The site's copy now advertises three model options: **free cloud models** (for people without a key), **bring-your-own keys with automatic failover across multiple keys of the same provider**, and **local Ollama**. Those are product features of the desktop app / its backend — they are not implemented in this landing repo, and GitHub Pages can't host them (it only serves static files, and secrets must never go in the front-end build):

- **Free cloud relay**: the app calls a server endpoint you host (Cloudflare Worker, Fly.io, a small VPS, etc.). That server keeps your provider API keys in environment variables and forwards chat requests, with rate limits per install/account so strangers can't drain your quota.
- **Multi-key failover**: the relay (or the app) keeps a list of keys per provider, e.g. `GEMINI_API_KEYS=key1,key2,key3`. On auth errors, 429s, 5xx, or quota exhaustion it marks that key unhealthy and retries the request with the next key; when none are healthy it falls back to another provider or tells the client.
- Provider keys users add themselves can stay on their machine (encrypted locally) and go straight to the provider; only the free cloud path touches your server.

If you want, that relay can be added here as a separate `server/` or `worker/` project — just say which host you want and where the desktop app's provider code lives. Don't put real API keys in `.env.example` or any committed file.

## Structure

```
src/
  config.ts               single source of truth (app name, version, links, nav, Google client ID)
  vite-env.d.ts           Vite client types for import.meta.env
  App.tsx                 landing page composition + document title/description
  main.tsx                landing entry point, font + stylesheet imports
  login.tsx               login page entry point
  components/
    SiteHeader.tsx        sticky header, scroll-spy nav, "Log in", mobile menu
    Hero.tsx              headline + primary download CTA
    AppPreview.tsx        interactive app mockup (browser, terminal, game, activity, live cursor)
    Features.tsx          5-card bento grid (incl. model picker with free cloud + key fallback)
    HowItWorks.tsx        3-step setup
    Privacy.tsx           local-first privacy strip
    Faq.tsx               expandable questions (cloud, free models, key failover, OS, accounts)
    Download.tsx          .deb / .AppImage cards + copyable install command
    Login.tsx             login / create-account form, Google + GitHub buttons, signed-in state
    SiteFooter.tsx        footer
    Icons.tsx             inline SVG icons and logo mark
  styles/                 tokens/base, header, hero, preview, preview-tabs, features,
                          sections, motion, responsive, login
login.html                second HTML entry for the login page
.env.example              template for VITE_GOOGLE_CLIENT_ID (copy to .env.local)
public/favicon.svg        favicon matching the logo mark
```

## Notes

- Palette lives in CSS custom properties at the top of `src/styles/base.css`.
- Fully responsive from 320px up, with stacked preview panes on small screens.
- Respects `prefers-reduced-motion`.
- The hero preview is interactive: Browser, Terminal, Game, and Activity tabs work with mouse and arrow/Home/End keys, a live cursor roams its OS desktop, the composer accepts a message (it shows "Delivered" then "Seen just now"), and the Tiny garden game grows as you water it. All OS and sandbox visuals are illustrative mockups.
