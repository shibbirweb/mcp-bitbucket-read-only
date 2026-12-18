import { ApplicationError } from "./ApplicationError.js";

/**
 * A link or redirect pointed away from the Bitbucket API.
 *
 * Following it would send the credentials to whoever controls that host, so
 * the request stops here instead. The message names the host but never the
 * full URL, which may carry a signed query string.
 */
export class ForeignHostError extends ApplicationError {
  constructor(host: string) {
    super(`Refused to follow a link to ${host}: only the Bitbucket API origin is trusted with credentials.`);
  }
}
