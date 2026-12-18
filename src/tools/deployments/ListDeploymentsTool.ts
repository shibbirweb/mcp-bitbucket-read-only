import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import { DeploymentMapper } from "../../bitbucket/mappers/DeploymentMapper.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly repo?: string;
  readonly environment?: string;
  readonly limit: number;
}

/**
 * Bitbucket ignores a query on this endpoint, so an environment filter reads
 * a wider window of recent deployments and matches them here. The window is
 * bounded, and `has_more` says when it may have cut older ones off.
 */
export class ListDeploymentsTool extends RepoTool<Args> {
  private static readonly FILTER_WINDOW = 500;

  public readonly name = "list_deployments";
  public readonly description =
    "List a repository's deployments, newest first: environment, status, start and finish time, and the release and commit deployed. Optionally for one environment.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    environment: z.string().min(1).optional().describe('Only this environment, by name or slug, e.g. "Production".'),
    limit: Arguments.limit(20),
  };
  public readonly annotations: ToolHints = { title: "List deployments", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const window = args.environment ? ListDeploymentsTool.FILTER_WINDOW : args.limit;
    const path = ApiPath.repo(repo, "deployments").query({ sort: "-state.started_on", pagelen: 100 });
    const page = await this.client.getPages<Raw>(path, window);
    const environment = args.environment;
    const matching = environment ? page.values.filter((raw) => DeploymentMapper.inEnvironment(raw, environment)) : page.values;
    return ToolResponse.json({
      environment: environment ?? null,
      deployments: matching.slice(0, args.limit).map(DeploymentMapper.deployment),
      count: Math.min(matching.length, args.limit),
      has_more: matching.length > args.limit || page.hasMore,
    });
  }
}
