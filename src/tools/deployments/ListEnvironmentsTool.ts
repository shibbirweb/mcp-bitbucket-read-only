import { ApiPath } from "../../bitbucket/ApiPath.js";
import { DeploymentMapper } from "../../bitbucket/mappers/DeploymentMapper.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly repo?: string;
}

/** Environment variables are deliberately not read: some hold credentials. */
export class ListEnvironmentsTool extends RepoTool<Args> {
  private static readonly LIMIT = 200;

  public readonly name = "list_environments";
  public readonly description =
    "List a repository's deployment environments (such as Test, Staging, Production) with type, order and whether each is locked. Variables are not included.";
  public readonly inputSchema = { repo: RepoTool.repoArg };
  public readonly annotations: ToolHints = { title: "List deployment environments", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef): Promise<ToolResult> {
    const page = await this.client.getPages<Raw>(
      ApiPath.repo(repo, "environments").trailingSlash().query({ pagelen: 100 }),
      ListEnvironmentsTool.LIMIT
    );
    return ToolResponse.json(ListResult.of(page, DeploymentMapper.environment, "environments"));
  }
}
