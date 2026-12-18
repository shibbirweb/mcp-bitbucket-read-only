import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";
import { DiffstatMapper } from "../../bitbucket/mappers/DiffstatMapper.js";

interface Args {
  readonly repo?: string;
  readonly pr_id: number;
  readonly limit: number;
}

export class GetPrDiffstatTool extends RepoTool<Args> {
  public readonly name = "get_pr_diffstat";
  public readonly description =
    "List the files a pull request changes, with status and lines added and removed. Use before get_pr_diff to choose which files to read.";
  public readonly inputSchema = { repo: RepoTool.repoArg, pr_id: Arguments.prId, limit: Arguments.limit(500, 2000) };
  public readonly annotations: ToolHints = { title: "Get pull request diffstat", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const path = ApiPath.repo(repo, "pullrequests", String(args.pr_id), "diffstat").query({
      pagelen: Math.min(args.limit, 500),
    });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json(ListResult.of(page, DiffstatMapper.file, "files"));
  }
}
