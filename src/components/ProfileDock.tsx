import { useEffect, useState } from "react";
import { accountPhotoUrl, readSession, SESSION_KEY, type Account } from "../account";
import { LOGIN_HREF, SETTINGS_HREF } from "../config";
import { applyTheme } from "../theme";
import { ProfileAvatar } from "./Icons";

export default function ProfileDock() {
  const [account, setAccount] = useState<Account | null>(() => readSession());

  useEffect(() => {
    const sync = () => {
      const next = readSession();
      setAccount(next);
      applyTheme(next?.preferences?.theme);
    };
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === SESSION_KEY) sync();
    };
    const onAccount = () => sync();
    window.addEventListener("storage", onStorage);
    window.addEventListener("room:account", onAccount);
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("room:account", onAccount);
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const first = account?.name?.trim().split(/\s+/)[0] || "Profile";
  const signedInLabel = `Profile — signed in as ${account?.email ?? ""}`;

  return (
    <aside className={`profile-dock${account ? " is-signed-in" : ""}`} aria-label="Profile">
      <a
        className="profile-dock-link"
        href={account ? SETTINGS_HREF : LOGIN_HREF}
        aria-label={account ? signedInLabel : "Profile — log in or sign up"}
      >
        <span className="profile-dock-tip" aria-hidden="true">
          {first}
        </span>
        <span className="profile-dock-face">
          <ProfileAvatar size={40} src={account ? accountPhotoUrl(account) : null} />
          <span className="profile-dock-dot" aria-hidden="true" />
        </span>
      </a>
    </aside>
  );
}
