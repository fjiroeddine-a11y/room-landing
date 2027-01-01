import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  clearSession,
  persistAccount,
  providerName,
  readSession,
  removeAccount,
  sanitizeAvatarUrl,
  type Account,
  type ModelSource,
} from "../account";
import { APP_NAME, HOME_HREF, LOGIN_HREF } from "../config";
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

function providerLabel(account: Account) {
  if (account.provider === "google") return "Google";
  if (account.provider === "github") return "GitHub";
  return "Email";
}

export default function Settings() {
  const initial = readSession();
  const [account, setAccount] = useState<Account | null>(initial);
  const [name, setName] = useState(initial?.name ?? "");
  const [showPhoto, setShowPhoto] = useState(initial?.showPhoto !== false);
  const [modelSource, setModelSource] = useState<ModelSource>(() => initialModel(initial));
  const [backupChats, setBackupChats] = useState(
    initial?.preferences?.backupChats === true,
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = `${account ? "Settings" : "Log in"} — ${APP_NAME}`;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        `Manage your ${APP_NAME} profile name, photo, and chat defaults.`,
      );
  }, [account]);

  useEffect(() => {
    const sync = () => {
      const session = readSession();
      if (!session) {
        setAccount(null);
        return;
      }
      setAccount(session);
    };
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);

  const markChanged = () => {
    setSaved(false);
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!account) return;

    const cleanName = name.trim().replace(/\s+/g, " ");
    if (!cleanName) {
      setNameError("Add a name so it knows what to call you.");
      setSaved(false);
      nameRef.current?.focus();
      return;
    }
    if (cleanName.length > 60) {
      setNameError("Keep your name under 60 characters.");
      setSaved(false);
      nameRef.current?.focus();
      return;
    }

    const next = persistAccount({
      ...account,
      name: cleanName,
      showPhoto,
      preferences: {
        ...account.preferences,
        modelSource,
        backupChats,
      },
    });

    setAccount(next);
    setName(cleanName);
    setNameError(null);
    setSaved(true);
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
  const photoPreview = showPhoto && providerPhoto ? providerPhoto : null;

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
            Pick your name, photo, and what new chats start with. Everything is saved to this
            profile in this browser.
          </p>
        </div>

        <ul className="auth-points">
          <li>
            <IconHardDrive width={15} height={15} />
            Settings stay on this device for now
          </li>
          <li>
            <IconShield width={15} height={15} />
            Your Google or GitHub photo follows your profile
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
                local preview
              </span>
              <h1>Settings</h1>
              <p>Your profile and chat defaults for {APP_NAME}.</p>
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
                    <p className="settings-photo-title">{providerLabel(account)} profile</p>
                    {providerPhoto ? (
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
                          Use my {providerLabel(account)} photo
                        </span>
                      </label>
                    ) : account.provider === "google" || account.provider === "github" ? (
                      <p className="settings-hint">
                        No photo saved yet. Sign out and sign back in to pull your{" "}
                        {providerLabel(account)} profile photo.
                      </p>
                    ) : (
                      <p className="settings-hint">
                        Sign in with Google or GitHub to use your account photo. Email profiles
                        use the default portrait.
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
                    Signed in with {providerName(account.provider)}. Changing your email needs
                    the real account backend.
                  </p>
                </div>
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
                <button type="submit" className="button button-primary settings-save">
                  Save changes
                </button>
                <span className="settings-saved" role="status" aria-live="polite">
                  {saved ? "Saved" : ""}
                </span>
              </div>
            </form>

            <section className="settings-section settings-session" aria-labelledby="settings-session-title">
              <div className="settings-section-head">
                <h2 id="settings-session-title">Session</h2>
                <p>This preview keeps the session in your browser only.</p>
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
                  <p>Remove this profile and its preferences from this browser?</p>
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
              Log in or create one to change your name, profile photo, and chat defaults.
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
            Settings live in this browser until the account backend exists.
          </span>
        </p>
      </main>
    </div>
  );
}
