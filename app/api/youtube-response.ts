// Only used with fixed YouTube channel URLs. Bound upstream work so a slow or
// unexpectedly large provider response does not monopolize Worker resources.
export const youtubeTimeout = () => AbortSignal.timeout(10000);
export const validVideoId = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]{11}$/.test(value);

export async function readYoutubeText(response: Response, maxBytes = 8 * 1024 * 1024): Promise<string> {
  const declared = Number(response.headers.get("Content-Length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw Error("Upstream response too large");
  const reader = response.body?.getReader();
  if (!reader) throw Error("Upstream response missing");
  let bytes = 0, text = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > maxBytes) throw Error("Upstream response too large");
      text += decoder.decode(value,{stream:true});
    }
  } catch (error) {
    void reader.cancel().catch(()=>{});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
