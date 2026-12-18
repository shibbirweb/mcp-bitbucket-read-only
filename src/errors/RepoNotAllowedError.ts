import { ApplicationError } from "./ApplicationError.js";

/**
 * Raised before any request is sent, so a repository outside the allowlist is
 * never contacted at all rather than contacted and then hidden.
 */
export class RepoNotAllowedError extends ApplicationError {
  constructor(fullName: string, allowed: string) {
    super(`Repository "${fullName}" is not in the allowlist (BITBUCKET_REPOS). Allowed: ${allowed}`);
  }
}
