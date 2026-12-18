import type { Raw } from "./Raw.js";

/** A commit status: one CI build, check or report attached to a commit. */
export class StatusMapper {
  public static status(raw: Raw): Record<string, unknown> {
    return {
      key: raw.key ?? null,
      name: raw.name ?? null,
      type: raw.type ?? null,
      state: raw.state ?? null,
      refname: raw.refname ?? null,
      description: raw.description || null,
      url: raw.url ?? null,
      created_on: raw.created_on ?? null,
      updated_on: raw.updated_on ?? null,
    };
  }
}
