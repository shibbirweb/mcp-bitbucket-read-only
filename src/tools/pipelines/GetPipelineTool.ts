import { z } from "zod";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import { PipelineMapper } from "../../bitbucket/mappers/PipelineMapper.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import type { RepoResolver } from "../../domain/RepoResolver.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { RepoTool } from "../RepoTool.js";
import type { PipelineLocator } from "./PipelineLocator.js";

interface Args {
  readonly repo?: string;
  readonly pipeline: string;
}

export class GetPipelineTool extends RepoTool<Args> {
  public static readonly pipelineArg = z
    .string()
    .min(1)
    .describe("Pipeline build number (as shown in the UI, e.g. 1234) or uuid.");

  public readonly name = "get_pipeline";
  public readonly description = "Get one pipeline run with its steps and each step's status and duration.";
  public readonly inputSchema = { repo: RepoTool.repoArg, pipeline: GetPipelineTool.pipelineArg };
  public readonly annotations: ToolHints = { title: "Get pipeline", ...READ_ONLY_HINTS };

  constructor(
    client: BitbucketReader,
    resolver: RepoResolver,
    private readonly pipelines: PipelineLocator
  ) {
    super(client, resolver);
  }

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const raw = await this.pipelines.find(repo, args.pipeline);
    const steps = await this.pipelines.steps(repo, raw.uuid);
    return ToolResponse.json({ ...PipelineMapper.summary(raw), steps: steps.map(PipelineMapper.step) });
  }
}
