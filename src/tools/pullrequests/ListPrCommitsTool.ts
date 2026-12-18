import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";
import { CommitMapper } from "../../bitbucket/mappers/CommitMapper.js";

interface Args {
  readonly repo?: string;
  readonly pr_id: number;
  readonly limit: number;
}

export class ListPrCommitsTool extends RepoTool<Args> {
  public readonly name = "list_pr_commits";
  public readonly description = "List the commits a pull request contains, newest first.";
  public readonly inputSchema = { repo: RepoTool.repoArg, pr_id: Arguments.prId, limit: Arguments.limit(50, 500) };
  public readonly annotations: ToolHints = { title: "List pull request commits", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const path = ApiPath.repo(repo, "pullrequests", String(args.pr_id), "commits").query({
      pagelen: Math.min(args.limit, 50),
    });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json(ListResult.of(page, CommitMapper.summary, "commits"));
  }
}
