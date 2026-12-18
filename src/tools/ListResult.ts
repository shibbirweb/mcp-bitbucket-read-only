import type { Page } from "../bitbucket/BitbucketReader.js";

/**
 * The envelope every list tool returns. `has_more` is the signal to ask again
 * with a larger limit or a narrower filter; without it a partial list reads as
 * the whole answer.
 */
export class ListResult {
  public static of<TRaw, TOut>(page: Page<TRaw>, map: (value: TRaw) => TOut, key = "items"): Record<string, unknown> {
    return {
      [key]: page.values.map(map),
      count: page.values.length,
      has_more: page.hasMore,
    };
  }
}
