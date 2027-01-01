import { useEffect } from "react";
import { PAGE_DESCRIPTION, PAGE_TITLE } from "./config";
import Download from "./components/Download";
import Faq from "./components/Faq";
import Features from "./components/Features";
import Hero from "./components/Hero";
import HowItWorks from "./components/HowItWorks";
import Privacy from "./components/Privacy";
import ProfileDock from "./components/ProfileDock";
import SiteFooter from "./components/SiteFooter";
import SiteHeader from "./components/SiteHeader";
import { syncAccountFromServer } from "./auth";
import { watchStoredTheme } from "./themeSync";

export default function App() {
  useEffect(() => {
    document.title = PAGE_TITLE;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", PAGE_DESCRIPTION);
  }, []);

  useEffect(() => watchStoredTheme(), []);

  useEffect(() => {
    void syncAccountFromServer();
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <Features />
        <HowItWorks />
        <Privacy />
        <Faq />
        <Download />
      </main>
      <SiteFooter />
      <ProfileDock />
    </>
  );
}
