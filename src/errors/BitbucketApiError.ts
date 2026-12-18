import { ApplicationError } from "./ApplicationError.js";

/**
 * A non-success answer from Bitbucket, worded as what to do about it.
 *
 * Built from the status code and Bitbucket's own error message only. The
 * request headers are never part of it, so credentials cannot leak through an
 * error, and the response body is cut short so an HTML error page cannot flood
 * the conversation.
 */
export class BitbucketApiError extends ApplicationError {
  private static readonly MAX_DETAIL = 500;

  constructor(
    public readonly status: number,
    detail: string
  ) {
    super(BitbucketApiError.describe(status, detail));
  }

  private static describe(status: number, detail: string): string {
    const trimmed = detail.trim().slice(0, BitbucketApiError.MAX_DETAIL);
    const suffix = trimmed.length > 0 ? ` Bitbucket said: ${trimmed}` : "";
    switch (status) {
      case 401:
        return (
          "Bitbucket rejected the credentials (401). Check BITBUCKET_EMAIL and BITBUCKET_API_TOKEN: " +
          "an API token is used with your Atlassian account email, not your username." +
          suffix
        );
      case 403:
        return `Bitbucket refused access (403). The token may lack the read scope this call needs, or the account has no access.${suffix}`;
      case 404:
        return `Not found (404). Check the repository, id, ref or path; private repositories also answer 404 without access.${suffix}`;
      case 429:
        return `Bitbucket rate limit reached (429). Wait a little and try again.${suffix}`;
      default:
        return `Bitbucket API error ${status}.${suffix}`;
    }
  }
}
