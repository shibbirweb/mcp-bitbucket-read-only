import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import type { RepoResolver } from "../../domain/RepoResolver.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { RepoTool } from "../RepoTool.js";
import type { DiffReader } from "../../bitbucket/DiffReader.js";
import { DiffSpec, type DiffSpecArgs } from "./DiffSpec.js";

interface Args extends DiffSpecArgs {
  readonly paths?: string[];
}

export class GetDiffTool extends RepoTool<Args> {
  public readonly name = "get_diff";
  public readonly description =
    "Get a unified diff: one commit against its parent, or source against destination (as a pull request would show it). Optionally only some files.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    ...DiffSpec.schema,
    paths: z
      .array(z.string().min(1))
      .max(100)
      .optional()
      .describe("Only these files. A path ending in / selects everything under that directory."),
  };
  public readonly annotations: ToolHints = { title: "Get diff", ...READ_ONLY_HINTS };

  constructor(
    client: BitbucketReader,
    resolver: RepoResolver,
    private readonly specs: DiffSpec,
    private readonly diffs: DiffReader
  ) {
    super(client, resolver);
  }

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const { spec, label } = await this.specs.resolve(repo, args);
    const diff = await this.diffs.read(ApiPath.repo(repo, "diff", spec), args.paths);
    return ToolResponse.text(`Diff of ${label}\n\n${diff}`);
  }
}
