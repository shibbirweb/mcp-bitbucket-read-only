import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import { RepositoryMapper } from "../../bitbucket/mappers/RepositoryMapper.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { RepoTool, type RepoArgs } from "../RepoTool.js";

export class GetRepoTool extends RepoTool<RepoArgs> {
  public readonly name = "get_repo";
  public readonly description =
    "Get a repository's details: main branch, description, language, project, size and clone URLs.";
  public readonly inputSchema = { repo: RepoTool.repoArg };
  public readonly annotations: ToolHints = { title: "Get repository", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef): Promise<ToolResult> {
    return ToolResponse.json(RepositoryMapper.detail(await this.client.getJson<Raw>(ApiPath.repo(repo))));
  }
}
