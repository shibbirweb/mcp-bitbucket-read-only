import { RawFields, type Raw } from "./Raw.js";

export class TaskMapper {
  public static summary(raw: Raw): Record<string, unknown> {
    return {
      id: raw.id ?? null,
      state: raw.state ?? null,
      content: raw.content?.raw ?? null,
      creator: RawFields.user(raw.creator),
      created_on: raw.created_on ?? null,
      resolved_by: RawFields.user(raw.resolved_by),
      resolved_on: raw.resolved_on ?? null,
      comment_id: raw.comment?.id ?? null,
    };
  }
}
