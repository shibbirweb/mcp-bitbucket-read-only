import type { TextBody } from "../bitbucket/BodyReader.js";

/** Cuts text that is already in memory to a byte limit, on a character boundary. */
export class TextLimiter {
  public static head(text: string, maxBytes: number): TextBody {
    const bytes = Buffer.from(text, "utf8");
    if (bytes.byteLength <= maxBytes) {
      return { text, truncated: false, totalBytes: bytes.byteLength };
    }
    const cut = new TextDecoder().decode(bytes.subarray(0, maxBytes)).replace(/�+$/, "");
    return { text: cut, truncated: true, totalBytes: bytes.byteLength };
  }
}
