import type { ApiPath } from "./ApiPath.js";
import type { KeepPart, TextBody } from "./BodyReader.js";

/** One page or several, flattened, and whether more existed past the limit. */
export interface Page<T> {
  readonly values: T[];
  readonly hasMore: boolean;
}

export interface TextOptions {
  readonly maxBytes: number;
  readonly keep: KeepPart;
  /**
   * Allow one redirect off the API origin, sent without credentials. Only
   * pipeline logs need it: Bitbucket answers them with a redirect to a signed
   * storage URL that carries its own authorisation in the query string.
   */
  readonly allowUnauthenticatedRedirect?: boolean;
}

/** One code search filter: an attribute matched exactly, or by a `*` and `?` pattern. */
export type CodeSearchFilter =
  | { readonly attribute: string; readonly eq: string }
  | { readonly attribute: string; readonly wildcard: string }
  | { readonly and: readonly CodeSearchFilter[] }
  | { readonly or: readonly CodeSearchFilter[] };

/** The fields of a code search request; the client turns them into the JSON body. */
export interface CodeSearchRequest {
  readonly searchTerm: string;
  readonly filters?: CodeSearchFilter;
  readonly maxResults: number;
}

/**
 * Everything the tools may ask of Bitbucket.
 *
 * Reading only, by construction: there is no method parameter and no way to
 * send a free-form body. A tool that wanted to write would have to change
 * this interface first, which is the point.
 *
 * `searchCode` is the one POST. Bitbucket offers code search only as a POST
 * with a JSON query, so the client owns its path and builds its body from the
 * typed fields above; a tool cannot reach any other endpoint with it.
 */
export interface BitbucketReader {
  getJson<T>(path: ApiPath): Promise<T>;
  /** Follows `next` links until `limit` values are collected or the page cap is reached. */
  getPages<T>(path: ApiPath, limit: number): Promise<Page<T>>;
  getText(path: ApiPath, options: TextOptions): Promise<TextBody>;
  /** `POST /workspaces/{workspace}/codesearch`, one page of results. */
  searchCode<T>(workspace: string, request: CodeSearchRequest): Promise<T>;
}
