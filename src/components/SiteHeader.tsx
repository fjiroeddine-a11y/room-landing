import { useEffect, useState } from "react";
import { APP_NAME, LOGIN_HREF, NAV_ITEMS, SIGNUP_HREF } from "../config";
import { IconArrowDown, IconClose, IconMenu, LogoMark } from "./Icons";

export default function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 10);

      const marker = window.innerHeight * 0.34;
      let current = "";
      for (const item of NAV_ITEMS) {
        const element = document.getElementById(item.id);
        if (element && element.getBoundingClientRect().top <= marker) {
          current = item.id;
        }
      }

      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) current = "download";
      setActive(current);
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
      <div className="container nav-inner">
        <a className="brand" href="#top" onClick={closeMenu} aria-label={`${APP_NAME} — back to top`}>
          <LogoMark size={25} />
          <span className="brand-name">{APP_NAME}</span>
        </a>

        <nav className="nav-center" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={`nav-link${active === item.id ? " is-active" : ""}`}
              aria-current={active === item.id ? "location" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <a className="nav-login" href={LOGIN_HREF}>
            Log in
          </a>
          <a className="nav-signup" href={SIGNUP_HREF}>
            Sign up
          </a>
          <a className="nav-cta" href="#download">
            <IconArrowDown width={14} height={14} />
            <span>Download</span>
          </a>
          <button
            type="button"
            className="nav-menu-button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <IconClose width={18} height={18} /> : <IconMenu width={18} height={18} />}
          </button>
        </div>

        {menuOpen ? (
          <nav id="mobile-menu" className="mobile-menu" aria-label="Mobile">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                className={`mobile-link${active === item.id ? " is-active" : ""}`}
                onClick={closeMenu}
              >
                {item.label}
              </a>
            ))}
            <div className="mobile-auth">
              <a className="mobile-auth-button" href={LOGIN_HREF} onClick={closeMenu}>
                Log in
              </a>
              <a
                className="mobile-auth-button mobile-auth-button--primary"
                href={SIGNUP_HREF}
                onClick={closeMenu}
              >
                Sign up
              </a>
            </div>
          </nav>
        ) : null}
      </div>
    </header>
  );
}
