import { withSecurityHeaders } from "./request-security";
/**
 * Cloudflare Worker entry point for the site. A Worker is a small web server
 * function that handles each request; this one mostly hands requests to Vinext.
 */
import {
  handleImageOptimization,
  DEFAULT_DEVICE_SIZES,
  DEFAULT_IMAGE_SIZES,
} from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import studyAdminScript from "./generated/bible-study-admin.js?raw";
import { bibleStudiesRequest } from "./bible-studies";
import { runStudyNotifications, studyNotificationsRequest, type StudyNotificationEnv } from "./study-notifications";
import { directoryRequest } from "./directory-api";
import { directoryFeedbackRequest, type FeedbackEnv } from "./directory-feedback";
import { siteContentRequest, withPublishedSiteContent } from "./site-content";
import { editorPages } from "../app/site-editor/content";

interface Env extends FeedbackEnv, StudyNotificationEnv {
  // Bindings are services connected by the hosting platform, not normal files.
  ASSETS: Fetcher;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async scheduled(_controller: unknown, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runStudyNotifications(env));
  },
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return withSecurityHeaders(await routeRequest(request, env, ctx));
  },
};

async function routeRequest(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Route optimized-image requests through Cloudflare's image service; send
    // every other URL to the regular Vinext page/router handler.
    const url = new URL(request.url);
    const notificationsResponse = await studyNotificationsRequest(request, env);
    if (notificationsResponse) return notificationsResponse;
    const studiesResponse = await bibleStudiesRequest(request, env, studyAdminScript);
    if (studiesResponse) return studiesResponse;

    const contentResponse = await siteContentRequest(request, env);
    if (contentResponse) return contentResponse;

    const feedbackResponse = await directoryFeedbackRequest(request, env, ctx);
    if (feedbackResponse) return feedbackResponse;

    const directoryResponse = await directoryRequest(request, env);
    if (directoryResponse) return directoryResponse;

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(
        request,
        {
          fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
          transformImage: async (body, { width, format, quality }) => {
            const result = await env.IMAGES.input(body)
              .transform(width > 0 ? { width } : {})
              .output({ format, quality });
            return result.response();
          },
        },
        allowedWidths,
      );
    }

    const path = url.pathname.replace(/\/$/, "") || "/";
    const isEditablePage = (request.method === "GET" || request.method === "HEAD") &&
      (editorPages.some(([page]) => page === path) || path === "/bible-studies" || path.startsWith("/bible-studies/"));

    // An editable page is rendered from the latest published D1 content, not
    // from a static build. Do not let an older browser validator return a 304.
    if (isEditablePage) {
      const requestHeaders = new Headers(request.headers);
      requestHeaders.delete("If-None-Match");
      requestHeaders.delete("If-Modified-Since");
      request = new Request(request, { headers: requestHeaders });
    }

    const response = await handler.fetch(await withPublishedSiteContent(request, env.DB), env, ctx);
    if (!isEditablePage) return response;

    // Cover both the document and any router payload for this URL. Leave
    // images, fonts, scripts, stylesheets and unrelated endpoints unchanged.
    const responseHeaders = new Headers(response.headers);
    responseHeaders.set("Cache-Control", "private, no-store, no-cache, max-age=0, must-revalidate");
    responseHeaders.set("CDN-Cache-Control", "no-store");
    responseHeaders.set("Cloudflare-CDN-Cache-Control", "no-store");
    responseHeaders.delete("ETag");
    responseHeaders.delete("Last-Modified");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
}

export default worker;

