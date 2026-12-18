import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import { RepositoryMapper } from "../../bitbucket/mappers/RepositoryMapper.js";
import { RefResolver } from "../../bitbucket/RefResolver.js";
import type { RepoAllowlist } from "../../domain/RepoAllowlist.js";
import { RepoRef } from "../../domain/RepoRef.js";
import { InvalidArgumentError } from "../../errors/InvalidArgumentError.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { BaseTool, READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";

interface Args {
  readonly workspace?: string;
  readonly query?: string;
  readonly limit: number;
}

/**
 * Asks each workspace once. With an allowlist those are the allowed
 * workspaces, narrowed to the listed slugs in the query itself so a large
 * workspace is not paged through only to be filtered. Without one they are
 * the workspaces the credentials belong to, since Bitbucket removed the
 * cross-workspace repository list (CHANGE-2770).
 */
export class ListReposTool extends BaseTool<Args> {
  private static readonly MAX_WORKSPACES = 100;

  public readonly name = "list_repos";
  public readonly description =
    "List repositories this server can read: the allowlist when one is configured, otherwise the repositories in the workspaces the credentials can access (optionally in one workspace).";
  public readonly inputSchema = {
    workspace: z.string().optional().describe("Only this workspace."),
    query: Arguments.query,
    limit: Arguments.limit(50, 200),
  };
  public readonly annotations: ToolHints = { title: "List repositories", ...READ_ONLY_HINTS };

  constructor(
    private readonly client: BitbucketReader,
    private readonly allowlist: RepoAllowlist
  ) {
    super();
  }

  protected async execute(args: Args): Promise<ToolResult> {
    const workspace = args.workspace?.trim().toLowerCase();
    if (workspace !== undefined && !RepoRef.PART.test(workspace)) {
      throw new InvalidArgumentError(`"${args.workspace}" is not a valid workspace id.`);
    }

    const repositories: Record<string, unknown>[] = [];
    let hasMore = false;
    for (const ws of await this.workspaces(workspace)) {
      const remaining = args.limit - repositories.length;
      if (remaining <= 0) {
        hasMore = true;
        break;
      }
      const page = await this.client.getPages<Raw>(
        this.paged(ApiPath.of("repositories", ws), this.workspaceQuery(ws, args.query), remaining),
        remaining
      );
      repositories.push(...page.values.map(RepositoryMapper.summary));
      hasMore = hasMore || page.hasMore;
    }
    return ToolResponse.json({
      allowlist: this.allowlist.describe(),
      repositories,
      count: repositories.length,
      has_more: hasMore,
    });
  }

  private async workspaces(requested: string | undefined): Promise<string[]> {
    if (this.allowlist.isRestricted) {
      return this.allowlist.workspaces().filter((ws) => requested === undefined || ws === requested);
    }
    if (requested !== undefined) {
      return [requested];
    }
    const page = await this.client.getPages<{ workspace?: { slug?: string } }>(
      ApiPath.of("user", "workspaces").query({ sort: "slug", pagelen: 100 }),
      ListReposTool.MAX_WORKSPACES
    );
    return page.values
      .map((access) => access.workspace?.slug?.toLowerCase())
      .filter((slug): slug is string => slug !== undefined && RepoRef.PART.test(slug));
  }

  private paged(path: ApiPath, query: string | undefined, limit: number): ApiPath {
    return path.query({ q: query, sort: "-updated_on", pagelen: Math.min(limit, 100) });
  }

  /** The listed slugs as a BBQL clause, unless there is no allowlist or the whole workspace is allowed. */
  private workspaceQuery(workspace: string, query: string | undefined): string | undefined {
    if (!this.allowlist.isRestricted || this.allowlist.wildcardWorkspaces().includes(workspace)) {
      return query;
    }
    const slugs = this.allowlist
      .explicitRepos()
      .filter((repo) => repo.workspace === workspace)
      .map((repo) => `slug = ${RefResolver.quote(repo.slug)}`)
      .join(" OR ");
    return query ? `(${slugs}) AND (${query})` : slugs;
  }
}
