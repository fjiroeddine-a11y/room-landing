import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  clearAuthSession,
  clearSession,
  normalizeEmail,
  persistAccount,
  providerName,
  readAuthSession,
  readSession,
  removeAccount,
  sanitizeAvatarUrl,
  type Account,
  type ModelSource,
} from "../account";
import {
  AUTH_ENABLED,
  AuthError,
  serverProfileToAccount,
  syncAccountFromServer,
  updateAccount,
} from "../auth";
import { fileToAvatarDataUrl } from "../avatarUpload";
import { APP_NAME, HOME_HREF, LOGIN_HREF } from "../config";
import {
  DEFAULT_THEME,
  applyTheme,
  sanitizeThemePreference,
  type ThemePreference,
} from "../theme";
import ThemePicker from "./ThemePicker";
import {
  IconCheck,
  IconHardDrive,
  IconKey,
  IconLock,
  IconShield,
  LogoMark,
  ProfileAvatar,
} from "./Icons";

const MODEL_OPTIONS: {
  value: ModelSource;
  title: string;
  description: string;
}[] = [
  {
    value: "cloud",
    title: "Free cloud models",
    description: "Uses your profile. No API key needed.",
  },
  {
    value: "ollama",
    title: "Ollama on this device",
    description: "Runs locally and never needs a profile.",
  },
  {
    value: "own",
    title: "My own API key",
    description: "Goes straight to the provider from your machine.",
  },
];

function initialModel(account: Account | null): ModelSource {
  const value = account?.preferences?.modelSource;
  return value === "ollama" || value === "own" ? value : "cloud";
}

function initialTheme(account: Account | null): ThemePreference {
  return sanitizeThemePreference(account?.preferences?.theme) ?? DEFAULT_THEME;
}

function providerLabel(account: Account) {
  if (account.provider === "google") return "Google";
  if (account.provider === "github") return "GitHub";
  return "Account";
}

function providerPhotoLabel(account: Account) {
  if (account.provider === "google") return "Google";
  if (account.provider === "github") return "GitHub";
  return "account";
}

