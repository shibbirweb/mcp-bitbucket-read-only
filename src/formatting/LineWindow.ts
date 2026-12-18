import { InvalidArgumentError } from "../errors/InvalidArgumentError.js";

/**
 * Selects a 1-based, inclusive range of lines and numbers them, so the
 * assistant can cite `path:line` exactly as an editor would show it.
 */
export class LineWindow {
  public static select(
    text: string,
    startLine?: number,
    endLine?: number
  ): { text: string; first: number; last: number; total: number } {
    const lines = text.split("\n");
    if (lines.length > 1 && lines[lines.length - 1] === "") {
      lines.pop();
    }
    const total = lines.length;
    const first = startLine ?? 1;
    const last = Math.min(endLine ?? total, total);
    if (first < 1 || (endLine !== undefined && endLine < first)) {
      throw new InvalidArgumentError("start_line must be 1 or more and end_line must not be before it.");
    }
    if (total > 0 && first > total) {
      throw new InvalidArgumentError(`start_line ${first} is past the end of the file (${total} lines).`);
    }
    const width = String(Math.max(last, 1)).length;
    const body = lines
      .slice(first - 1, last)
      .map((line, index) => `${String(first + index).padStart(width, " ")}  ${line}`)
      .join("\n");
    return { text: body, first, last, total };
  }
}
