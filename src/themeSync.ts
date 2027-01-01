import { readSession, SESSION_KEY } from "./account";
import { applyTheme } from "./theme";

export function applyStoredTheme() {
  applyTheme(readSession()?.preferences?.theme);
}

/** Keep the page theme in sync when the account changes in this or another tab. */
export function watchStoredTheme() {
  const sync = () => applyStoredTheme();
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === SESSION_KEY) sync();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener("room:account", sync);
  window.addEventListener("focus", sync);
  window.addEventListener("pageshow", sync);
  document.addEventListener("visibilitychange", sync);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("room:account", sync);
    window.removeEventListener("focus", sync);
    window.removeEventListener("pageshow", sync);
    document.removeEventListener("visibilitychange", sync);
  };
}
