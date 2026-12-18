import { test } from "node:test";
import assert from "node:assert/strict";
import { OriginGuard } from "../../../dist/bitbucket/OriginGuard.js";

const guard = new OriginGuard(new URL("https://api.bitbucket.org/2.0"));

test("trusts URLs under the API root", () => {
  assert.equal(guard.isTrusted(new URL("https://api.bitbucket.org/2.0/repositories/a/b?page=2")), true);
});

test("does not trust another host, scheme, port or path", () => {
  assert.equal(guard.isTrusted(new URL("https://evil.example/2.0/x")), false);
  assert.equal(guard.isTrusted(new URL("http://api.bitbucket.org/2.0/x")), false);
  assert.equal(guard.isTrusted(new URL("https://api.bitbucket.org:8443/2.0/x")), false);
  assert.equal(guard.isTrusted(new URL("https://api.bitbucket.org/internal/x")), false);
  assert.equal(guard.isTrusted(new URL("https://api.bitbucket.org/2.0evil/x")), false);
  assert.equal(guard.isTrusted(new URL("https://api.bitbucket.org.evil.example/2.0/x")), false);
});
