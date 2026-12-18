/**
 * Keeps the files of a unified diff whose path matches.
 *
 * Done on the text rather than by asking Bitbucket, because the pull request
 * diff endpoint is a redirect and does not reliably carry a path filter
 * through it. A file section starts at its `diff --git` line and runs to the
 * next one, so splitting there keeps every hunk with its own header.
 */
export class DiffFilter {
  private static readonly HEADER = /^diff --git a\/(.+?) b\/(.+)$/;

  /** `paths` match a file exactly, or as a directory prefix when they end in `/`. */
  public static select(diff: string, paths: readonly string[]): { text: string; matched: string[] } {
    const wanted = paths.map((path) => path.replace(/^\/+/, ""));
    const sections = DiffFilter.split(diff);
    const kept = sections.filter((section) => section.files.some((file) => DiffFilter.matches(file, wanted)));
    return {
      text: kept.map((section) => section.text).join(""),
      matched: kept.map((section) => section.files[section.files.length - 1]),
    };
  }

  private static matches(file: string, wanted: readonly string[]): boolean {
    return wanted.some((path) => (path.endsWith("/") ? file.startsWith(path) : file === path));
  }

  private static split(diff: string): { files: string[]; text: string }[] {
    const sections: { files: string[]; text: string }[] = [];
    for (const line of diff.split(/(?<=\n)/)) {
      const header = DiffFilter.HEADER.exec(line.replace(/\r?\n$/, ""));
      if (header) {
        sections.push({ files: [header[1], header[2]], text: line });
      } else if (sections.length > 0) {
        sections[sections.length - 1].text += line;
      }
    }
    return sections;
  }
}
