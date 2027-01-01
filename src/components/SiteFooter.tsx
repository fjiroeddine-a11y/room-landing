import { APP_NAME, APP_YEAR, LINKS, LOGIN_HREF, NAV_ITEMS, SIGNUP_HREF } from "../config";
import { IconArrowUpRight, LogoMark } from "./Icons";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand">
            <a className="brand" href="#top" aria-label={`${APP_NAME} — back to top`}>
              <LogoMark size={23} />
              <span className="brand-name">{APP_NAME}</span>
            </a>
            <p>A small, local life for your desktop.</p>
          </div>

          <nav className="footer-links" aria-label="Footer">
            {NAV_ITEMS.map((item) => (
              <a key={item.id} href={item.href}>
                {item.label}
              </a>
            ))}
            <a href={LOGIN_HREF}>Log in</a>
            <a href={SIGNUP_HREF}>Sign up</a>
            <a href={LINKS.source} target="_blank" rel="noreferrer">
              Source
              <IconArrowUpRight width={12} height={12} />
            </a>
          </nav>
        </div>

        <div className="footer-bottom">
          <span>
            © {APP_YEAR} {APP_NAME}. Free and open source.
          </span>
          <span>Made for quiet machines.</span>
        </div>
      </div>
    </footer>
  );
}
