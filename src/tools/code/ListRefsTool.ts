import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import { RefMapper } from "../../bitbucket/mappers/RefMapper.js";
import { RefResolver } from "../../bitbucket/RefResolver.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";

export interface ListRefsArgs {
  readonly repo?: string;
  readonly name_contains?: string;
  readonly limit: number;
}

/** Branches and tags are the same shape under different paths; this is the shared half. */
export abstract class ListRefsTool extends RepoTool<ListRefsArgs> {
  protected abstract readonly kind: "branches" | "tags";

  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    name_contains: z.string().optional().describe("Only names containing this text."),
    limit: Arguments.limit(50, 500),
  };

  protected async read(repo: RepoRef, args: ListRefsArgs): Promise<ToolResult> {
    const filter = args.name_contains?.trim();
    const path = ApiPath.repo(repo, "refs", this.kind).query({
      q: filter ? `name ~ ${RefResolver.quote(filter)}` : undefined,
      sort: "-target.date",
      pagelen: Math.min(args.limit, 100),
    });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json(ListResult.of(page, RefMapper.summary, this.kind));
  }
}
