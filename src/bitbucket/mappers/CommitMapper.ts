import { RawFields, type Raw } from "./Raw.js";

export class CommitMapper {
  private static author(raw: Raw): string | null {
    return RawFields.user(raw.author?.user) ?? raw.author?.raw ?? null;
  }

  public static summary(raw: Raw): Record<string, unknown> {
    return {
      hash: raw.hash ?? null,
      date: raw.date ?? null,
      author: CommitMapper.author(raw),
      subject: RawFields.subject(raw.message),
    };
  }

  public static detail(raw: Raw): Record<string, unknown> {
    return {
      hash: raw.hash ?? null,
      date: raw.date ?? null,
      author: CommitMapper.author(raw),
      message: raw.message ?? null,
      parents: (raw.parents ?? []).map((parent: Raw) => parent.hash ?? null),
      url: RawFields.html(raw),
    };
  }
}
