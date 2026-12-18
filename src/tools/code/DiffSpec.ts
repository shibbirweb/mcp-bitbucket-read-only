import { z } from "zod";
import type { RefResolver } from "../../bitbucket/RefResolver.js";
import type { RepoRef } from "../../domain/RepoRef.js";

export interface DiffSpecArgs {
  readonly repo?: string;
  readonly source: string;
  readonly destination?: string;
}

/**
 * The `{spec}` of Bitbucket's /diff and /diffstat endpoints.
 *
 * One commit means that commit against its first parent. Two, written
 * `source..destination`, means what source adds relative to its merge base
 * with destination: the same view a pull request from source into
 * destination shows. Both sides are resolved to hashes first, because a
 * branch name with a slash would otherwise be split into path segments.
 */
export class DiffSpec {
  public static readonly schema = {
    source: z.string().min(1).describe("The changed side: a commit, branch or tag."),
    destination: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Compare against this branch, tag or commit, like a pull request from source into destination. Omit to diff source against its parent."
      ),
  };

  constructor(private readonly refs: RefResolver) {}

  public async resolve(repo: RepoRef, args: DiffSpecArgs): Promise<{ spec: string; label: string }> {
    const source = await this.refs.resolve(repo, args.source);
    if (!args.destination) {
      return { spec: source.hash, label: `${source.name} (${source.hash.slice(0, 12)}) against its parent` };
    }
    const destination = await this.refs.resolve(repo, args.destination);
    return {
      spec: `${source.hash}..${destination.hash}`,
      label: `${source.name} (${source.hash.slice(0, 12)}) against ${destination.name} (${destination.hash.slice(0, 12)})`,
    };
  }
}
