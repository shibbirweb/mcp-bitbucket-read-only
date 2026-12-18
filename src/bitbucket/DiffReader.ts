import type { Limits } from "../domain/Limits.js";
import { DiffFilter } from "../formatting/DiffFilter.js";
import { TextLimiter } from "../formatting/TextLimiter.js";
import { TruncationNote } from "../formatting/TruncationNote.js";
import type { ApiPath } from "./ApiPath.js";
import type { BitbucketReader } from "./BitbucketReader.js";

/**
 * Reads a unified diff, whole or narrowed to some files, within the diff limit.
 *
 * Narrowing happens after download, so the download itself is bounded by a
 * much larger ceiling: enough for any reviewable change, small enough that a
 * pathological generated diff cannot exhaust memory.
 */
export class DiffReader {
  public static readonly FILTER_SOURCE_LIMIT = 20_000_000;

  constructor(
    private readonly client: BitbucketReader,
    private readonly limits: Limits
  ) {}

  public async read(path: ApiPath, paths?: readonly string[]): Promise<string> {
    if (!paths || paths.length === 0) {
      const body = await this.client.getText(path, { maxBytes: this.limits.maxDiffBytes, keep: "head" });
      if (body.text.length === 0) {
        return "(empty diff)";
      }
      return TruncationNote.append(
        body,
        "Diff",
        "BITBUCKET_MAX_DIFF_BYTES",
        "Pass paths to read particular files; the diffstat lists them."
      );
    }

    const full = await this.client.getText(path, { maxBytes: DiffReader.FILTER_SOURCE_LIMIT, keep: "head" });
    const selected = DiffFilter.select(full.text, paths);
    if (selected.matched.length === 0) {
      return `No changes to ${paths.join(", ")} in this diff.`;
    }
    return TruncationNote.append(
      TextLimiter.head(selected.text, this.limits.maxDiffBytes),
      "Diff",
      "BITBUCKET_MAX_DIFF_BYTES",
      "Ask for fewer paths at a time."
    );
  }
}
