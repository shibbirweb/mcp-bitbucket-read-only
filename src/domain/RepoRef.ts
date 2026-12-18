import { InvalidArgumentError } from "../errors/InvalidArgumentError.js";

/**
 * One Bitbucket repository, identified as `workspace/slug`.
 *
 * Both parts are lowercased: Bitbucket treats them case-insensitively and
 * always reports them in lowercase, so comparing normalised values is what
 * makes an allowlist entry match whatever spelling the assistant used.
 */
export class RepoRef {
  /**
   * Workspace ids and repository slugs are limited to these characters, which
   * is also what keeps either one from smuggling a `/` or `..` into a path.
   */
  public static readonly PART = /^[a-z0-9][a-z0-9._-]*$/;

  private static readonly HTTPS_URL = /^https?:\/\/(?:[^@/]+@)?bitbucket\.org\/([^/]+)\/([^/?#]+)/i;
  private static readonly SSH_URL = /^(?:ssh:\/\/)?git@(?:ssh\.)?bitbucket\.org[:/]([^/]+)\/([^/?#]+)/i;

  private constructor(
    public readonly workspace: string,
    public readonly slug: string
  ) {}

  public static of(workspace: string, slug: string): RepoRef {
    const ws = workspace.trim().toLowerCase();
    const repo = slug.trim().toLowerCase().replace(/\.git$/, "");
    if (!RepoRef.PART.test(ws) || !RepoRef.PART.test(repo) || repo.includes("..")) {
      throw new InvalidArgumentError(
        `"${workspace}/${slug}" is not a valid repository. Use workspace/repo-slug, e.g. atlassian/python-bitbucket.`
      );
    }
    return new RepoRef(ws, repo);
  }

  /**
   * Accepts `workspace/slug`, an https URL (any page inside the repository) or
   * an ssh clone URL, on `bitbucket.org` or `ssh.bitbucket.org`, the SSH host
   * Bitbucket moved Git to (CHANGE-3530). Returns null for a bare slug, which
   * only the resolver can place in a workspace.
   */
  public static parse(input: string): RepoRef | null {
    const value = input.trim().replace(/\/+$/, "");
    const url = RepoRef.HTTPS_URL.exec(value) ?? RepoRef.SSH_URL.exec(value);
    if (url) {
      return RepoRef.of(url[1], url[2]);
    }
    const parts = value.split("/");
    if (parts.length === 2) {
      return RepoRef.of(parts[0], parts[1]);
    }
    if (parts.length === 1) {
      return null;
    }
    throw new InvalidArgumentError(
      `"${input}" is not a valid repository. Use workspace/repo-slug or a bitbucket.org URL.`
    );
  }

  public get fullName(): string {
    return `${this.workspace}/${this.slug}`;
  }

  public get url(): string {
    return `https://bitbucket.org/${this.fullName}`;
  }

  public equals(other: RepoRef): boolean {
    return this.workspace === other.workspace && this.slug === other.slug;
  }
}
