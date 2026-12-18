import { RawFields, type Raw } from "./Raw.js";

/**
 * Bitbucket reports a pipeline's outcome in two levels: `state.name` (PENDING,
 * IN_PROGRESS, COMPLETED) and, once completed, `state.result.name` (SUCCESSFUL,
 * FAILED, ERROR, STOPPED). Flattened here into one `status`, which is the
 * thing a reader actually wants.
 */
export class PipelineMapper {
  public static status(state: Raw | null | undefined): string | null {
    return state?.result?.name ?? state?.stage?.name ?? state?.name ?? null;
  }

  public static summary(raw: Raw): Record<string, unknown> {
    return {
      uuid: raw.uuid ?? null,
      build_number: raw.build_number ?? null,
      status: PipelineMapper.status(raw.state),
      ref: raw.target?.ref_name ?? null,
      commit: raw.target?.commit?.hash ?? null,
      trigger: raw.trigger?.name ?? null,
      creator: RawFields.user(raw.creator),
      created_on: raw.created_on ?? null,
      completed_on: raw.completed_on ?? null,
      duration_seconds: raw.duration_in_seconds ?? raw.build_seconds_used ?? null,
    };
  }

  public static step(raw: Raw): Record<string, unknown> {
    return {
      uuid: raw.uuid ?? null,
      name: raw.name ?? null,
      status: PipelineMapper.status(raw.state),
      started_on: raw.started_on ?? null,
      completed_on: raw.completed_on ?? null,
      duration_seconds: raw.duration_in_seconds ?? null,
      image: raw.image?.name ?? null,
    };
  }
}
