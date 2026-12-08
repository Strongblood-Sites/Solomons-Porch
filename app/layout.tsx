import type { Metadata } from "next";
import "./globals.css";
import "./additions.css";
import SiteHeader from "./SiteHeader";

// Metadata becomes the browser tab title, search description, and site icon.
export const metadata: Metadata = {
  title: "Solomon’s Porch | Inland Northwest, USA",
  description:
    "Service times, beliefs, leadership, and sermons for Solomon’s Porch, a non-denominational Christian church serving the Inland Northwest, USA. Call or text 208-920-0990 for location details.",
  icons: { icon: "/solomons-porch-logo.png", shortcut: "/solomons-porch-logo.png" },
};
// This tiny script runs before React draws the page, preventing a flash of the
// wrong theme. It safely uses localStorage only in the browser.
const themeScript = `(()=>{try{const saved=localStorage.getItem("solomons-porch-theme");const theme=saved==="light"||saved==="dark"?saved:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme}catch{}})()`;
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // This is the shared outer frame for every route. `children` is the current
  // page; think of it like passing a child object into a wrapper function.
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
