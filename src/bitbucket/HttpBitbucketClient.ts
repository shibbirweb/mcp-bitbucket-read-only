import type { Credentials } from "../domain/Credentials.js";
import type { Limits } from "../domain/Limits.js";
import { ApplicationError } from "../errors/ApplicationError.js";
import { BitbucketApiError } from "../errors/BitbucketApiError.js";
import { ForeignHostError } from "../errors/ForeignHostError.js";
import { ApiPath } from "./ApiPath.js";
import type { BitbucketReader, CodeSearchRequest, Page, TextOptions } from "./BitbucketReader.js";
import { BodyReader, type TextBody } from "./BodyReader.js";
import { OriginGuard } from "./OriginGuard.js";

export type FetchFunction = (input: URL, init: RequestInit) => Promise<Response>;

interface PagedBody<T> {
  readonly values?: T[];
  readonly next?: string;
}

/** A request body the client built itself, sent with its content type. */
interface JsonBody {
  readonly json: string;
}

/** A network failure or timeout, worded for the person reading the tool result. */
class TransportError extends ApplicationError {
  constructor(message: string) {
    super(message);
  }
}

/**
 * The only class that talks to Bitbucket, and it can only read.
 *
 * Every request is a GET, except code search, which Bitbucket offers only as
 * a POST: its path is fixed here and its body is built here from typed
 * fields, and it follows no redirect, so a POST is never replayed elsewhere.
 * Redirects are followed by hand (`redirect: "manual"`)
 * rather than by fetch, because the decision whether a hop may carry the
 * Authorization header is a security decision this class has to make itself:
 * same API origin keeps the header, anywhere else is refused unless the call
 * opted into one unauthenticated hop (pipeline logs).
 *
 * `fetch` is a constructor argument so unit tests can script responses.
 */
export class HttpBitbucketClient implements BitbucketReader {
  private static readonly MAX_REDIRECTS = 5;
  private static readonly MAX_ERROR_BODY = 4_000;

  private readonly guard: OriginGuard;
  private readonly bodies = new BodyReader();

  constructor(
    private readonly base: URL,
    private readonly credentials: Credentials,
    private readonly limits: Limits,
    private readonly userAgent: string,
    private readonly fetchFunction: FetchFunction = (input, init) => fetch(input, init)
  ) {
    this.guard = new OriginGuard(base);
  }

  public async getJson<T>(path: ApiPath): Promise<T> {
    const response = await this.request(this.urlFor(path), "application/json", false);
    return (await response.json()) as T;
  }

  public async getPages<T>(path: ApiPath, limit: number): Promise<Page<T>> {
    const values: T[] = [];
    let url: URL | null = this.urlFor(path);
    let pages = 0;

    while (url !== null && values.length < limit && pages < this.limits.maxPages) {
      const response = await this.request(url, "application/json", false);
      const body = (await response.json()) as PagedBody<T>;
      values.push(...(body.values ?? []));
      url = typeof body.next === "string" ? new URL(body.next) : null;
      pages += 1;
    }

    return {
      values: values.slice(0, limit),
      hasMore: values.length > limit || url !== null,
    };
  }

  public async getText(path: ApiPath, options: TextOptions): Promise<TextBody> {
    const response = await this.request(
      this.urlFor(path),
      "text/plain, */*",
      options.allowUnauthenticatedRedirect ?? false
    );
    return this.bodies.read(response.body, options.maxBytes, options.keep);
  }

  public async searchCode<T>(workspace: string, request: CodeSearchRequest): Promise<T> {
    const body = JSON.stringify({
      query: { search_term: request.searchTerm, filters: request.filters },
      config: { max_results: request.maxResults },
    });
    const url = this.urlFor(ApiPath.of("workspaces", workspace, "codesearch"));
    const response = await this.request(url, "application/json", false, { json: body });
    return (await response.json()) as T;
  }

  private urlFor(path: ApiPath): URL {
    return new URL(`${this.base.href.replace(/\/+$/, "")}${path.toString()}`);
  }

  private async request(start: URL, accept: string, allowForeignHop: boolean, body?: JsonBody): Promise<Response> {
    let url = start;
    for (let hop = 0; hop <= HttpBitbucketClient.MAX_REDIRECTS; hop += 1) {
      const trusted = this.guard.isTrusted(url);
      if (!trusted && !(allowForeignHop && hop > 0 && url.protocol === "https:")) {
        throw new ForeignHostError(url.host);
      }

      const response = await this.send(url, accept, trusted, body);
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel().catch(() => undefined);
        if (body !== undefined) {
          throw new TransportError(`Refused to resend a search request to a redirect from ${start.host}.`);
        }
        url = new URL(location, url);
        continue;
      }
      if (!response.ok) {
        throw new BitbucketApiError(response.status, await this.errorDetail(response));
      }
      return response;
    }
    throw new TransportError(`Too many redirects from ${start.host}.`);
  }

  private async send(url: URL, accept: string, withCredentials: boolean, body?: JsonBody): Promise<Response> {
    const headers: Record<string, string> = {
      Accept: accept,
      "User-Agent": this.userAgent,
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const authorization = withCredentials ? this.credentials.authorizationHeader() : null;
    if (authorization !== null) {
      headers.Authorization = authorization;
    }

    try {
      return await this.fetchFunction(url, {
        method: body === undefined ? "GET" : "POST",
        headers,
        body: body?.json,
        redirect: "manual",
        signal: AbortSignal.timeout(this.limits.timeoutMs),
      });
    } catch (error) {
      throw HttpBitbucketClient.transportError(url, error, this.limits.timeoutMs);
    }
  }

  /**
   * The host only, never the URL: a signed log URL carries its credential in
   * the query string.
   */
  private static transportError(url: URL, error: unknown, timeoutMs: number): TransportError {
    const name = (error as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") {
      return new TransportError(`${url.host} did not answer within ${timeoutMs} ms (BITBUCKET_TIMEOUT_MS).`);
    }
    const cause = (error as { cause?: { code?: string; message?: string } })?.cause;
    const reason = cause?.code ?? cause?.message ?? (error as Error)?.message ?? String(error);
    return new TransportError(`Could not reach ${url.host}: ${reason}`);
  }

  /** Bitbucket's JSON error message when there is one, otherwise the start of the body. */
  private async errorDetail(response: Response): Promise<string> {
    const { text } = await this.bodies.read(response.body, HttpBitbucketClient.MAX_ERROR_BODY, "head");
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string; detail?: unknown } };
      const message = parsed.error?.message ?? "";
      const detail = typeof parsed.error?.detail === "string" ? ` ${parsed.error.detail}` : "";
      return `${message}${detail}`;
    } catch {
      return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    }
  }
}
