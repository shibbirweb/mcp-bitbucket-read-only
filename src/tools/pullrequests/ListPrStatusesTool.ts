import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import { StatusMapper } from "../../bitbucket/mappers/StatusMapper.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly repo?: string;
  readonly pr_id: number;
  readonly limit: number;
}

export class ListPrStatusesTool extends RepoTool<Args> {
  public readonly name = "list_pr_statuses";
  public readonly description =
    "List the build and CI statuses on a pull request's latest commit, with state SUCCESSFUL, FAILED, INPROGRESS or STOPPED, newest first.";
  public readonly inputSchema = { repo: RepoTool.repoArg, pr_id: Arguments.prId, limit: Arguments.limit(25) };
  public readonly annotations: ToolHints = { title: "List pull request statuses", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const path = ApiPath.repo(repo, "pullrequests", String(args.pr_id), "statuses").query({
      sort: "-updated_on",
      pagelen: Math.min(args.limit, 100),
    });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json(ListResult.of(page, StatusMapper.status, "statuses"));
  }
}
