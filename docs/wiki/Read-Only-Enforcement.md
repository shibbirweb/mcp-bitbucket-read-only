# Read-Only Enforcement

Two independent layers. A bug in one must not become a write.

## Layer one: the server can only read

`BitbucketReader` is the only way a tool reaches Bitbucket, and it has four methods: `getJson`, `getPages`, `getText` and `searchCode`. None takes an HTTP method, a free-form body or a free-form URL. A tool that wanted to write would have to change that interface first, which is the point.

The first three send GET. `searchCode` sends the one POST, because Bitbucket offers code search only as `POST /workspaces/{workspace}/codesearch` with a JSON query (the old GET search was removed on 15 November 2026, CHANGE-3539). It stays a read, and stays narrow:

- The client fixes the path; the tool passes only the workspace, encoded as one segment like any other.
- The tool passes typed fields (search term, filters, result count) and the client builds the JSON body from them. Nothing else can be put in it.
- It follows no redirect, so the POST is never replayed to another URL, even on the API origin.

### Paths cannot be steered

`ApiPath` builds every URL from typed parts. Each segment is percent-encoded on its own, so a branch name, file path or uuid supplied by the assistant cannot add a segment, a query or a fragment. `.` and `..` are refused outright: they survive encoding unchanged and the URL parser would resolve them, which is the one way an encoded value could still walk to another endpoint.

Refs (branches, tags, commits) are resolved to a commit hash through a BBQL query string before they appear in any path. That removes the ambiguity of a branch named `feature/login` inside `/src/{ref}/{path}`, and keeps assistant-supplied text out of path positions where Bitbucket parses slashes.

### Credentials stay on the API origin

`OriginGuard` trusts only URLs under the configured API root (`https://api.bitbucket.org/2.0/`). Redirects are followed by hand (`redirect: "manual"`), so each hop is checked before it is sent:

| Hop | Trusted origin | Other https origin | Other http origin |
| --- | --- | --- | --- |
| First request | sent with credentials | refused | refused |
| Redirect, normal call | sent with credentials | refused | refused |
| Redirect, pipeline log | sent with credentials | sent **without** credentials | refused |
| Pagination `next` link | sent with credentials | refused | refused |

The pipeline log exception exists because Bitbucket serves logs through a redirect to a signed storage URL whose query string is its own authorisation.

`BITBUCKET_API_BASE_URL` (for tests) must be https, or plain http on loopback only, and may not carry credentials, a query or a fragment.

## Layer two: the token can only read

The README tells users to create an API token with read scopes only. With such a token Bitbucket refuses any write whatever the server sends.

## The allowlist

`BITBUCKET_REPOS` narrows which repositories the server touches. It is checked in `RepoTool` before a request is built, so a refused repository is never contacted. Code search results from repositories outside it are dropped. It fails closed: a configured but entirely invalid allowlist allows nothing.

## Output

- Errors carry the status and Bitbucket's own message, never request headers. Transport errors name the host, never a full URL.
- Diffs, files and logs are read under byte limits, and the output says what was cut and which variable raises the limit.
- stdout carries JSON-RPC only; every diagnostic goes to stderr.
