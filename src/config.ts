// ─────────────────────────────────────────────────────────────
//  Rename the product here. Everything else follows.
// ─────────────────────────────────────────────────────────────
export const APP_NAME = "room";

// Derived values — you shouldn't need to touch anything below to rename.
export const APP_SLUG = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "") || "app";
export const APP_VERSION = "0.1.0";
export const APP_YEAR = new Date().getFullYear();

export const PAGE_TITLE = `${APP_NAME} — An AI that has its own ${APP_NAME}`;
export const PAGE_DESCRIPTION = `${APP_NAME} is a local-first AI companion with a whole sandboxed OS of its own. Add a profile for the free cloud models and chat backup.`;

export const LOGIN_TITLE = `Log in — ${APP_NAME}`;
export const LOGIN_DESCRIPTION = `Log in or sign up for ${APP_NAME} to use the free cloud models and chat backup. ${APP_NAME} runs locally, and Ollama or your own keys never need a profile.`;

// Optional — enables the real "Continue with Google" button on login.html.
// Create an OAuth 2.0 Client ID (Web application) in Google Cloud Console, add
// your site origins to "Authorized JavaScript origins", then set
// VITE_GOOGLE_CLIENT_ID in .env.local (see README). Client IDs are public;
// never put a client secret or API key in this repo.
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "").trim();

// Optional — enables real "Continue with GitHub" once both are set:
// an OAuth/GitHub App client ID (public) and a token-exchange server (worker/
// in this repo). GitHub's token endpoint requires the client secret and has no
// browser CORS, so the server must do the code exchange. The client secret
// never belongs in VITE_* variables or this repo.
export const GITHUB_CLIENT_ID = (import.meta.env.VITE_GITHUB_CLIENT_ID ?? "").trim();
export const GITHUB_TOKEN_ENDPOINT = (import.meta.env.VITE_GITHUB_TOKEN_ENDPOINT ?? "").trim();

// Optional — base URL of the auth Worker (same worker/ in this repo) for real
// email codes + account/settings sync. Public URL only; the Resend API key
// lives in Cloudflare secrets, never here.
export const AUTH_ENDPOINT = (import.meta.env.VITE_AUTH_ENDPOINT ?? "").trim().replace(/\/+$/, "");

// Relative paths so both work on GitHub Pages project URLs and in local dev.
export const LOGIN_HREF = "login.html";
export const SIGNUP_HREF = `${LOGIN_HREF}#signup`;
export const SETTINGS_HREF = "settings.html";
export const HOME_HREF = "./";

// Your GitHub repository — used for release downloads and source links.
const REPO_URL = "https://github.com/fjiroeddine-a11y/room-landing";
const RELEASE_URL = `${REPO_URL}/releases/download/v${APP_VERSION}`;

// One download per platform family. Linux ships as a single universal AppImage
// instead of separate distro packages. Windows and Android packages are built
// and uploaded by GitHub Actions; macOS is not supported in this repo.
export const LINKS = {
  linux: `${RELEASE_URL}/${APP_SLUG}_${APP_VERSION}_linux_amd64.AppImage`,
  windows: `${RELEASE_URL}/${APP_SLUG}_${APP_VERSION}_windows_x64.exe`,
  android: `${RELEASE_URL}/${APP_SLUG}_${APP_VERSION}_android_arm64.apk`,
  source: REPO_URL,
  releases: `${REPO_URL}/releases`,
} as const;

export const DOWNLOADS = {
  linux: {
    format: ".AppImage",
    size: "121 MB",
    arch: "x86_64",
  },
  windows: {
    format: ".exe",
    size: "99 MB",
    arch: "x64",
  },
  android: {
    format: ".apk",
    size: "4.6 MB",
    arch: "arm64",
  },
} as const;

// The site currently only builds Linux, Windows, and Android. macOS is not
// supported. Flip DOWNLOADS_AVAILABLE to true only after all three platform
// files are uploaded to the v<APP_VERSION> GitHub Release. While false, cards
// show "Coming soon" and the site never links to a file that would 404.
export const DOWNLOADS_AVAILABLE = true;

export const NAV_ITEMS = [
  { label: "Overview", href: "#overview", id: "overview" },
  { label: "How it works", href: "#how-it-works", id: "how-it-works" },
  { label: "Privacy", href: "#privacy", id: "privacy" },
  { label: "Download", href: "#download", id: "download" },
] as const;
