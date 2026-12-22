"use client";

import { useEffect, useState } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { usePathname } from "next/navigation";
import HeaderYouTubeLink from "./HeaderYouTubeLink";

// Keeping the navigation links in an array makes it easy to edit the menu once
// instead of copying the same links into the desktop and mobile versions.
const pages = [
  { label: "Home", href: "/" },
  { label: "Our Team", href: "/team" },
  { label: "Sermons", href: "/sermons" },
  { label: "Bible Studies", href: "/bible-studies" },
  { label: "Resources", href: "/resources" },
  { label: "Church Directory", href: "/directory" },
];

export default function SiteHeader({ section = "Inland Northwest, USA" }: { section?: string }) {
  // These values control what is shown: whether the small-screen menu is open
  // and whether the saved page theme is light or dark.
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const isHome = usePathname() === "/";
  useEffect(() => {
    // Close the mobile menu with Escape and read the theme set by the early
    // script in layout.tsx. The returned function removes the listener later.
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);
  const toggleTheme = () => {
    // Save the visitor's choice so the same theme is restored on the next visit.
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    localStorage.setItem("solomons-porch-theme", next);
    setTheme(next);
  };
  const themeLabel = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  const wordmark = (
    <a className="wordmark" href="/" aria-label="Solomon’s Porch home">
      <img className="site-logo" src="/solomons-porch-logo.png" alt="Solomon’s Porch logo" />
      <span>
        Solomon’s Porch <small>{section}</small>
      </span>
    </a>
  );
  return (
    <>
      {isHome && (
        <aside className="announcement-banner" aria-label="Announcements">
          <div className="announcement-inner">
            <a
              href="https://whatsapp.com/channel/0029VbCxAWlIXnlx8P07j810"
              target="_blank"
              rel="noreferrer"
            >
              See All Announcements on Our WhatsApp Channel <span aria-hidden="true">→</span>
            </a>
          </div>
        </aside>
      )}
      <header className={`site-header shared-header${isHome ? " shared-header--home" : ""}`}>
        {isHome ? (
          <div className="header-brand">
            {wordmark}
            <HeaderYouTubeLink />
          </div>
        ) : (
          wordmark
        )}
        <nav className="desktop-nav" aria-label="Primary navigation">
          {pages.map((page) => (
            <a key={page.href} href={page.href}>
              {page.label}
            </a>
          ))}
        </nav>
        <button
          className="theme-toggle theme-toggle--desktop"
          type="button"
          aria-label={themeLabel}
          title={themeLabel}
          onClick={toggleTheme}
        >
          {theme === "dark" ? <Sun /> : <Moon />}
          <span>{theme === "dark" ? "Light" : "Dark"}</span>
        </button>
        <a className="nav-visit" href="/#visit">
          Plan a visit
        </a>
        <button
          className="menu-toggle"
          type="button"
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X /> : <Menu />}
          <span>Menu</span>
        </button>
        <nav
          id="mobile-navigation"
          className={`mobile-nav${open ? " is-open" : ""}`}
          aria-label="Mobile navigation"
        >
          {pages.map((page) => (
            <a key={page.href} href={page.href} onClick={() => setOpen(false)}>
              {page.label}
              <span aria-hidden="true">→</span>
            </a>
          ))}
          <button
            className="theme-toggle theme-toggle--mobile"
            type="button"
            aria-label={themeLabel}
            onClick={toggleTheme}
          >
            {theme === "dark" ? <Sun /> : <Moon />}
            <span>{theme === "dark" ? "Use light mode" : "Use dark mode"}</span>
          </button>
          <a className="mobile-visit" href="/#visit" onClick={() => setOpen(false)}>
            Plan a visit <span aria-hidden="true">→</span>
          </a>
        </nav>
      </header>
    </>
  );
}

