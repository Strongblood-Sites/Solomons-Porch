"use client";

import { Check, LoaderCircle, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Sermon = {
  id?: string;
  title: string;
  speaker: string;
  date: string;
  url: string;
};

// YouTube URLs can be plain IDs or full watch links. The ID is the stable key
// used to merge the saved sermon list with live results.
function getVideoId(url: string) {
  return url.match(/[?&]v=([^&]+)/)?.[1] ?? url;
}

function parsedDate(date: string) {
  const mdy = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  // Build dates in local time so a date like 9/27 does not shift to the day before.
  if (mdy) return new Date(Number(mdy[3]), Number(mdy[1]) - 1, Number(mdy[2]));
  const iso = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  return new Date(date);
}

function timestamp(date: string) {
  const value = parsedDate(date).getTime();
  return Number.isNaN(value) ? 0 : value;
}

function displayDate(date: string) {
  const value = parsedDate(date);
  if (Number.isNaN(value.getTime())) return date;
  return value.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export default function SermonArchive({ initialSermons }: { initialSermons: Sermon[] }) {
  // initialSermons is the saved fallback. youtubeSermons is the latest feed;
  // if that request fails, the saved list still appears.
  const [youtubeSermons, setYoutubeSermons] = useState<Sermon[]>([]);
  const [status, setStatus] = useState<"loading" | "synced" | "fallback">("loading");

  useEffect(() => {
    // Load the current archive once after the page appears in the browser.
    let active = true;
    // Do not use a browser-cached response; the archive can change after a video is made public.
    fetch("/api/youtube-feed?without-shorts=1", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { videos?: Sermon[] }) => {
        if (!active) return;
        const videos = Array.isArray(data.videos) ? data.videos : [];
        setYoutubeSermons(videos);
        setStatus(videos.length ? "synced" : "fallback");
      })
      .catch(() => active && setStatus("fallback"));
    return () => {
      active = false;
    };
  }, []);

  const sermons = useMemo(() => {
    // Map keys keep one entry per video. Add curated entries second so their
    // saved title/date wins if the same video is present in both sources.
    const unique = new Map<string, Sermon>();
    // Use the YouTube video ID as identity. A hand-entered date is the curated
    // service date and must replace the date inferred from YouTube metadata.
    youtubeSermons.forEach((sermon) => {
      unique.set(getVideoId(sermon.url), sermon);
    });
    initialSermons.forEach((sermon) => {
      unique.set(getVideoId(sermon.url), sermon);
    });
    // Convert the map into an array and sort newest first for the page.
    return [...unique.values()].sort((a, b) => timestamp(b.date) - timestamp(a.date));
  }, [initialSermons, youtubeSermons]);

  return (
    <>
      <div className={`archive-sync archive-sync--${status}`} aria-live="polite">
        {status === "loading" ? <LoaderCircle /> : <Check />}
        <span>
          {status === "loading"
            ? "Checking YouTube for the latest sermons…"
            : status === "synced"
              ? "Automatically updated from YouTube"
              : "Saved archive shown · YouTube will be checked again automatically"}
        </span>
      </div>
      <section className="sermon-list">
        {sermons.map((sermon, index) => (
          <a
            href={sermon.url}
            target="_blank"
            rel="noreferrer"
            key={`${getVideoId(sermon.url)}-${sermon.title}`}
          >
            <span className="sermon-number">{String(index + 1).padStart(2, "0")}</span>
            <div>
              <p className="sermon-meta">
                {sermon.speaker} · {displayDate(sermon.date)}
              </p>
              <h2>{sermon.title}</h2>
            </div>
            <Play className="sermon-play" />
          </a>
        ))}
      </section>
    </>
  );
}
