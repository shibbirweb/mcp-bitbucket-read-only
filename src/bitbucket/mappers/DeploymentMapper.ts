import { RawFields, type Raw } from "./Raw.js";

export class DeploymentMapper {
  public static environment(raw: Raw): Record<string, unknown> {
    return {
      name: raw.name ?? null,
      slug: raw.slug ?? null,
      type: raw.environment_type?.name ?? null,
      rank: raw.rank ?? null,
      locked: raw.lock?.name ? raw.lock.name !== "OPEN" : null,
      admin_only: raw.restrictions?.admin_only ?? null,
      hidden: raw.hidden ?? null,
      uuid: raw.uuid ?? null,
    };
  }

  /** The completed result when there is one (SUCCESSFUL, FAILED, STOPPED), else the state itself. */
  public static status(state: Raw | null | undefined): string | null {
    return state?.status?.name ?? state?.name ?? null;
  }

  public static deployment(raw: Raw): Record<string, unknown> {
    return {
      number: raw.number ?? null,
      environment: raw.environment?.name ?? null,
      status: DeploymentMapper.status(raw.state),
      started_on: raw.state?.started_on ?? null,
      completed_on: raw.state?.completed_on ?? null,
      release: raw.release?.name ?? null,
      commit: RawFields.shortHash(raw.release?.commit?.hash),
      url: raw.state?.url ?? null,
    };
  }

  /** Bitbucket ignores a query on deployments, so the environment is matched here, by name or slug. */
  public static inEnvironment(raw: Raw, environment: string): boolean {
    const wanted = environment.trim().toLowerCase();
    return [raw.environment?.name, raw.environment?.slug].some((value) => String(value ?? "").toLowerCase() === wanted);
  }
}
