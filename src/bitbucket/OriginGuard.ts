/**
 * Decides which URLs may receive the credentials.
 *
 * Only URLs under the configured API root qualify. Pagination `next` links and
 * redirects come from the server, and a response that pointed elsewhere (by a
 * bug, a proxy, or a compromised mirror) must not be able to collect the token
 * by being followed.
 */
export class OriginGuard {
  private readonly prefix: string;

  constructor(private readonly base: URL) {
    this.prefix = `${base.pathname.replace(/\/+$/, "")}/`;
  }

  public isTrusted(url: URL): boolean {
    return url.origin === this.base.origin && url.pathname.startsWith(this.prefix);
  }
}
