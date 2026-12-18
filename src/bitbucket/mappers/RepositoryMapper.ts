import { RawFields, type Raw } from "./Raw.js";

export class RepositoryMapper {
  public static summary(raw: Raw): Record<string, unknown> {
    return {
      full_name: raw.full_name ?? null,
      name: raw.name ?? null,
      is_private: raw.is_private ?? null,
      main_branch: raw.mainbranch?.name ?? null,
      language: raw.language || null,
      updated_on: raw.updated_on ?? null,
      url: RawFields.html(raw),
    };
  }

  public static detail(raw: Raw): Record<string, unknown> {
    return {
      ...RepositoryMapper.summary(raw),
      description: raw.description || null,
      project: raw.project ? { key: raw.project.key ?? null, name: raw.project.name ?? null } : null,
      size_bytes: raw.size ?? null,
      fork_policy: raw.fork_policy ?? null,
      created_on: raw.created_on ?? null,
      clone: (raw.links?.clone ?? []).map((link: Raw) => ({ name: link.name, href: link.href })),
    };
  }
}
