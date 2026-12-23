import { readYoutubeText, validVideoId, youtubeTimeout } from "../youtube-response";
// Server-side API route: the browser requests /api/youtube-feed, and this file
// returns a compact JSON list. Keeping YouTube parsing here means visitors do
// not each need to understand YouTube's changing HTML format.
const CHANNEL_ID = "UCRv0cynzjFgP-VIpN0n4yPA";

// Like a C++ struct, this type documents the fields every returned video needs.
type FeedVideo = {
  id: string;
  title: string;
  speaker: string;
  date: string;
  url: string;
};

const headers = {
  "User-Agent":
    "Mozilla/5.0 (compatible; SolomonsPorchSermonArchive/1.0; +https://solomonsporchchurch.com)",
};

function decodeXml(value: string) {
  // The Atom feed escapes characters such as & as &amp;; decode them for display.
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

function parseSermonDetails(videoTitle: string, uploadDate: string) {
  // Regular sermons use: speaker | sermon title | M/D/YYYY.
  const regular = videoTitle.match(
    /^\s*([^|]+?)\s*\|\s*(.+?)\s*\|\s*(\d{1,2}\/\d{1,2}\/\d{4})\s*$/,
  );
  if (regular) return { speaker: regular[1].trim(), title: regular[2].trim(), date: regular[3] };
  return { title: videoTitle, speaker: "Solomon’s Porch", date: uploadDate };
}

function hasSermonTitleFormat(videoTitle: string) {
  const details = parseSermonDetails(videoTitle, "");
  // Only accept the church's regular sermon title format. This excludes Tape
  // Service uploads, Shorts, and unrelated channel clips from the archive.
  return /^Bro\.\s+\S+\s+\S+(?:\s+\S+)?$/i.test(details.speaker) && details.title !== videoTitle;
}

function archiveDate(value: string) {
  // Preserve the date shown in YouTube's Atom feed without timezone shifting it.
  return value.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? value;
}

function parseFeed(xml: string): FeedVideo[] {
  // Convert Atom XML entries into video objects. map() converts each entry;
  // filter() removes missing or non-sermon records.
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
    .map((entry) => {
      const body = entry[1];
      const id = body.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1];
      const title = body.match(/<title>([\s\S]*?)<\/title>/)?.[1];
      const published = body.match(/<published>([^<]+)<\/published>/)?.[1];
      if (!validVideoId(id) || !title || title.length > 2000 || !published) return null;
      const originalTitle = decodeXml(title.trim());
      if (!hasSermonTitleFormat(originalTitle)) return null;
      const details = parseSermonDetails(originalTitle, archiveDate(published));
      return { id, ...details, url: `https://www.youtube.com/watch?v=${id}` };
    })
    .filter((video): video is FeedVideo => video !== null);
}

function rendererObjects(html: string) {
  // YouTube embeds each channel-tab item as a JSON renderer inside its HTML.
  // Scan balanced braces so nested JSON objects and strings do not confuse parsing.
  const videos: Array<{ id: string; title: string; published: string }> = [];
  const marker = /"(?:videoRenderer|gridVideoRenderer)":/g;
  let match: RegExpExecArray | null;
  while ((match = marker.exec(html))) {
    const start = html.indexOf("{", match.index);
    if (start < 0) continue;
    let depth = 0;
    let quoted = false;
    let escaped = false;
    let end = -1;
    // Walk one character at a time to find the matching brace. Tracking quoted
    // strings prevents braces inside a title from ending an object too early.
    for (let i = start; i < html.length; i++) {
      const char = html[i];
      if (quoted) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') quoted = false;
      } else if (char === '"') quoted = true;
      else if (char === "{") depth++;
      else if (char === "}" && --depth === 0) {
        end = i + 1;
        break;
      }
    }
    if (end < 0) continue;
    try {
      const data = JSON.parse(html.slice(start, end));
      const id = data.videoId;
      const title =
        data.title?.runs?.map((run: { text?: string }) => run.text ?? "").join("") ??
        data.title?.simpleText;
      const published = data.publishedTimeText?.simpleText ?? "";
      if (validVideoId(id) && typeof title === "string" && title.length <= 2000) videos.push({ id, title, published });
      marker.lastIndex = end;
    } catch {
      // Ignore non-video or partial renderers and keep reading the tab.
    }
  }
  return videos;
}

async function fetchTab(url: string) {
  // A tab can fail independently if YouTube changes its markup. Return null so
  // the other sources can still supply entries.
  try {
    const response = await fetch(url, { headers, cache: "no-store", signal: youtubeTimeout() });
    if (!response.ok) {
      console.warn("YouTube tab returned a non-success response", response.status, url);
      return null;
    }
    return await readYoutubeText(response);
  } catch {
    console.warn("YouTube tab request failed");
    return null;
  }
}

async function fetchFeed(url: string) {
  // The Atom feed is a simpler backup source and contains reliable upload dates.
  try {
    const response = await fetch(url, { headers, cache: "no-store", signal: youtubeTimeout() });
    if (!response.ok) {
      console.warn("YouTube Atom feed returned a non-success response", response.status);
      return [];
    }
    return parseFeed(await readYoutubeText(response));
  } catch {
    console.warn("YouTube Atom feed request failed");
    return [];
  }
}

export async function GET() {
  try {
    const channelId = CHANNEL_ID;
    // Combine regular uploads and saved livestreams; Shorts are used only as an exclusion list.
    // Each source is isolated so a temporary YouTube failure cannot blank the whole archive.
    const [feed, videosPage, streamsPage, shortsPage] = await Promise.all([
      fetchFeed(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`),
      fetchTab(`https://www.youtube.com/channel/${channelId}/videos`),
      fetchTab(`https://www.youtube.com/channel/${channelId}/streams`),
      fetchTab(`https://www.youtube.com/channel/${channelId}/shorts`),
    ]);
    // Maps/Sets are lookup containers, similar to Python dictionaries/sets or
    // C++ unordered_map/unordered_set. IDs help us merge sources without repeats.
    const feedById = new Map(feed.map((video) => [video.id, video]));
    const shortIds = new Set(
      shortsPage ? rendererObjects(shortsPage).map((video) => video.id) : [],
    );
    const tabEntries = [
      ...(videosPage ? rendererObjects(videosPage) : []),
      ...(streamsPage ? rendererObjects(streamsPage) : []),
    ];
    // Prefer the Videos/Streams pages, while excluding anything listed as a Short.
    const unique = new Map<string, FeedVideo>();
    for (const entry of tabEntries) {
      if (shortIds.has(entry.id) || unique.has(entry.id) || !hasSermonTitleFormat(entry.title))
        continue;
      const fromFeed = feedById.get(entry.id);
      const details = parseSermonDetails(entry.title, fromFeed?.date ?? entry.published);
      unique.set(entry.id, {
        id: entry.id,
        ...details,
        url: `https://www.youtube.com/watch?v=${entry.id}`,
      });
    }
    // Always merge the Atom feed. It has current upload dates and remains available
    // even when YouTube changes the channel-tab HTML or the newest title format.
    for (const video of feed)
      if (!shortIds.has(video.id) && !unique.has(video.id)) unique.set(video.id, video);
    const videos = [...unique.values()];
    console.info("YouTube sermon archive refreshed", {
      feedEntries: feed.length,
      tabEntries: tabEntries.length,
      excludedShorts: shortIds.size,
      sermons: videos.length,
    });
    return Response.json({ videos }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    return Response.json({ videos: [] }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
