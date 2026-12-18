import { ApiPath } from "../../bitbucket/ApiPath.js";
import { MergeabilityMapper } from "../../bitbucket/mappers/MergeabilityMapper.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly repo?: string;
  readonly pr_id: number;
}

/**
 * Bitbucket evaluates the same checks its merge button would, without
 * merging: state, the caller's permission, Git conflicts, branch merge checks
 * and the merge queue.
 */
export class GetPrMergeabilityTool extends RepoTool<Args> {
  public readonly name = "get_pr_mergeability";
  public readonly description =
    "Get whether a pull request can be merged now and which checks block it: state, your merge permission, Git conflicts, merge checks and the merge queue.";
  public readonly inputSchema = { repo: RepoTool.repoArg, pr_id: Arguments.prId };
  public readonly annotations: ToolHints = { title: "Get pull request mergeability", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const raw = await this.client.getJson<{ values?: Raw[] }>(
      ApiPath.repo(repo, "pullrequests", String(args.pr_id), "mergeability", "checks")
    );
    return ToolResponse.json(MergeabilityMapper.summary(raw.values ?? []));
  }
}
