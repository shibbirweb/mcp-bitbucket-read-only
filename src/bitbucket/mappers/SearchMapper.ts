import { RawFields, type Raw } from "./Raw.js";

/**
 * Code search answers with chunks of source around each hit and the columns
 * of every match. Reduced here to the matched lines as `line: text`, with the
 * matched columns wrapped in ** so the hit stays visible in plain text.
 */
export class SearchMapper {
  /** Lines shown from a chunk Bitbucket matched without marking any line. */
  private static readonly UNMARKED_CHUNK_LINES = 5;

  /** `repositoryId` to `workspace/slug`, from the response's `repositories` list. */
  public static repositoryNames(response: Raw): Map<string, string> {
    const names = new Map<string, string>();
    for (const repository of response.repositories ?? []) {
      if (repository?.id && repository.ns && repository.name) {
        names.set(String(repository.id), `${repository.ns}/${repository.name}`.toLowerCase());
      }
    }
    return names;
  }

  public static repository(file: Raw, names: ReadonlyMap<string, string>): string | null {
    return names.get(String(file.repositoryId)) ?? null;
  }

  public static result(file: Raw, names: ReadonlyMap<string, string>): Record<string, unknown> {
    return {
      repository: SearchMapper.repository(file, names),
      path: file.path ?? null,
      language: file.language ?? null,
      branch: file.branch_or_tag_name ?? null,
      commit: RawFields.shortHash(file.version),
      url: file.url ?? null,
      matches: (file.matched_chunks ?? []).flatMap((chunk: Raw) => SearchMapper.lines(chunk)),
    };
  }

  private static lines(chunk: Raw): string[] {
    const source = String(chunk.source_code ?? "").split("\n");
    const start = Number(chunk.line_range?.start ?? 1);
    const marked: number[] = chunk.matched_line_numbers ?? [];
    const numbers = marked.length > 0
      ? marked
      : source.slice(0, SearchMapper.UNMARKED_CHUNK_LINES).map((_, index) => start + index);

    return numbers
      .filter((line) => source[line - start] !== undefined)
      .map((line) => `${line}: ${SearchMapper.highlight(source[line - start], line, chunk.matched_ranges ?? [])}`);
  }

  /**
   * Wraps each `[line, start, end)` range of this line in **. Touching and
   * overlapping ranges are merged first (Bitbucket splits `Route::` into three
   * tokens), then wrapped right to left so earlier columns stay valid.
   */
  private static highlight(text: string, line: number, ranges: readonly number[][]): string {
    const own = ranges
      .filter((range) => range[0] === line && range[1] >= 0 && range[2] <= text.length && range[1] < range[2])
      .map((range): [number, number] => [range[1], range[2]])
      .sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const [from, to] of own) {
      const last = merged[merged.length - 1];
      if (last !== undefined && from <= last[1]) {
        last[1] = Math.max(last[1], to);
      } else {
        merged.push([from, to]);
      }
    }
    let result = text;
    for (const [from, to] of merged.reverse()) {
      result = `${result.slice(0, from)}**${result.slice(from, to)}**${result.slice(to)}`;
    }
    return result;
  }
}
