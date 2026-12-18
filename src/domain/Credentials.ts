/**
 * How requests authenticate, without ever exposing the secret.
 *
 * `describe()` is the only form that is logged or shown, and it never includes
 * the token. The header value is read by the HTTP client and nothing else.
 */
export interface Credentials {
  /** The Authorization header value, or null to send the request anonymously. */
  authorizationHeader(): string | null;
  describe(): string;
}

/** An Atlassian API token, sent as Basic auth with the account's email. */
export class ApiTokenCredentials implements Credentials {
  private readonly header: string;

  constructor(
    private readonly email: string,
    token: string
  ) {
    this.header = `Basic ${Buffer.from(`${email}:${token}`).toString("base64")}`;
  }

  public authorizationHeader(): string {
    return this.header;
  }

  public describe(): string {
    return `API token for ${this.email}`;
  }
}

/** A repository, project or workspace access token, sent as a Bearer token. */
export class AccessTokenCredentials implements Credentials {
  private readonly header: string;

  constructor(token: string) {
    this.header = `Bearer ${token}`;
  }

  public authorizationHeader(): string {
    return this.header;
  }

  public describe(): string {
    return "access token (Bearer)";
  }
}

/** No credentials: Bitbucket serves public repositories to anonymous callers. */
export class AnonymousCredentials implements Credentials {
  public authorizationHeader(): null {
    return null;
  }

  public describe(): string {
    return "anonymous (public repositories only)";
  }
}
