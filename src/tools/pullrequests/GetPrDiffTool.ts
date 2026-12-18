import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import { DiffReader } from "../../bitbucket/DiffReader.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import type { RepoResolver } from "../../domain/RepoResolver.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly repo?: string;
  readonly pr_id: number;
  readonly paths?: string[];
}

export class GetPrDiffTool extends RepoTool<Args> {
  public readonly name = "get_pr_diff";
  public readonly description =
    "Get a pull request's unified diff, optionally only for some files. Large diffs are cut at BITBUCKET_MAX_DIFF_BYTES; use get_pr_diffstat first and pass paths for big pull requests.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    pr_id: Arguments.prId,
    paths: z
      .array(z.string().min(1))
      .max(100)
      .optional()
      .describe("Only these files. A path ending in / selects everything under that directory."),
  };
  public readonly annotations: ToolHints = { title: "Get pull request diff", ...READ_ONLY_HINTS };

  constructor(
    client: BitbucketReader,
    resolver: RepoResolver,
    private readonly diffs: DiffReader
  ) {
    super(client, resolver);
  }

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const path = ApiPath.repo(repo, "pullrequests", String(args.pr_id), "diff");
    return ToolResponse.text(await this.diffs.read(path, args.paths));
  }
}
