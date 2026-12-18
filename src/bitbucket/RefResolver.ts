import type { RepoRef } from "../domain/RepoRef.js";
import { BitbucketApiError } from "../errors/BitbucketApiError.js";
import { InvalidArgumentError } from "../errors/InvalidArgumentError.js";
import { ApiPath } from "./ApiPath.js";
import type { BitbucketReader } from "./BitbucketReader.js";

export interface ResolvedRef {
  /** What was asked for, or the main branch's name when nothing was. */
  readonly name: string;
  readonly hash: string;
}

interface RawRef {
  readonly name?: string;
  readonly target?: { readonly hash?: string };
}

/**
 * Turns a branch, tag or commit into a full commit hash.
 *
 * Endpoints such as `/src/{commit}/{path}` take a ref inside the path, where a
 * branch named `feature/login` is indistinguishable from the branch `feature`
 * followed by a file path. Resolving to a hash first removes the ambiguity, and
 * the lookup itself goes through a BBQL query string, where a slash means
 * nothing special.
 */
export class RefResolver {
  private static readonly COMMIT_HASH = /^[0-9a-f]{7,40}$/i;

  constructor(private readonly client: BitbucketReader) {}

  public async resolve(repo: RepoRef, ref?: string): Promise<ResolvedRef> {
    const name = ref?.trim() || (await this.mainBranch(repo));

    const branch = await this.findRef(repo, "branches", name);
    if (branch) {
      return { name, hash: branch };
    }
    const tag = await this.findRef(repo, "tags", name);
    if (tag) {
      return { name, hash: tag };
    }
    if (RefResolver.COMMIT_HASH.test(name)) {
      const commit = await this.findCommit(repo, name);
      if (commit) {
        return { name, hash: commit };
      }
    }
    throw new InvalidArgumentError(`No branch, tag or commit named "${name}" in ${repo.fullName}.`);
  }

  private async mainBranch(repo: RepoRef): Promise<string> {
    const raw = await this.client.getJson<{ mainbranch?: { name?: string } }>(ApiPath.repo(repo));
    const name = raw.mainbranch?.name;
    if (!name) {
      throw new InvalidArgumentError(`${repo.fullName} has no main branch (empty repository?). Pass a ref.`);
    }
    return name;
  }

  private async findRef(repo: RepoRef, kind: "branches" | "tags", name: string): Promise<string | null> {
    const path = ApiPath.repo(repo, "refs", kind).query({
      q: `name = ${RefResolver.quote(name)}`,
      pagelen: 1,
    });
    const page = await this.client.getJson<{ values?: RawRef[] }>(path);
    const match = (page.values ?? []).find((value) => value.name === name);
    return match?.target?.hash ?? null;
  }

  private async findCommit(repo: RepoRef, hash: string): Promise<string | null> {
    try {
      const commit = await this.client.getJson<{ hash?: string }>(ApiPath.repo(repo, "commit", hash));
      return commit.hash ?? null;
    } catch (error) {
      if (error instanceof BitbucketApiError && error.status === 404) {
        return null;
      }
      throw error;
    }
  }

  /** A BBQL string literal. Git allows quotes and backslashes in ref names. */
  public static quote(value: string): string {
    return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  }
}
