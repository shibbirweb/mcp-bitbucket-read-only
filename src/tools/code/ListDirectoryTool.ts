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

interface Args {
  readonly repo?: string;
  readonly path?: string;
  readonly ref?: string;
  readonly limit: number;
}

export class ListDirectoryTool extends RepoTool<Args> {
  public readonly name = "list_directory";
  public readonly description =
    "List the files and directories in a repository directory (the root by default) at a branch, tag or commit.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    path: z.string().optional().describe("Directory from the repository root. Omit for the root."),
    ref: Arguments.ref,
    limit: Arguments.limit(200, 2000),
  };
  public readonly annotations: ToolHints = { title: "List directory", ...READ_ONLY_HINTS };

  constructor(
    client: BitbucketReader,
    resolver: RepoResolver,
    private readonly refs: RefResolver
  ) {
    super(client, resolver);
  }

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const ref = await this.refs.resolve(repo, args.ref);
    const path = ApiPath.repo(repo, "src", ref.hash)
      .filePath(args.path ?? "")
      .trailingSlash()
      .query({ pagelen: 100 });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json({
      ref: ref.name,
      commit: ref.hash,
      ...ListResult.of(page, ListDirectoryTool.entry, "entries"),
    });
  }

  private static entry(raw: Raw): Record<string, unknown> {
    const directory = raw.type === "commit_directory";
    return {
      path: raw.path ?? null,
      type: directory ? "directory" : raw.type === "commit_link" ? "submodule" : "file",
      size: directory ? undefined : raw.size ?? null,
    };
  }
}
