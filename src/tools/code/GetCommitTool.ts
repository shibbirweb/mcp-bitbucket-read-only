import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RefResolver } from "../../bitbucket/RefResolver.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import type { RepoResolver } from "../../domain/RepoResolver.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { RepoTool } from "../RepoTool.js";
import { CommitMapper } from "../../bitbucket/mappers/CommitMapper.js";
import { DiffstatMapper } from "../../bitbucket/mappers/DiffstatMapper.js";

interface Args {
  readonly repo?: string;
  readonly commit: string;
}

export class GetCommitTool extends RepoTool<Args> {
  public static readonly FILE_LIMIT = 200;

  public readonly name = "get_commit";
  public readonly description =
    "Get one commit: full message, author, parents and the files it changed with line counts. Use get_diff for its patch.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    commit: z.string().min(1).describe("Commit hash (full or abbreviated), or a branch or tag for its head commit."),
  };
  public readonly annotations: ToolHints = { title: "Get commit", ...READ_ONLY_HINTS };

  constructor(
    client: BitbucketReader,
    resolver: RepoResolver,
    private readonly refs: RefResolver
  ) {
    super(client, resolver);
  }

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const ref = await this.refs.resolve(repo, args.commit);
    const raw = await this.client.getJson<Raw>(ApiPath.repo(repo, "commit", ref.hash));
    const files = await this.client.getPages<Raw>(
      ApiPath.repo(repo, "diffstat", ref.hash).query({ pagelen: 100 }),
      GetCommitTool.FILE_LIMIT
    );
    return ToolResponse.json({
      ...CommitMapper.detail(raw),
      files: files.values.map(DiffstatMapper.file),
      files_has_more: files.hasMore,
    });
  }
}
