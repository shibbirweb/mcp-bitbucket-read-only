import { ApiPath } from "../../bitbucket/ApiPath.js";
import { RawFields, type Raw } from "../../bitbucket/mappers/Raw.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly repo?: string;
}

/**
 * The effective list: repository and project default reviewers together,
 * which is who Bitbucket adds to a new pull request.
 */
export class ListDefaultReviewersTool extends RepoTool<Args> {
  private static readonly LIMIT = 200;

  public readonly name = "list_default_reviewers";
  public readonly description =
    "List the default reviewers Bitbucket adds to new pull requests in a repository, from the repository and its project.";
  public readonly inputSchema = { repo: RepoTool.repoArg };
  public readonly annotations: ToolHints = { title: "List default reviewers", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef): Promise<ToolResult> {
    const page = await this.client.getPages<Raw>(
      ApiPath.repo(repo, "effective-default-reviewers").query({ pagelen: 100 }),
      ListDefaultReviewersTool.LIMIT
    );
    const reviewer = (raw: Raw) => ({
      user: RawFields.user(raw.user),
      nickname: raw.user?.nickname ?? null,
      from: raw.reviewer_type ?? null,
    });
    return ToolResponse.json(ListResult.of(page, reviewer, "reviewers"));
  }
}
