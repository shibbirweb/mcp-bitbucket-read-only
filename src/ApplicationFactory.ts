import { DiffReader } from "./bitbucket/DiffReader.js";
import { HttpBitbucketClient, type FetchFunction } from "./bitbucket/HttpBitbucketClient.js";
import { RefResolver } from "./bitbucket/RefResolver.js";
import type { AppConfig, ConfigurationLoader } from "./config/AppConfig.js";
import { EnvironmentConfigLoader } from "./config/EnvironmentConfigLoader.js";
import { PackageVersionLoader } from "./config/PackageVersionLoader.js";
import { RepoResolver } from "./domain/RepoResolver.js";
import { McpBitbucketServer } from "./server/McpBitbucketServer.js";
import type { BaseTool } from "./tools/BaseTool.js";
import { DiffSpec } from "./tools/code/DiffSpec.js";
import { GetCommitTool } from "./tools/code/GetCommitTool.js";
import { GetDiffstatTool } from "./tools/code/GetDiffstatTool.js";
import { GetDiffTool } from "./tools/code/GetDiffTool.js";
import { ListBranchesTool } from "./tools/code/ListBranchesTool.js";
import { ListCommitsTool } from "./tools/code/ListCommitsTool.js";
import { ListDirectoryTool } from "./tools/code/ListDirectoryTool.js";
import { ListTagsTool } from "./tools/code/ListTagsTool.js";
import { ReadFileTool } from "./tools/code/ReadFileTool.js";
import { ListCommitStatusesTool } from "./tools/code/ListCommitStatusesTool.js";
import { ListDeploymentsTool } from "./tools/deployments/ListDeploymentsTool.js";
import { ListEnvironmentsTool } from "./tools/deployments/ListEnvironmentsTool.js";
import { ListDefaultReviewersTool } from "./tools/pullrequests/ListDefaultReviewersTool.js";
import { ListPrStatusesTool } from "./tools/pullrequests/ListPrStatusesTool.js";
import { SearchCodeTool } from "./tools/search/SearchCodeTool.js";
import { GetPipelineStepLogTool } from "./tools/pipelines/GetPipelineStepLogTool.js";
import { GetPipelineTool } from "./tools/pipelines/GetPipelineTool.js";
import { ListPipelinesTool } from "./tools/pipelines/ListPipelinesTool.js";
import { PipelineLocator } from "./tools/pipelines/PipelineLocator.js";
import { GetPrDiffstatTool } from "./tools/pullrequests/GetPrDiffstatTool.js";
import { GetPrMergeabilityTool } from "./tools/pullrequests/GetPrMergeabilityTool.js";
import { GetPrDiffTool } from "./tools/pullrequests/GetPrDiffTool.js";
import { GetPullRequestTool } from "./tools/pullrequests/GetPullRequestTool.js";
import { ListPrActivityTool } from "./tools/pullrequests/ListPrActivityTool.js";
import { ListPrCommentsTool } from "./tools/pullrequests/ListPrCommentsTool.js";
import { ListPrCommitsTool } from "./tools/pullrequests/ListPrCommitsTool.js";
import { ListPrTasksTool } from "./tools/pullrequests/ListPrTasksTool.js";
import { ListPullRequestsTool } from "./tools/pullrequests/ListPullRequestsTool.js";
import { GetRepoTool } from "./tools/repos/GetRepoTool.js";
import { ListReposTool } from "./tools/repos/ListReposTool.js";

/**
 * The composition root: the one place that knows how every part fits.
 *
 * Every other class takes its collaborators through its constructor, which is
 * why each can be tested with fakes and without the environment.
 */
export class ApplicationFactory {
  constructor(
    private readonly configLoader: ConfigurationLoader = new EnvironmentConfigLoader(),
    private readonly logger: (message: string) => void = (message) => console.error(`[mcp-bitbucket-ro] ${message}`),
    private readonly versionLoader: PackageVersionLoader = new PackageVersionLoader(),
    private readonly fetchFunction?: FetchFunction
  ) {}

  public create(): McpBitbucketServer {
    const config = this.configLoader.load();
    const version = this.versionLoader.load();

    // Collected by the loader and reported here, so loading stays pure while
    // the operator still sees every problem.
    for (const warning of config.warnings) {
      this.logger(warning);
    }
    this.logger(`auth: ${config.credentials.describe()} | repos: ${config.allowlist.describe()}`);

    return new McpBitbucketServer(this.createTools(config, version), this.logger, version);
  }

  public createTools(config: AppConfig, version: string): BaseTool<never>[] {
    const client = new HttpBitbucketClient(
      config.apiBaseUrl,
      config.credentials,
      config.limits,
      `mcp-bitbucket-read-only/${version}`,
      this.fetchFunction
    );
    const repos = new RepoResolver(config.allowlist);
    const refs = new RefResolver(client);
    const diffs = new DiffReader(client, config.limits);
    const specs = new DiffSpec(refs);
    const pipelines = new PipelineLocator(client);

    const tools = [
      new ListReposTool(client, config.allowlist),
      new GetRepoTool(client, repos),

      new ListPullRequestsTool(client, repos),
      new GetPullRequestTool(client, repos),
      new ListPrCommentsTool(client, repos),
      new ListPrActivityTool(client, repos),
      new ListPrTasksTool(client, repos),
      new ListPrCommitsTool(client, repos),
      new GetPrDiffstatTool(client, repos),
      new GetPrDiffTool(client, repos, diffs),
      new GetPrMergeabilityTool(client, repos),
      new ListPrStatusesTool(client, repos),
      new ListDefaultReviewersTool(client, repos),

      new ListBranchesTool(client, repos),
      new ListTagsTool(client, repos),
      new ListCommitsTool(client, repos, refs),
      new GetCommitTool(client, repos, refs),
      new GetDiffTool(client, repos, specs, diffs),
      new GetDiffstatTool(client, repos, specs),
      new ReadFileTool(client, repos, refs, config.limits),
      new ListDirectoryTool(client, repos, refs),
      new ListCommitStatusesTool(client, repos, refs),

      new ListPipelinesTool(client, repos),
      new GetPipelineTool(client, repos, pipelines),
      new GetPipelineStepLogTool(client, repos, pipelines, config.limits),

      new ListEnvironmentsTool(client, repos),
      new ListDeploymentsTool(client, repos),

      new SearchCodeTool(client, repos, config.allowlist),
    ];

    // Each tool is typed by its own arguments; the server only registers them.
    return tools as unknown as BaseTool<never>[];
  }
}
