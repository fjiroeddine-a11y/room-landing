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

The login page is a front-end preview: there is no auth server. It validates fields, stores the "signed-in" state in `localStorage` under `room:account`, and says so plainly in the UI. Wire `handleSubmit` in `Login.tsx` to a real endpoint when one exists. `LOGIN_HREF` and `HOME_HREF` in `src/config.ts` are relative so links work in dev and under the GitHub Pages project path.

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
- The download cards expect release assets named `room_<version>_amd64.deb` and `room_<version>_amd64.AppImage` under the tag `v<version>`. Upload them to a GitHub Release to make the buttons work, or edit `LINKS` to match your filenames.
- `LINKS.install` (`get.room.app/install.sh`) is still a placeholder domain for the one-line install script.
- If you rename the app via `APP_NAME` and also rename the repository, update `REPO_URL` to match.

## Structure

```
src/
  config.ts               single source of truth (app name, version, links, nav, page copy)
  App.tsx                 landing page composition + document title/description
  main.tsx                landing entry point, font + stylesheet imports
  login.tsx               login page entry point
  components/
    SiteHeader.tsx        sticky header, scroll-spy nav, "Log in", mobile menu
    Hero.tsx              headline + primary download CTA
    AppPreview.tsx        interactive app mockup (browser, terminal, game, activity, live cursor)
    Features.tsx          5-card bento grid
    HowItWorks.tsx        3-step setup
    Privacy.tsx           local-first privacy strip
    Faq.tsx               expandable questions (cloud, OS size, accounts, requirements)
    Download.tsx          .deb / .AppImage cards + copyable install command
    Login.tsx             login / create-account preview form, signed-in state
    SiteFooter.tsx        footer
    Icons.tsx             inline SVG icons and logo mark
  styles/                 tokens/base, header, hero, preview, preview-tabs, features,
                          sections, motion, responsive, login
login.html                second HTML entry for the login page
public/favicon.svg        favicon matching the logo mark
```

## Notes

- Palette lives in CSS custom properties at the top of `src/styles/base.css`.
- Fully responsive from 320px up, with stacked preview panes on small screens.
- Respects `prefers-reduced-motion`.
- The hero preview is interactive: Browser, Terminal, Game, and Activity tabs work with mouse and arrow/Home/End keys, a live cursor roams its OS desktop, the composer accepts a message (it shows "Delivered" then "Seen just now"), and the Tiny garden game grows as you water it. All OS and sandbox visuals are illustrative mockups.
