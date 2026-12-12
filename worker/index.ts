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
import { directoryRequest } from "./directory-api";
import { directoryFeedbackRequest, type FeedbackEnv } from "./directory-feedback";
import { siteContentRequest, withPublishedSiteContent } from "./site-content";

interface Env extends FeedbackEnv {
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
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Route optimized-image requests through Cloudflare's image service; send
    // every other URL to the regular Vinext page/router handler.
    const url = new URL(request.url);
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

    return handler.fetch(await withPublishedSiteContent(request, env.DB), env, ctx);
  },
};

export default worker;
