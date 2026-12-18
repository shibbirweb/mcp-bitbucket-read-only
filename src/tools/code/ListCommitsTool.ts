import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RefResolver } from "../../bitbucket/RefResolver.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import type { RepoResolver } from "../../domain/RepoResolver.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";
import { CommitMapper } from "../../bitbucket/mappers/CommitMapper.js";

interface Args {
  readonly repo?: string;
  readonly ref?: string;
  readonly path?: string;
  readonly limit: number;
}

export class ListCommitsTool extends RepoTool<Args> {
  public readonly name = "list_commits";
  public readonly description =
    "List commits reachable from a branch, tag or commit (newest first), optionally only those touching a file or directory.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    ref: Arguments.ref,
    path: z.string().optional().describe("Only commits that change this file or directory."),
    limit: Arguments.limit(30, 500),
  };
  public readonly annotations: ToolHints = { title: "List commits", ...READ_ONLY_HINTS };

  constructor(
    client: BitbucketReader,
    resolver: RepoResolver,
    private readonly refs: RefResolver
  ) {
    super(client, resolver);
  }

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const ref = await this.refs.resolve(repo, args.ref);
    const path = ApiPath.repo(repo, "commits", ref.hash).query({
      path: args.path?.replace(/^\/+/, ""),
      pagelen: Math.min(args.limit, 100),
    });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json({ ref: ref.name, ...ListResult.of(page, CommitMapper.summary, "commits") });
  }
}
