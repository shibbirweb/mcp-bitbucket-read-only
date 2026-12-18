import type { Raw } from "./Raw.js";

export class DiffstatMapper {
  public static file(raw: Raw): Record<string, unknown> {
    return {
      status: raw.status ?? null,
      path: raw.new?.path ?? raw.old?.path ?? null,
      old_path: raw.old?.path && raw.old.path !== raw.new?.path ? raw.old.path : undefined,
      lines_added: raw.lines_added ?? null,
      lines_removed: raw.lines_removed ?? null,
    };
  }
}
