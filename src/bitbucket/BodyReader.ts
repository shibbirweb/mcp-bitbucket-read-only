/** Text read under a byte limit, and whether anything was left out. */
export interface TextBody {
  readonly text: string;
  readonly truncated: boolean;
  /** Bytes in the full body when it was read to the end, otherwise null. */
  readonly totalBytes: number | null;
}

export type KeepPart = "head" | "tail";

/**
 * Reads a response body without ever holding more than it will return.
 *
 * `head` stops reading as soon as the limit is passed and cancels the rest of
 * the download, which matters for multi-megabyte diffs. `tail` has to read to
 * the end (the end is what it keeps), but drops chunks from the front as it
 * goes, so memory stays near the limit even for a very long pipeline log.
 */
export class BodyReader {
  private static readonly decoder = new TextDecoder("utf-8");

  public async read(body: ReadableStream<Uint8Array> | null, maxBytes: number, keep: KeepPart): Promise<TextBody> {
    if (body === null) {
      return { text: "", truncated: false, totalBytes: 0 };
    }
    return keep === "head" ? this.readHead(body, maxBytes) : this.readTail(body, maxBytes);
  }

  private async readHead(body: ReadableStream<Uint8Array>, maxBytes: number): Promise<TextBody> {
    const reader = body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (total <= maxBytes) {
      const { done, value } = await reader.read();
      if (done) {
        return { text: BodyReader.decodeHead(Buffer.concat(chunks)), truncated: false, totalBytes: total };
      }
      chunks.push(value);
      total += value.byteLength;
    }
    await reader.cancel().catch(() => undefined);
    const cut = Buffer.concat(chunks).subarray(0, maxBytes);
    return { text: BodyReader.decodeHead(cut), truncated: true, totalBytes: null };
  }

  private async readTail(body: ReadableStream<Uint8Array>, maxBytes: number): Promise<TextBody> {
    const reader = body.getReader();
    const chunks: Uint8Array[] = [];
    let kept = 0;
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      chunks.push(value);
      kept += value.byteLength;
      total += value.byteLength;
      while (chunks.length > 1 && kept - chunks[0].byteLength >= maxBytes) {
        kept -= chunks[0].byteLength;
        chunks.shift();
      }
    }
    const all = Buffer.concat(chunks);
    const truncated = total > maxBytes;
    const cut = truncated ? all.subarray(all.byteLength - maxBytes) : all;
    return { text: BodyReader.decodeTail(cut), truncated, totalBytes: total };
  }

  /** A cut can split a multi-byte character; drop the broken end rather than show U+FFFD. */
  private static decodeHead(bytes: Uint8Array): string {
    return BodyReader.decoder.decode(bytes).replace(/�+$/, "");
  }

  /** Skip UTF-8 continuation bytes so decoding starts on a character boundary. */
  private static decodeTail(bytes: Uint8Array): string {
    let start = 0;
    while (start < bytes.byteLength && start < 4 && (bytes[start] & 0xc0) === 0x80) {
      start += 1;
    }
    return BodyReader.decoder.decode(bytes.subarray(start));
  }
}
