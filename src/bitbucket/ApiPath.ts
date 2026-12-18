import { InvalidArgumentError } from "../errors/InvalidArgumentError.js";
import type { RepoRef } from "../domain/RepoRef.js";

type QueryValue = string | number | boolean | undefined | null | readonly string[];

/**
 * An API path built from typed parts, never from a free-form string.
 *
 * Every segment is percent-encoded on its own, so a value the assistant
 * supplied (a branch, a file path, a pipeline uuid) can never add a segment,
 * a query or a fragment of its own. `.` and `..` are refused outright: they
 * survive encoding unchanged and the URL parser would resolve them, which is
 * the one way an encoded value could still walk to another endpoint.
 *
 * Immutable: each method returns a new path.
 */
export class ApiPath {
  private constructor(
    private readonly segments: readonly string[],
    private readonly params: readonly (readonly [string, string])[],
    private readonly slash: boolean
  ) {}

  public static of(...segments: string[]): ApiPath {
    return new ApiPath([], [], false).segment(...segments);
  }

  /** `/repositories/{workspace}/{slug}/...` */
  public static repo(repo: RepoRef, ...segments: string[]): ApiPath {
    return ApiPath.of("repositories", repo.workspace, repo.slug, ...segments);
  }

  public segment(...segments: string[]): ApiPath {
    for (const value of segments) {
      ApiPath.assertSegment(value);
    }
    return new ApiPath([...this.segments, ...segments], this.params, this.slash);
  }

  /**
   * A repository file path, which keeps its slashes: each part is a segment
   * of its own. Leading, trailing and doubled slashes are ignored.
   */
  public filePath(path: string): ApiPath {
    const parts = path.split("/").filter((part) => part.length > 0);
    return this.segment(...parts);
  }

  /**
   * Undefined, null and empty values are left out, so callers can pass
   * optionals as they are. An array repeats the key, which is how Bitbucket
   * takes several values for one filter (`state=OPEN&state=MERGED`).
   */
  public query(params: Record<string, QueryValue>): ApiPath {
    const added: [string, string][] = [];
    for (const [key, value] of Object.entries(params)) {
      const values = Array.isArray(value) ? value : [value];
      for (const item of values) {
        if (item !== undefined && item !== null && item !== "") {
          added.push([key, String(item)]);
        }
      }
    }
    return new ApiPath(this.segments, [...this.params, ...added], this.slash);
  }

  /** Some Bitbucket endpoints (pipelines, directory listings) want a trailing slash. */
  public trailingSlash(): ApiPath {
    return new ApiPath(this.segments, this.params, true);
  }

  public toString(): string {
    const path = `/${this.segments.map((segment) => encodeURIComponent(segment)).join("/")}${this.slash ? "/" : ""}`;
    if (this.params.length === 0) {
      return path;
    }
    return `${path}?${new URLSearchParams(this.params.map(([key, value]) => [key, value])).toString()}`;
  }

  private static assertSegment(value: string): void {
    if (value.length === 0 || value === "." || value === "..") {
      throw new InvalidArgumentError(`"${value}" is not allowed as part of a path.`);
    }
  }
}
