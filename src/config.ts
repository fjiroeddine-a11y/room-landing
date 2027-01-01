// ─────────────────────────────────────────────────────────────
//  Rename the product here. Everything else follows.
// ─────────────────────────────────────────────────────────────
export const APP_NAME = "room";

// Derived values — you shouldn't need to touch anything below to rename.
export const APP_SLUG = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "") || "app";
export const APP_VERSION = "0.1.0";
export const APP_YEAR = new Date().getFullYear();

export const PAGE_TITLE = `${APP_NAME} — An AI that has its own ${APP_NAME}`;
export const PAGE_DESCRIPTION = `${APP_NAME} is a local-first AI companion with a whole sandboxed OS of its own. It remembers, browses, plays, and decides for itself.`;

export const LOGIN_TITLE = `Log in — ${APP_NAME}`;
export const LOGIN_DESCRIPTION = `Log in to your ${APP_NAME} account to manage downloads and devices. ${APP_NAME} runs locally and never needs an account to use.`;

// Optional — enables the real "Continue with Google" button on login.html.
// Create an OAuth 2.0 Client ID (Web application) in Google Cloud Console, add
// your site origins to "Authorized JavaScript origins", then set
// VITE_GOOGLE_CLIENT_ID in .env.local (see README). Client IDs are public;
// never put a client secret or API key in this repo.
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "").trim();

// Relative paths so both work on GitHub Pages project URLs and in local dev.
export const LOGIN_HREF = "login.html";
export const HOME_HREF = "./";

// Your GitHub repository — used for release downloads and source links.
const REPO_URL = "https://github.com/fjiroeddine-a11y/room-landing";
const RELEASE_URL = `${REPO_URL}/releases/download/v${APP_VERSION}`;

export const LINKS = {
  deb: `${RELEASE_URL}/${APP_SLUG}_${APP_VERSION}_amd64.deb`,
  appImage: `${RELEASE_URL}/${APP_SLUG}_${APP_VERSION}_amd64.AppImage`,
  source: REPO_URL,
  releases: `${REPO_URL}/releases`,
  install: `curl -fsSL https://get.${APP_SLUG}.app/install.sh | sh`,
} as const;

export const DOWNLOADS = {
  deb: {
    format: ".deb",
    size: "84 MB",
    arch: "amd64",
  },
  appImage: {
    format: ".AppImage",
    size: "96 MB",
    arch: "amd64",
  },
} as const;

// Flip to true only after room_<APP_VERSION>_amd64.deb and .AppImage are uploaded
// to the v<APP_VERSION> GitHub Release. While false, the site shows "Coming soon"
// instead of download links that would 404.
export const DOWNLOADS_AVAILABLE = false;

export const NAV_ITEMS = [
  { label: "Overview", href: "#overview", id: "overview" },
  { label: "How it works", href: "#how-it-works", id: "how-it-works" },
  { label: "Privacy", href: "#privacy", id: "privacy" },
  { label: "Download", href: "#download", id: "download" },
] as const;
