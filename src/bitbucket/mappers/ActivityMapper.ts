import { RawFields, type Raw } from "./Raw.js";

export class ActivityMapper {
  private static readonly SNIPPET = 160;

  public static event(entry: Raw): Record<string, unknown> {
    if (entry.approval) {
      return { kind: "approval", user: RawFields.user(entry.approval.user), date: entry.approval.date ?? null };
    }
    if (entry.changes_requested) {
      return {
        kind: "changes_requested",
        user: RawFields.user(entry.changes_requested.user),
        date: entry.changes_requested.date ?? null,
      };
    }
    if (entry.comment) {
      const comment = entry.comment;
      return {
        kind: "comment",
        user: RawFields.user(comment.user),
        date: comment.created_on ?? null,
        comment_id: comment.id ?? null,
        parent_id: comment.parent?.id ?? null,
        inline_path: comment.inline?.path ?? null,
        snippet: String(comment.content?.raw ?? "").slice(0, ActivityMapper.SNIPPET),
      };
    }
    if (entry.update) {
      return {
        kind: "update",
        user: RawFields.user(entry.update.author),
        date: entry.update.date ?? null,
        state: entry.update.state ?? null,
        title: entry.update.title ?? null,
        source_commit: RawFields.shortHash(entry.update.source?.commit?.hash),
      };
    }
    return { kind: "other", keys: Object.keys(entry) };
  }
}
