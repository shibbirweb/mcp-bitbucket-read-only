import { InvalidArgumentError } from "../errors/InvalidArgumentError.js";
import { RepoRef } from "./RepoRef.js";

/** One allowlist entry: a single repository, or every repository in a workspace. */
export interface RepoPattern {
  readonly workspace: string;
  /** null means the whole workspace (`workspace/*`). */
  readonly slug: string | null;
}

/**
 * Which repositories the server may read.
 *
 * Empty means unrestricted: the token's own permissions are the only limit.
 * The allowlist is checked before a request is built, so a refused repository
 * is never contacted. It narrows what the token can see; it can never widen
 * it, because Bitbucket still enforces the token's permissions on every call.
 */
export class RepoAllowlist {
  /**
   * `restricted` is separate from the pattern count so that a configured but
   * entirely invalid allowlist fails closed: it allows nothing, rather than
   * collapsing to "no allowlist" and allowing everything.
   */
  constructor(
    private readonly patterns: readonly RepoPattern[] = [],
    private readonly restricted: boolean = patterns.length > 0
  ) {}

  /**
   * Parses one entry: `workspace/slug`, `workspace/*`, or a bitbucket.org URL.
   * Throws InvalidArgumentError, which the config loader turns into a warning.
   */
  public static parsePattern(entry: string): RepoPattern {
    const value = entry.trim().replace(/\/+$/, "");
    const wildcard = /^([^/]+)\/\*$/.exec(value);
    if (wildcard) {
      const workspace = wildcard[1].toLowerCase();
      if (!RepoRef.PART.test(workspace)) {
        throw new InvalidArgumentError(`"${entry}" is not a valid workspace pattern.`);
      }
      return { workspace, slug: null };
    }
    const ref = RepoRef.parse(value);
    if (!ref) {
      throw new InvalidArgumentError(`"${entry}" needs a workspace: use workspace/slug or workspace/*.`);
    }
    return { workspace: ref.workspace, slug: ref.slug };
  }

  public get isRestricted(): boolean {
    return this.restricted;
  }

  public allows(repo: RepoRef): boolean {
    if (!this.isRestricted) {
      return true;
    }
    return this.patterns.some(
      (pattern) => pattern.workspace === repo.workspace && (pattern.slug === null || pattern.slug === repo.slug)
    );
  }

  /** True when at least one entry is in this workspace, or nothing is restricted. */
  public allowsWorkspace(workspace: string): boolean {
    if (!this.isRestricted) {
      return true;
    }
    const ws = workspace.toLowerCase();
    return this.patterns.some((pattern) => pattern.workspace === ws);
  }

  /** The single-repository entries, in configuration order. */
  public explicitRepos(): RepoRef[] {
    return this.patterns
      .filter((pattern) => pattern.slug !== null)
      .map((pattern) => RepoRef.of(pattern.workspace, pattern.slug as string));
  }

  /** Workspaces allowed in full through a `workspace/*` entry. */
  public wildcardWorkspaces(): string[] {
    return this.patterns.filter((pattern) => pattern.slug === null).map((pattern) => pattern.workspace);
  }

  /** Every workspace named by any entry, without duplicates. */
  public workspaces(): string[] {
    return [...new Set(this.patterns.map((pattern) => pattern.workspace))];
  }

  public describe(): string {
    if (!this.isRestricted) {
      return "any repository the credentials can read";
    }
    if (this.patterns.length === 0) {
      return "nothing (every BITBUCKET_REPOS entry was invalid)";
    }
    return this.patterns
      .map((pattern) => `${pattern.workspace}/${pattern.slug ?? "*"}`)
      .join(", ");
  }
}
