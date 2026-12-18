import { RawFields, type Raw } from "./Raw.js";

export class RefMapper {
  public static summary(raw: Raw): Record<string, unknown> {
    return {
      name: raw.name ?? null,
      commit: raw.target?.hash ?? null,
      date: raw.target?.date ?? raw.date ?? null,
      author: RawFields.user(raw.target?.author?.user) ?? raw.target?.author?.raw ?? null,
      subject: RawFields.subject(raw.target?.message ?? raw.message),
    };
  }
}
