"use client";

import { useEffect, useState } from "react";

const channel = "https://www.youtube.com/channel/UCRv0cynzjFgP-VIpN0n4yPA";

// The API response is small and structured, like a Python dictionary with
// three known keys. TypeScript makes those keys visible to the editor.
type LiveStatus = {
  isLive: boolean;
  title: string | null;
  watchUrl: string | null;
};

export default function HeaderYouTubeLink() {
  // Start with the safe fallback: show the channel link until the live check says otherwise.
  const [live, setLive] = useState<LiveStatus>({
    isLive: false,
    title: null,
    watchUrl: null,
  });

  useEffect(() => {
    // This component runs in the browser. Ask our own API route for the current
    // status rather than scraping YouTube from every visitor's browser.
    let active = true;

    const checkLiveStatus = () => {
      fetch("/api/youtube-live")
        .then((response) => response.json())
        // `active` prevents an old response from updating a component after it
        // has been removed from the page.
        .then((status: LiveStatus) => active && setLive(status))
        .catch(() => undefined);
    };

    checkLiveStatus();
    const timer = window.setInterval(checkLiveStatus, 60_000);
    // Poll once a minute, then clear the timer when leaving the home page.
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const liveUrl = live.isLive ? live.watchUrl : null;
  return (
    <a
      className="header-youtube-link"
      href={liveUrl ?? channel}
      target="_blank"
      rel="noreferrer"
      aria-label={liveUrl && live.title ? `Watch live on YouTube: ${live.title}` : undefined}
    >
      {liveUrl ? "Watch live on YouTube" : "Watch on YouTube"}
    </a>
  );
}
