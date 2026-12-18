# Testing

Tests use `node:test` with no framework, and run against the compiled `dist/`.

```bash
npm test                 # build, then everything
npm run test:unit        # unit tests only
npm run test:integration # integration tests only
```

## Unit tests

`test/unit/` mirrors `src/`. Pure classes are tested directly. `HttpBitbucketClient` is tested with a scripted `fetch` (`test/helpers/fakeFetch.js`) that records every call, so tests assert what was sent (method, headers, which hops carried credentials) as well as what came back. `ToolCatalog.test.js` checks every tool's annotations and description.

## Integration tests

`test/integration/` starts the real server as a child process over stdio (`test/helpers/client.js`) against `FakeBitbucket`, a local HTTP server keyed by the exact request target. That lets a test prove how a branch with a slash or a file path with a space was encoded, that every request was a GET, and that a refused repository was never contacted.

No test talks to the real Bitbucket, so CI needs no secrets and no network.
