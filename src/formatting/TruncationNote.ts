import type { TextBody } from "../bitbucket/BodyReader.js";

/**
 * The line appended when output was cut, naming the limit that cut it so the
 * reader knows both that something is missing and how to get more of it.
 */
export class TruncationNote {
  public static append(body: TextBody, what: string, limitVariable: string, hint: string): string {
    if (!body.truncated) {
      return body.text;
    }
    const total = body.totalBytes === null ? "" : ` of ${body.totalBytes}`;
    return `${body.text}\n\n[${what} truncated: showing ${Buffer.byteLength(body.text)}${total} bytes (${limitVariable}). ${hint}]`;
  }
}
