import { useCallback, useEffect, useState } from "react";
import Header from "./layouts/Header";
import Footer from "./layouts/Footer";
import HeroSection from "./pages/HeroSection";
import ProjectsSection from "./pages/ProjectsSection";
import SkillsSection from "./pages/SkillsSection";
import ScheduleSection from "./pages/ScheduleSection";
import ContactSection from "./pages/ContactSection";
import CustomPcPage from "./pages/CustomPcPage";
import PlaygroundPage from "./pages/PlaygroundPage";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";

const normalizePath = (pathname) => {
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed || "/";
};

function App() {
  const [pathname, setPathname] = useState(() =>
    normalizePath(window.location.pathname)
  );

  const navigate = useCallback((to) => {
    const [rawPath, hashPart] = to.split("#");
    const nextPath = normalizePath(rawPath || "/");
    const fullUrl = hashPart ? `${nextPath}#${hashPart}` : nextPath;

    if (window.location.pathname + window.location.hash !== fullUrl) {
      window.history.pushState({}, "", fullUrl);
    }

    setPathname(nextPath);

    if (hashPart) {
      setTimeout(() => {
        const target = document.getElementById(hashPart);
        if (target) {
          target.scrollIntoView({ behavior: "smooth" });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };

    const scrollToHash = () => {
      const hash = window.location.hash;
      if (hash) {
        const target = document.querySelector(hash);
        if (target) {
          target.scrollIntoView({ behavior: "smooth" });
        }
      }
    };

    const timeoutId = setTimeout(scrollToHash, 50);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("hashchange", scrollToHash);

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, []);

  const isCustomPcPage = pathname === "/custom-pc";
  const isPlaygroundGuestbook = pathname === "/playground/guestbook";
  const isPlaygroundNow = pathname === "/playground/now";
  const isPlaygroundAi = pathname === "/playground/ai";
  const isPlaygroundPage =
    pathname === "/playground" ||
    isPlaygroundGuestbook ||
    isPlaygroundNow ||
    isPlaygroundAi;

  useEffect(() => {
    if (isCustomPcPage) {
      document.title = "Custom PC — mharisputras";
    } else if (isPlaygroundGuestbook) {
      document.title = "D1 Guestbook — mharisputras";
    } else if (isPlaygroundNow) {
      document.title = "Now Feed — mharisputras";
    } else if (isPlaygroundAi) {
      document.title = "Ask Haris AI — mharisputras";
    } else if (isPlaygroundPage) {
      document.title = "Playground — mharisputras";
    } else {
      document.title = "mharisputras";
    }
  }, [
    isCustomPcPage,
    isPlaygroundGuestbook,
    isPlaygroundNow,
    isPlaygroundAi,
    isPlaygroundPage,
  ]);

  return (
    <div className="min-h-screen bg-paper text-ink dark:bg-charcoal dark:text-chalk">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded focus:bg-ink focus:px-3 focus:py-1.5 focus:text-sm focus:text-paper dark:focus:bg-chalk dark:focus:text-charcoal"
      >
        Skip to content
      </a>

      <div className="mx-auto flex min-h-screen max-w-[960px] flex-col px-6 sm:px-8 lg:px-10">
        <Header onNavigate={navigate} currentPath={pathname} />

        <main
          id="main-content"
          className="grow space-y-20 pb-24 pt-12 sm:space-y-24 sm:pt-16"
        >
          {isCustomPcPage ? (
            <CustomPcPage onNavigate={navigate} />
          ) : isPlaygroundPage ? (
            <PlaygroundPage
              onNavigate={navigate}
              activeExperiment={
                isPlaygroundGuestbook
                  ? "guestbook"
                  : isPlaygroundNow
                    ? "now"
                    : isPlaygroundAi
                      ? "ai"
                      : "telemetry"
              }
            />
          ) : (
            <>
              <HeroSection onNavigate={navigate} />
              <ProjectsSection onNavigate={navigate} />
              <SkillsSection />
              <ScheduleSection />
              <ContactSection />
            </>
          )}
        </main>

        <Footer />
      </div>

      <SpeedInsights />
      <Analytics />
    </div>
  );
}

export default App;
