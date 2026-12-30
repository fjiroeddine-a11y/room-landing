// ─────────────────────────────────────────────────────────────
//  Rename the product here. Everything else follows.
// ─────────────────────────────────────────────────────────────
export const APP_NAME = "room";

// Derived values — you shouldn't need to touch anything below to rename.
export const APP_SLUG = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "") || "app";
export const APP_VERSION = "0.1.0";
export const APP_YEAR = new Date().getFullYear();

export const PAGE_TITLE = `${APP_NAME} — An AI that has its own ${APP_NAME}`;
export const PAGE_DESCRIPTION = `${APP_NAME} is a local-first AI companion with its own sandboxed computer. It lives on your machine, remembers what matters, and decides for itself.`;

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

export const NAV_ITEMS = [
  { label: "Overview", href: "#overview", id: "overview" },
  { label: "How it works", href: "#how-it-works", id: "how-it-works" },
  { label: "Privacy", href: "#privacy", id: "privacy" },
  { label: "Download", href: "#download", id: "download" },
] as const;
