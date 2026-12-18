import { z } from "zod";
import type { BitbucketReader, CodeSearchFilter } from "../../bitbucket/BitbucketReader.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import { SearchMapper } from "../../bitbucket/mappers/SearchMapper.js";
import type { RepoAllowlist } from "../../domain/RepoAllowlist.js";
import { RepoRef } from "../../domain/RepoRef.js";
import type { RepoResolver } from "../../domain/RepoResolver.js";
import { InvalidArgumentError } from "../../errors/InvalidArgumentError.js";
import { RepoNotAllowedError } from "../../errors/RepoNotAllowedError.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { BaseTool, READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly search: string;
  readonly repo?: string;
  readonly workspace?: string;
  readonly language?: string;
  readonly extension?: string;
  readonly path?: string;
  readonly limit: number;
}

/**
 * Workspace code search, on Bitbucket's `codesearch` API.
 *
 * Bitbucket searches a whole workspace and the default branch of each
 * repository. With an allowlist the search is narrowed to the listed
 * repositories in the request itself, and the results are filtered again
 * here, so a match in a repository outside the allowlist is dropped rather
 * than shown, even if the request filter missed it.
 */
export class SearchCodeTool extends BaseTool<Args> {
  public readonly name = "search_code";
  public readonly description =
    "Search code on the default branch across a workspace or in one repository, optionally by language, file extension or path. Returns the matched lines with the match marked.";
  public readonly inputSchema = {
    search: z.string().min(1).max(1024).describe('Text to find, e.g. "createUser".'),
    repo: RepoTool.repoArg.describe("Only this repository (workspace/slug)."),
    workspace: z.string().optional().describe("Workspace to search when repo is not given."),
    language: z.string().min(1).optional().describe('Only this language, e.g. "php" or "typescript".'),
    extension: z.string().min(1).optional().describe('Only this file extension without the dot, e.g. "vue".'),
    path: z
      .string()
      .min(1)
      .optional()
      .describe('Only matching paths. "src/main" matches those folders in order; "*/routes/*.php" is a whole-path pattern.'),
    limit: Arguments.limit(20, 100),
  };
  public readonly annotations: ToolHints = { title: "Search code", ...READ_ONLY_HINTS };

  constructor(
    private readonly client: BitbucketReader,
    private readonly resolver: RepoResolver,
    private readonly allowlist: RepoAllowlist
  ) {
    super();
  }

  protected async execute(args: Args): Promise<ToolResult> {
    const repo = args.repo ? this.resolver.resolve(args.repo) : null;
    const workspace = repo?.workspace ?? this.workspace(args.workspace);

    const response = await this.client.searchCode<Raw>(workspace, {
      searchTerm: args.search,
      filters: this.filters(workspace, repo, args),
      maxResults: args.limit,
    });

    const names = SearchMapper.repositoryNames(response);
    const files: Raw[] = response.matched_files ?? [];
    const visible = files.filter((file) => this.visible(SearchMapper.repository(file, names)));
    return ToolResponse.json({
      workspace,
      results: visible.map((file) => SearchMapper.result(file, names)),
      count: visible.length,
      approximate_total: response.metadata?.total_count ?? null,
      hidden_by_allowlist: files.length - visible.length,
      has_more: response.pagination?.has_more === true,
    });
  }

  private filters(workspace: string, repo: RepoRef | null, args: Args): CodeSearchFilter | undefined {
    const filters: CodeSearchFilter[] = [];
    const repositories = this.repositoryFilter(workspace, repo);
    if (repositories) {
      filters.push(repositories);
    }
    if (args.language) {
      filters.push({ attribute: "language", eq: args.language });
    }
    if (args.extension) {
      filters.push({ attribute: "extension", eq: args.extension.replace(/^\./, "") });
    }
    if (args.path) {
      filters.push(/[*?]/.test(args.path) ? { attribute: "path", wildcard: args.path } : { attribute: "path", eq: args.path });
    }
    if (filters.length === 0) {
      return undefined;
    }
    return filters.length === 1 ? filters[0] : { and: filters };
  }

  /** One repository, the allowlisted ones of this workspace, or none when the whole workspace is allowed. */
  private repositoryFilter(workspace: string, repo: RepoRef | null): CodeSearchFilter | undefined {
    if (repo) {
      return { attribute: "repository", eq: repo.slug };
    }
    if (!this.allowlist.isRestricted || this.allowlist.wildcardWorkspaces().includes(workspace)) {
      return undefined;
    }
    const slugs = this.allowlist
      .explicitRepos()
      .filter((allowed) => allowed.workspace === workspace)
      .map((allowed): CodeSearchFilter => ({ attribute: "repository", eq: allowed.slug }));
    if (slugs.length === 0) {
      return undefined;
    }
    return slugs.length === 1 ? slugs[0] : { or: slugs };
  }

  private workspace(requested?: string): string {
    const value = requested?.trim().toLowerCase();
    if (value) {
      if (!RepoRef.PART.test(value)) {
        throw new InvalidArgumentError(`"${requested}" is not a valid workspace id.`);
      }
      if (!this.allowlist.allowsWorkspace(value)) {
        throw new RepoNotAllowedError(`${value}/*`, this.allowlist.describe());
      }
      return value;
    }
    const workspaces = this.allowlist.workspaces();
    if (workspaces.length === 1) {
      return workspaces[0];
    }
    throw new InvalidArgumentError("Pass workspace or repo to say where to search.");
  }

  private visible(name: string | null): boolean {
    if (!this.allowlist.isRestricted) {
      return true;
    }
    if (!name) {
      return false;
    }
    try {
      const ref = RepoRef.parse(name);
      return ref !== null && this.allowlist.allows(ref);
    } catch {
      return false;
    }
  }
}