export default function Settings() {
  const initial = readSession();
  const [account, setAccount] = useState<Account | null>(initial);
  const [name, setName] = useState(initial?.name ?? "");
  const [showPhoto, setShowPhoto] = useState(initial?.showPhoto !== false);
  const [customAvatar, setCustomAvatar] = useState<string | undefined>(() =>
    sanitizeAvatarUrl(initial?.customAvatar),
  );
  const [modelSource, setModelSource] = useState<ModelSource>(() => initialModel(initial));
  const [backupChats, setBackupChats] = useState(
    initial?.preferences?.backupChats === true,
  );
  const [theme, setTheme] = useState<ThemePreference>(() => initialTheme(initial));
  const [nameError, setNameError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const editedRef = useRef(false);

  const syncFieldsFromAccount = (next: Account) => {
    setName(next.name ?? "");
    setShowPhoto(next.showPhoto !== false);
    setCustomAvatar(sanitizeAvatarUrl(next.customAvatar));
    setModelSource(initialModel(next));
    setBackupChats(next.preferences?.backupChats === true);
    const nextTheme = initialTheme(next);
    setTheme(nextTheme);
    applyTheme(nextTheme);
  };

  useEffect(() => {
    document.title = `${account ? "Settings" : "Log in"} — ${APP_NAME}`;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        `Manage your ${APP_NAME} profile name, photo, theme, and chat defaults.`,
      );
  }, [account]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(
    () => () => {
      applyTheme(readSession()?.preferences?.theme);
    },
    [],
  );

  useEffect(() => {
    if (!AUTH_ENABLED) return;
    let cancelled = false;
    void syncAccountFromServer().then((synced) => {
      if (cancelled || !synced || editedRef.current) return;
      setAccount(synced);
      syncFieldsFromAccount(synced);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const sync = () => {
      const session = readSession();
      setAccount(session);
    };
    const onAccount = () => sync();
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("room:account", onAccount);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("room:account", onAccount);
    };
  }, []);

  const markChanged = () => {
    editedRef.current = true;
    setSavedMessage("");
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!account || saving) return;

    const cleanName = name.trim().replace(/\s+/g, " ");
    if (!cleanName) {
      setNameError("Add a name so it knows what to call you.");
      setSavedMessage("");
      nameRef.current?.focus();
      return;
    }
    if (cleanName.length > 60) {
      setNameError("Keep your name under 60 characters.");
      setSavedMessage("");
      nameRef.current?.focus();
      return;
    }

    const preferences = {
      ...account.preferences,
      modelSource,
      backupChats,
      theme,
    };
    const next = persistAccount({
      ...account,
      name: cleanName,
      showPhoto,
      customAvatar,
      preferences,
    });

    setAccount(next);
    setName(cleanName);
    setNameError(null);
    setPhotoError(null);
    editedRef.current = false;
    setSavedMessage("Saved");

    const auth = readAuthSession();
    if (!AUTH_ENABLED || !auth || auth.email !== normalizeEmail(account.email)) {
      setSaving(false);
      return;
    }

    setSaving(true);
    setSavedMessage("Saving…");
    try {
      const response = await updateAccount(auth.token, {
        name: cleanName,
        showPhoto,
        customAvatar: customAvatar ?? null,
        preferences,
      });
      const serverAccount = serverProfileToAccount({
        ...response.profile,
        email: normalizeEmail(response.profile.email || account.email),
      });
      const merged = persistAccount({
        ...next,
        ...serverAccount,
        customAvatar: serverAccount.customAvatar,
        preferences: serverAccount.preferences ?? preferences,
      });
      setAccount(merged);
      const mergedTheme = initialTheme(merged);
      if (mergedTheme.preset !== theme.preset || mergedTheme.custom !== theme.custom) {
        setTheme(mergedTheme);
        applyTheme(mergedTheme);
      }
      setSavedMessage("Saved");
    } catch (saveError) {
      if (saveError instanceof AuthError && saveError.code === "unauthorized") {
        clearAuthSession();
        setSavedMessage("Saved on this device — log in again to sync.");
      } else {
        setSavedMessage("Saved on this device — couldn't sync right now.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const dataUrl = await fileToAvatarDataUrl(file);
      setCustomAvatar(dataUrl);
      setShowPhoto(true);
      markChanged();
    } catch (uploadError) {
      setPhotoError(
        uploadError instanceof Error && uploadError.message
          ? uploadError.message
          : "Couldn't use that photo. Try another one.",
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveCustomPhoto = () => {
    setCustomAvatar(undefined);
    setPhotoError(null);
    markChanged();
  };

  const handleSignOut = () => {
    clearSession();
    window.location.assign(LOGIN_HREF);
  };

  const handleDelete = () => {
    if (!account) return;
    removeAccount(account.email);
    window.location.assign(LOGIN_HREF);
  };

  const providerPhoto = account ? sanitizeAvatarUrl(account.avatar) : undefined;
  const importedPhoto = sanitizeAvatarUrl(customAvatar);
  const activePhoto = importedPhoto ?? providerPhoto;
  const photoPreview = showPhoto && activePhoto ? activePhoto : null;
  const photoTitle = importedPhoto
    ? "Custom photo"
    : providerPhoto && account
      ? account.provider === "email"
        ? "Account photo"
        : `${providerLabel(account)} profile`
      : "Profile photo";

  return (
    <div className="login-page settings-page">
      <div className="login-backdrop" aria-hidden="true">
        <div className="login-grid" />
        <div className="login-glow" />
      </div>

      <aside className="auth-aside">
        <a
          className="brand auth-brand"
          href={HOME_HREF}
          aria-label={`${APP_NAME} — back to home`}
        >
          <LogoMark size={25} />
          <span className="brand-name">{APP_NAME}</span>
        </a>

        <div className="auth-pitch">
          <span className="auth-kicker">
            <span className="eyebrow-dot" aria-hidden="true" />
            Profile settings
          </span>
          <h2>Make it yours.</h2>
          <p>
            {AUTH_ENABLED
              ? "Pick your name, photo, theme, and what new chats start with. Saved to your profile and synced to your account."
              : "Pick your name, photo, theme, and what new chats start with. Everything is saved to this profile in this browser."}
          </p>
        </div>

        <ul className="auth-points">
          <li>
            <IconHardDrive width={15} height={15} />
            {AUTH_ENABLED ? "Settings sync with your profile" : "Settings stay on this device for now"}
          </li>
          <li>
            <IconShield width={15} height={15} />
            Upload a photo or use your Google or GitHub one
          </li>
          <li>
            <IconKey width={15} height={15} />
            Ollama and your own keys never need a profile
          </li>
        </ul>

        <a className="auth-home-link" href={HOME_HREF}>
          <span aria-hidden="true">←</span> Back to {APP_NAME}
        </a>
      </aside>

      <main className="auth-main settings-main" id="main">
        {account ? (
          <div className="auth-card settings-card">
            <header className="settings-head">
              <span className="auth-badge">
                <IconLock width={10} height={10} />
                {AUTH_ENABLED ? "account" : "local preview"}
              </span>
              <h1>Settings</h1>
              <p>Your profile, theme, and chat defaults for {APP_NAME}.</p>
            </header>

            <form className="settings-form" onSubmit={handleSave} noValidate>
              <section className="settings-section" aria-labelledby="settings-profile-title">
                <div className="settings-section-head">
                  <h2 id="settings-profile-title">Profile</h2>
                  <p>What it calls you and how you show up.</p>
                </div>

                <div className="settings-photo-row">
                  <div className="settings-photo">
                    <ProfileAvatar size={62} src={photoPreview} />
                  </div>
                  <div className="settings-photo-copy">
                    <p className="settings-photo-title">{photoTitle}</p>
                    <div className="settings-photo-actions">
                      <button
                        type="button"
                        className="settings-outline-button"
                        onClick={() => fileRef.current?.click()}
                        disabled={uploadingPhoto}
                      >
                        {uploadingPhoto
                          ? "Reading photo…"
                          : importedPhoto
                            ? "Change photo"
                            : "Upload photo"}
                      </button>
                      {importedPhoto ? (
                        <button
                          type="button"
                          className="settings-text-button"
                          onClick={handleRemoveCustomPhoto}
                        >
                          {providerPhoto ? "Use provider photo" : "Remove uploaded photo"}
                        </button>
                      ) : null}
                      <input
                        ref={fileRef}
                        className="settings-file-input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        aria-label="Upload profile photo"
                        onChange={handlePhotoFile}
                      />
                    </div>
                    {photoError ? (
                      <p className="auth-error settings-photo-error" role="alert">
                        {photoError}
                      </p>
                    ) : (
                      <p className="settings-hint settings-photo-hint">
                        PNG, JPEG, or WebP, up to 8 MB. Cropped to a circle.
                      </p>
                    )}

                    {activePhoto ? (
                      <label className="settings-switch">
                        <input
                          type="checkbox"
                          checked={showPhoto}
                          onChange={(event) => {
                            setShowPhoto(event.target.checked);
                            markChanged();
                          }}
                        />
                        <span className="settings-switch-track" aria-hidden="true">
                          <span />
                        </span>
                        <span className="settings-switch-label">
                          {importedPhoto
                            ? "Show my uploaded photo"
                            : account && account.provider === "email"
                              ? "Use my account photo"
                              : `Use my ${account ? providerLabel(account) : ""} photo`}
                        </span>
                      </label>
                    ) : account.provider === "google" || account.provider === "github" ? (
                      <p className="settings-hint">
                        No photo saved yet. Upload one, or sign out and sign back in to pull your{" "}
                        {providerLabel(account)} profile photo.
                      </p>
                    ) : (
                      <p className="settings-hint">
                        Upload a photo, or sign in with Google or GitHub to use your account photo.
                      </p>
                    )}
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="settings-name">Name</label>
                  <input
                    ref={nameRef}
                    id="settings-name"
                    name="name"
                    type="text"
                    value={name}
                    maxLength={60}
                    autoComplete="name"
                    placeholder="What should it call you?"
                    onChange={(event) => {
                      setName(event.target.value);
                      if (nameError) setNameError(null);
                      markChanged();
                    }}
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={nameError ? "settings-name-error" : "settings-name-hint"}
                  />
                  {nameError ? (
                    <p className="auth-error" id="settings-name-error" role="alert">
                      {nameError}
                    </p>
                  ) : (
                    <p className="settings-hint" id="settings-name-hint">
                      What it calls you. Also shown on your profile.
                    </p>
                  )}
                </div>

                <div className="auth-field">
                  <label htmlFor="settings-email">Email</label>
                  <input
                    id="settings-email"
                    name="email"
                    type="email"
                    value={account.email}
                    readOnly
                    className="settings-readonly"
                  />
                  <p className="settings-hint">
                    Signed in with {providerName(account.provider)}. Used for sign-in and free
                    cloud models.
                  </p>
                </div>
                {providerPhoto && importedPhoto ? (
                  <p className="settings-hint settings-provider-note">
                    Your {providerPhotoLabel(account)} photo stays saved and comes back if you
                    remove the imported one.
                  </p>
                ) : null}
              </section>

              <section className="settings-section" aria-labelledby="settings-theme-title">
                <div className="settings-section-head">
                  <h2 id="settings-theme-title">Theme</h2>
                  <p>Pick a preset or tune your own colors. The site previews it live.</p>
                </div>
                <ThemePicker
                  value={theme}
                  onChange={(nextTheme) => {
                    setTheme(nextTheme);
                    markChanged();
                  }}
                />
              </section>

              <section className="settings-section" aria-labelledby="settings-chat-title">
                <div className="settings-section-head">
                  <h2 id="settings-chat-title">Chat defaults</h2>
                  <p>Starting points for new chats on this profile.</p>
                </div>

                <fieldset className="settings-fieldset">
                  <legend>Default model</legend>
                  <div className="settings-choices">
                    {MODEL_OPTIONS.map((option) => {
                      const active = modelSource === option.value;
                      return (
                        <label
                          key={option.value}
                          className={`settings-choice${active ? " is-active" : ""}`}
                        >
                          <input
                            type="radio"
                            name="model-source"
                            value={option.value}
                            checked={active}
                            onChange={() => {
                              setModelSource(option.value);
                              markChanged();
                            }}
                          />
                          <span className="settings-choice-body">
                            <span className="settings-choice-dot" aria-hidden="true" />
                            <span className="settings-choice-copy">
                              <span className="settings-choice-title">
                                {option.title}
                                {option.value === "cloud" ? (
                                  <span className="settings-pill">profile</span>
                                ) : null}
                              </span>
                              <span className="settings-choice-desc">{option.description}</span>
                            </span>
                            {active ? (
                              <IconCheck
                                width={14}
                                height={14}
                                className="settings-choice-check"
                              />
                            ) : null}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="settings-toggle-row">
                  <div>
                    <p className="settings-toggle-title" id="settings-backup-label">
                      Back up chats
                    </p>
                    <p className="settings-hint">
                      Keeps a copy with your profile. Off by default — chats stay on this drive.
                    </p>
                  </div>
                  <label className="settings-switch settings-switch--solo">
                    <input
                      type="checkbox"
                      checked={backupChats}
                      aria-labelledby="settings-backup-label"
                      onChange={(event) => {
                        setBackupChats(event.target.checked);
                        markChanged();
                      }}
                    />
                    <span className="settings-switch-track" aria-hidden="true">
                      <span />
                    </span>
                  </label>
                </div>
              </section>

              <div className="settings-save-row">
                <button
                  type="submit"
                  className="button button-primary settings-save"
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
                <span className="settings-saved" role="status" aria-live="polite">
                  {savedMessage}
                </span>
              </div>
            </form>

            <section className="settings-section settings-session" aria-labelledby="settings-session-title">
              <div className="settings-section-head">
                <h2 id="settings-session-title">Session</h2>
                <p>
                  {AUTH_ENABLED
                    ? "Your profile and settings sync when you're signed in."
                    : "This preview keeps the session in your browser only."}
                </p>
              </div>
              <div className="settings-session-row">
                <div>
                  <p className="settings-toggle-title">
                    Signed in with {providerName(account.provider)}
                  </p>
                  <p className="settings-hint mono settings-session-email">{account.email}</p>
                </div>
                <button
                  type="button"
                  className="settings-outline-button"
                  onClick={handleSignOut}
                >
                  Sign out
                </button>
              </div>

              {confirmingDelete ? (
                <div className="settings-confirm" role="group" aria-label="Confirm delete profile">
                  <p>
                    {AUTH_ENABLED
                      ? "Remove this profile from this browser? Your cloud account stays on the server."
                      : "Remove this profile and its preferences from this browser?"}
                  </p>
                  <div className="settings-confirm-actions">
                    <button
                      type="button"
                      className="settings-danger-button"
                      onClick={handleDelete}
                    >
                      Delete profile
                    </button>
                    <button
                      type="button"
                      className="auth-text-button"
                      onClick={() => setConfirmingDelete(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="settings-danger-link"
                  onClick={() => setConfirmingDelete(true)}
                >
                  Delete profile from this browser
                </button>
              )}
            </section>
          </div>
        ) : (
          <div className="auth-card settings-card settings-card--empty">
            <span className="auth-badge">
              <IconLock width={10} height={10} />
              profile
            </span>
            <h1>Settings need a profile.</h1>
            <p className="auth-done-copy">
              Log in or create one to change your name, profile photo, theme, and chat defaults.
            </p>
            <div className="auth-done-actions">
              <a className="button button-primary auth-submit" href={LOGIN_HREF}>
                Log in or sign up
              </a>
              <a className="auth-secondary" href={HOME_HREF}>
                Back to the site
              </a>
            </div>
          </div>
        )}

        <p className="auth-footnote">
          <IconLock width={11} height={11} />
          <span>
            {AUTH_ENABLED
              ? "Profile, photo, theme, and defaults sync to your account."
              : "Settings stay in this browser on this preview build."}
          </span>
        </p>
      </main>
    </div>
  );
}
