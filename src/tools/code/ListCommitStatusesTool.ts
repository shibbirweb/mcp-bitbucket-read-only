import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import { RawFields } from "../../bitbucket/mappers/Raw.js";
import { StatusMapper } from "../../bitbucket/mappers/StatusMapper.js";
import type { RefResolver } from "../../bitbucket/RefResolver.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import type { RepoResolver } from "../../domain/RepoResolver.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly repo?: string;
  readonly commit?: string;
  readonly limit: number;
}

export class ListCommitStatusesTool extends RepoTool<Args> {
  public readonly name = "list_commit_statuses";
  public readonly description =
    "List the build and CI statuses reported on a commit (pipelines and external CI), with state SUCCESSFUL, FAILED, INPROGRESS or STOPPED, newest first.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    commit: z
      .string()
      .min(1)
      .optional()
      .describe("Commit hash, or a branch or tag for its head commit. Defaults to the main branch."),
    limit: Arguments.limit(25),
  };
  public readonly annotations: ToolHints = { title: "List commit statuses", ...READ_ONLY_HINTS };

  constructor(
    client: BitbucketReader,
    resolver: RepoResolver,
    private readonly refs: RefResolver
  ) {
    super(client, resolver);
  }

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const ref = await this.refs.resolve(repo, args.commit);
    const path = ApiPath.repo(repo, "commit", ref.hash, "statuses").query({
      sort: "-updated_on",
      pagelen: Math.min(args.limit, 100),
    });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json({
      ref: ref.name,
      commit: RawFields.shortHash(ref.hash),
      ...ListResult.of(page, StatusMapper.status, "statuses"),
    });
  }
}
