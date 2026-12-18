import { RawFields, type Raw } from "./Raw.js";

export class PullRequestMapper {
  public static summary(raw: Raw): Record<string, unknown> {
    return {
      id: raw.id ?? null,
      title: raw.title ?? null,
      state: raw.state ?? null,
      draft: raw.draft ?? null,
      author: RawFields.user(raw.author),
      source_branch: raw.source?.branch?.name ?? null,
      destination_branch: raw.destination?.branch?.name ?? null,
      created_on: raw.created_on ?? null,
      updated_on: raw.updated_on ?? null,
      comment_count: raw.comment_count ?? null,
      task_count: raw.task_count ?? null,
      url: RawFields.html(raw),
    };
  }

  public static detail(raw: Raw): Record<string, unknown> {
    return {
      ...PullRequestMapper.summary(raw),
      description: raw.description ?? raw.summary?.raw ?? null,
      reviewers: (raw.reviewers ?? []).map((user: Raw) => RawFields.user(user)),
      participants: (raw.participants ?? []).map((participant: Raw) => ({
        user: RawFields.user(participant.user),
        role: participant.role ?? null,
        approved: participant.approved ?? null,
        state: participant.state ?? null,
      })),
      source: {
        repository: raw.source?.repository?.full_name ?? null,
        branch: raw.source?.branch?.name ?? null,
        commit: raw.source?.commit?.hash ?? null,
      },
      destination: {
        repository: raw.destination?.repository?.full_name ?? null,
        branch: raw.destination?.branch?.name ?? null,
        commit: raw.destination?.commit?.hash ?? null,
      },
      merge_commit: raw.merge_commit?.hash ?? null,
      closed_by: RawFields.user(raw.closed_by),
      close_source_branch: raw.close_source_branch ?? null,
    };
  }
}
