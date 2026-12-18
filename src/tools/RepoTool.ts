import { z } from "zod";
import type { BitbucketReader } from "../bitbucket/BitbucketReader.js";
import type { RepoRef } from "../domain/RepoRef.js";
import type { RepoResolver } from "../domain/RepoResolver.js";
import type { ToolResult } from "../types/tool.types.js";
import { BaseTool } from "./BaseTool.js";

export interface RepoArgs {
  readonly repo?: string;
}

/**
 * Base for every tool that reads one repository.
 *
 * Resolving and allowlist-checking the repository happens here, before the
 * subclass runs, so no tool can forget it and no request for a refused
 * repository is ever built.
 */
export abstract class RepoTool<TArgs extends RepoArgs> extends BaseTool<TArgs> {
  public static readonly repoArg = z
    .string()
    .optional()
    .describe(
      "Repository as workspace/slug or a bitbucket.org URL. A bare slug works when the allowlist has one workspace; may be omitted when it names exactly one repository."
    );

  constructor(
    protected readonly client: BitbucketReader,
    private readonly resolver: RepoResolver
  ) {
    super();
  }

  protected async execute(args: TArgs): Promise<ToolResult> {
    return this.read(this.resolver.resolve(args.repo), args);
  }

  protected abstract read(repo: RepoRef, args: TArgs): Promise<ToolResult>;
}
