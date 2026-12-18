import { InvalidArgumentError } from "../errors/InvalidArgumentError.js";
import { RepoNotAllowedError } from "../errors/RepoNotAllowedError.js";
import type { RepoAllowlist } from "./RepoAllowlist.js";
import { RepoRef } from "./RepoRef.js";

/**
 * Turns the `repo` argument a tool received into an allowed RepoRef.
 *
 * Shortcuts exist only where they cannot be ambiguous: no argument when the
 * allowlist names exactly one repository, and a bare slug when every entry is
 * in one workspace. Anything else must say `workspace/slug`, so a guess never
 * lands on the wrong repository.
 */
export class RepoResolver {
  constructor(private readonly allowlist: RepoAllowlist) {}

  public resolve(input?: string): RepoRef {
    const value = input?.trim() ?? "";
    if (value === "") {
      return this.resolveOmitted();
    }

    const parsed = RepoRef.parse(value) ?? this.placeBareSlug(value);
    if (!this.allowlist.allows(parsed)) {
      throw new RepoNotAllowedError(parsed.fullName, this.allowlist.describe());
    }
    return parsed;
  }

  private resolveOmitted(): RepoRef {
    const explicit = this.allowlist.explicitRepos();
    if (explicit.length === 1 && this.allowlist.wildcardWorkspaces().length === 0) {
      return explicit[0];
    }
    if (!this.allowlist.isRestricted) {
      throw new InvalidArgumentError("Specify 'repo' as workspace/slug, e.g. myteam/backend.");
    }
    throw new InvalidArgumentError(`Specify 'repo'. Allowed: ${this.allowlist.describe()}`);
  }

  private placeBareSlug(slug: string): RepoRef {
    const workspaces = this.allowlist.workspaces();
    if (workspaces.length === 1) {
      return RepoRef.of(workspaces[0], slug);
    }
    throw new InvalidArgumentError(
      `"${slug}" has no workspace. Use workspace/slug${
        this.allowlist.isRestricted ? `; allowed: ${this.allowlist.describe()}` : ""
      }.`
    );
  }
}
