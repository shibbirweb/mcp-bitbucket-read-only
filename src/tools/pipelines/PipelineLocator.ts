import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import { BitbucketApiError } from "../../errors/BitbucketApiError.js";
import { InvalidArgumentError } from "../../errors/InvalidArgumentError.js";

/**
 * Finds a pipeline by uuid or by build number.
 *
 * People refer to pipelines by the build number they see in the UI (#1234),
 * but the API is keyed by uuid. A number is tried directly first and, if
 * Bitbucket does not accept it there, looked up among recent pipelines.
 */
export class PipelineLocator {
  private static readonly UUID = /^\{?[0-9a-f-]{36}\}?$/i;
  private static readonly SEARCH_LIMIT = 500;

  constructor(private readonly client: BitbucketReader) {}

  public static braced(uuid: string): string {
    const bare = uuid.replace(/^\{|\}$/g, "");
    return `{${bare}}`;
  }

  public async find(repo: RepoRef, pipeline: string): Promise<Raw> {
    const value = pipeline.trim().replace(/^#/, "");
    if (PipelineLocator.UUID.test(value)) {
      return this.client.getJson<Raw>(ApiPath.repo(repo, "pipelines", PipelineLocator.braced(value)));
    }
    if (!/^\d+$/.test(value)) {
      throw new InvalidArgumentError(`"${pipeline}" is neither a pipeline uuid nor a build number.`);
    }

    try {
      return await this.client.getJson<Raw>(ApiPath.repo(repo, "pipelines", value));
    } catch (error) {
      if (!(error instanceof BitbucketApiError) || (error.status !== 404 && error.status !== 400)) {
        throw error;
      }
    }

    const page = await this.client.getPages<Raw>(
      ApiPath.repo(repo, "pipelines").trailingSlash().query({ sort: "-created_on", pagelen: 100 }),
      PipelineLocator.SEARCH_LIMIT
    );
    const match = page.values.find((raw) => String(raw.build_number) === value);
    if (!match) {
      throw new InvalidArgumentError(`No pipeline #${value} among the most recent ${page.values.length} in ${repo.fullName}.`);
    }
    return match;
  }

  public async steps(repo: RepoRef, uuid: string): Promise<Raw[]> {
    const page = await this.client.getPages<Raw>(
      ApiPath.repo(repo, "pipelines", PipelineLocator.braced(uuid), "steps").trailingSlash().query({ pagelen: 100 }),
      100
    );
    return page.values;
  }
}
