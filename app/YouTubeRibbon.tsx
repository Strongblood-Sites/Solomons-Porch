"use client";

import { Play, Radio } from "lucide-react";
import { useEffect, useState } from "react";

const channel = "https://www.youtube.com/channel/UCRv0cynzjFgP-VIpN0n4yPA";

// The API response is small and structured, like a Python dictionary with
// three known keys. TypeScript makes those keys visible to the editor.
type LiveStatus = {
  isLive: boolean;
  title: string | null;
  watchUrl: string | null;
};

export default function YouTubeRibbon() {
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
    // Poll once a minute, then clear the timer when the ribbon disappears.
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  if (live.isLive && live.watchUrl) {
    return (
      <a
        className="youtube-ribbon youtube-ribbon--live"
        href={live.watchUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${live.title ?? "Solomon’s Porch"} — watch live on YouTube`}
      >
        <span className="live-pulse" aria-hidden="true" />
        <strong>LIVE NOW</strong>
        <span className="live-title">{live.title ?? "Solomon’s Porch is live"}</span>
        <span className="ribbon-action">Watch the service →</span>
      </a>
    );
  }

  return (
    <a className="youtube-ribbon" href={channel} target="_blank" rel="noreferrer">
      <Play size={16} fill="currentColor" /> Watch Solomon’s Porch on YouTube
      <span>YouTube channel →</span>
    </a>
  );
}
