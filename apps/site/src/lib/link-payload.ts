import { decodePayload, encodePayload } from "@coffeejson/core";

/** The `d` value of a share link, or `null` for a document past the size a link carries. */
export function linkPayload(doc: unknown): string | null {
  const payload = encodePayload(doc);
  const read = decodePayload(payload);
  return !read.ok && read.error.kind === "too_large" ? null : payload;
}
