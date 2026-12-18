import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import { PipelineMapper } from "../../bitbucket/mappers/PipelineMapper.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly repo?: string;
  readonly branch?: string;
  readonly limit: number;
}

export class ListPipelinesTool extends RepoTool<Args> {
  public readonly name = "list_pipelines";
  public readonly description =
    "List recent Bitbucket Pipelines runs, newest first, with status (SUCCESSFUL, FAILED, IN_PROGRESS, ...), branch, commit and build number.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    branch: z.string().optional().describe("Only runs for this branch."),
    limit: Arguments.limit(20, 200),
  };
  public readonly annotations: ToolHints = { title: "List pipelines", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const path = ApiPath.repo(repo, "pipelines")
      .trailingSlash()
      .query({ sort: "-created_on", "target.branch": args.branch, pagelen: Math.min(args.limit, 100) });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json(ListResult.of(page, PipelineMapper.summary, "pipelines"));
  }
}
