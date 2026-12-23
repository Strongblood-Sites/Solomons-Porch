import { readYoutubeText, validVideoId, youtubeTimeout } from "../youtube-response";
// Server-side endpoint used by the YouTube ribbon. It returns live status as
// JSON so the browser component does not have to parse YouTube HTML itself.
const CHANNEL_ID = "UCRv0cynzjFgP-VIpN0n4yPA";

const requestHeaders = {
  "User-Agent":
    "Mozilla/5.0 (compatible; SolomonsPorchLiveStatus/1.0; +https://solomonsporchchurch.com)",
};

function decodeHtml(value: string) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function videoIdFrom(url: string, html: string) {
  const value = new URL(url).searchParams.get("v") ?? html.match(/"videoId":"([\w-]{11})"/)?.[1];
  return validVideoId(value) ? value : null;
}

export async function GET() {
  try {
    const response = await fetch(`https://www.youtube.com/channel/${CHANNEL_ID}/live`, {
      headers: requestHeaders,
      redirect: "follow",
      signal: youtubeTimeout(),
      next: { revalidate: 60 },
    });
    if (!response.ok) throw new Error("YouTube live status was unavailable");

    // YouTube's live page includes a machine-readable live flag and video ID.
    // Both are checked so a stale URL is not shown as an active stream.
    const html = await readYoutubeText(response);
    const isLive = /"isLiveNow":true/.test(html) || /BADGE_STYLE_TYPE_LIVE_NOW/.test(html);
    const videoId = isLive ? videoIdFrom(response.url, html) : null;
    const title = isLive
      ? decodeHtml(
          html.match(/<meta property="og:title" content="([^"]+)"/)?.[1] ??
            "Solomon’s Porch is live",
        )
      : null;

    return Response.json(
      {
        isLive: Boolean(isLive && videoId),
        title,
        watchUrl: videoId ? `https://www.youtube.com/watch?v=${videoId}` : null,
      },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } },
    );
  } catch {
    // If YouTube is unavailable, return a normal offline status so the site
    // can keep showing its regular channel link.
    return Response.json(
      { isLive: false, title: null, watchUrl: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
}
