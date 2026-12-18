import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListResult } from "../ListResult.js";
import { RepoTool } from "../RepoTool.js";
import { PullRequestMapper } from "../../bitbucket/mappers/PullRequestMapper.js";

const STATES = ["OPEN", "MERGED", "DECLINED", "SUPERSEDED"] as const;

interface Args {
  readonly repo?: string;
  readonly state: (typeof STATES)[number] | "ALL";
  readonly query?: string;
  readonly limit: number;
}

export class ListPullRequestsTool extends RepoTool<Args> {
  public readonly name = "list_pull_requests";
  public readonly description = "List pull requests in a repository, most recently updated first.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    state: z.enum([...STATES, "ALL"]).default("OPEN").describe("Which pull requests (default OPEN)."),
    query: Arguments.query,
    limit: Arguments.limit(25),
  };
  public readonly annotations: ToolHints = { title: "List pull requests", ...READ_ONLY_HINTS };

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const path = ApiPath.repo(repo, "pullrequests").query({
      state: args.state === "ALL" ? STATES : args.state,
      q: args.query,
      sort: "-updated_on",
      pagelen: Math.min(args.limit, 50),
    });
    const page = await this.client.getPages<Raw>(path, args.limit);
    return ToolResponse.json(ListResult.of(page, PullRequestMapper.summary, "pull_requests"));
  }
}
