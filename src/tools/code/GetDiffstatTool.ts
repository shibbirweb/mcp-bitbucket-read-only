import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import type { RepoResolver } from "../../domain/RepoResolver.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";
import { DiffstatMapper } from "../../bitbucket/mappers/DiffstatMapper.js";
import { DiffSpec, type DiffSpecArgs } from "./DiffSpec.js";

interface Args extends DiffSpecArgs {
  readonly limit: number;
}

export class GetDiffstatTool extends RepoTool<Args> {
  public readonly name = "get_diffstat";
  public readonly description =
    "List the files changed between two refs (or by one commit), with lines added and removed. Use before get_diff on large comparisons.";
  public readonly inputSchema = { repo: RepoTool.repoArg, ...DiffSpec.schema, limit: Arguments.limit(500, 2000) };
  public readonly annotations: ToolHints = { title: "Get diffstat", ...READ_ONLY_HINTS };

  constructor(
    client: BitbucketReader,
    resolver: RepoResolver,
    private readonly specs: DiffSpec
  ) {
    super(client, resolver);
  }

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const { spec, label } = await this.specs.resolve(repo, args);
    const path = ApiPath.repo(repo, "diffstat", spec).query({ pagelen: Math.min(args.limit, 500) });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json({ compared: label, ...ListResult.of(page, DiffstatMapper.file, "files") });
  }
}
