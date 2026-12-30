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

The only optional extra touchpoint is the static `<title>` in `index.html` (a pre-hydration fallback that is replaced at runtime) and `public/favicon.svg` / the `LogoMark` component, which carry the logo mark rather than the name.

## Things to replace before shipping

`src/config.ts` derives placeholder URLs from the app slug and version:

- `LINKS.deb` and `LINKS.appImage` — GitHub release asset URLs
- `LINKS.source` and `LINKS.releases` — the GitHub repository
- `LINKS.install` — the one-line install command (`get.<slug>.app`)

Update those URLs, `APP_VERSION`, and the file sizes/architecture in `DOWNLOADS` to match your real release.

## Structure

```
src/
  config.ts               single source of truth (app name, version, links, nav)
  App.tsx                 page composition + document title/description
  main.tsx                entry point, font + stylesheet imports
  components/
    SiteHeader.tsx        sticky header, scroll-spy nav, mobile menu
    Hero.tsx              headline + primary download CTA
    AppPreview.tsx        interactive app mockup (chat, terminal, game, activity)
    Features.tsx          5-card bento grid
    HowItWorks.tsx        3-step setup
    Privacy.tsx           local-first privacy strip
    Download.tsx          .deb / .AppImage cards + copyable install command
    SiteFooter.tsx        footer
    Icons.tsx             inline SVG icons and logo mark
  styles/                 tokens/base, header, hero, preview, features, sections,
                          motion, responsive
public/favicon.svg        favicon matching the logo mark
```

## Notes

- Palette lives in CSS custom properties at the top of `src/styles/base.css`.
- Fully responsive from 320px up, with stacked preview panes on small screens.
- Respects `prefers-reduced-motion`.
- The hero preview is interactive: tabs work with mouse and arrow/Home/End keys, the composer accepts a message (it shows "Delivered" then "Seen just now"), and the Tiny garden game grows as you water it.
