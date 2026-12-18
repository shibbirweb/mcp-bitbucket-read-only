import type { Raw } from "./Raw.js";

/**
 * Mergeability checks differ by type (a state check carries `state`, a Git
 * check a `reason`, a merge queue check its queue), so each check keeps its
 * own fields; only links are dropped, as noise for a reader.
 */
export class MergeabilityMapper {
  public static check(raw: Raw): Record<string, unknown> {
    const { links: _links, ...fields } = raw ?? {};
    return {
      type: raw?.type ?? null,
      status: raw?.status ?? null,
      blocking: raw?.blocking ?? null,
      required: raw?.required ?? null,
      ...fields,
    };
  }

  /** Mergeable when no check blocks; Bitbucket says a failed check does not always block. */
  public static summary(checks: readonly Raw[]): Record<string, unknown> {
    const blocking = checks.filter((check) => check?.blocking === true).map((check) => String(check.type));
    return {
      mergeable: blocking.length === 0,
      blocked_by: blocking,
      checks: checks.map(MergeabilityMapper.check),
    };
  }
}
