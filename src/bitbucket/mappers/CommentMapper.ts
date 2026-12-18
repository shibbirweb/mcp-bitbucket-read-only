import { RawFields, type Raw } from "./Raw.js";

/**
 * Renders comments as text rather than JSON: a review thread reads naturally
 * top to bottom, and the inline location sits next to the words about it.
 */
export class CommentMapper {
  public static location(inline: Raw | null | undefined): string | null {
    if (!inline?.path) {
      return null;
    }
    if (inline.to !== null && inline.to !== undefined) {
      return `${inline.path}:${inline.to} (new)`;
    }
    if (inline.from !== null && inline.from !== undefined) {
      return `${inline.path}:${inline.from} (old)`;
    }
    return inline.path;
  }

  public static render(comments: readonly Raw[]): string {
    const sorted = [...comments].sort((a, b) => String(a.created_on).localeCompare(String(b.created_on)));
    const blocks = sorted.map((comment) => {
      const lines: string[] = [];
      const reply = comment.parent?.id ? ` (reply to ${comment.parent.id})` : "";
      lines.push(`--- Comment ${comment.id}${reply} ---`);
      const edited = comment.updated_on && comment.updated_on !== comment.created_on ? ` (edited ${comment.updated_on})` : "";
      lines.push(`Author: ${RawFields.user(comment.user) ?? "unknown"} | ${comment.created_on}${edited}`);
      const location = CommentMapper.location(comment.inline);
      if (location) {
        lines.push(`Inline: ${location}`);
      }
      if (comment.resolution) {
        lines.push(`Resolved by ${RawFields.user(comment.resolution.user) ?? "unknown"}`);
      }
      if (comment.deleted) {
        lines.push("[deleted]");
      }
      lines.push("", comment.content?.raw ?? "");
      return lines.join("\n");
    });
    return blocks.join("\n\n");
  }
}
