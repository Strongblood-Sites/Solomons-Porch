// This module is server-only. Cloudflare provides the same D1 binding used
// by the protected publishing API. Any unavailable local binding falls back
// to the public API in the browser rather than exposing an internal error.
import { cache } from "react";
import { readPublicStudy, readPublicStudies, studySession } from "../../worker/study-reader";

export const getPublicArchive = cache(async () => {
  try {
    const { env } = await import("cloudflare:workers");
    if (!env.DB) return null;
    return await readPublicStudies(await studySession(env.DB));
  } catch { return null; }
});
export const getPublicArticle = cache(async (slug: string) => {
  try {
    const { env } = await import("cloudflare:workers");
    if (!env.DB) return { available: false as const, study: null };
    return { available: true as const, study: await readPublicStudy(await studySession(env.DB),slug) };
  } catch { return { available: false as const, study: null }; }
});
