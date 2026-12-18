import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { RepoAllowlist } from "../../../dist/domain/RepoAllowlist.js";
import { RepoResolver } from "../../../dist/domain/RepoResolver.js";

const resolver = (...entries) =>
  new RepoResolver(new RepoAllowlist(entries.map((entry) => RepoAllowlist.parsePattern(entry))));

describe("RepoResolver", () => {
  test("no argument picks the only allowed repository", () => {
    assert.equal(resolver("team/app").resolve().fullName, "team/app");
  });

  test("no argument is refused when the choice is ambiguous", () => {
    assert.throws(() => resolver("team/app", "team/web").resolve(), /Specify 'repo'/);
    assert.throws(() => resolver("team/*").resolve(), /Specify 'repo'/);
    assert.throws(() => resolver().resolve(), /workspace\/slug/);
  });

  test("a bare slug is placed in the single allowed workspace", () => {
    assert.equal(resolver("team/app", "team/web").resolve("web").fullName, "team/web");
  });

  test("a bare slug is refused across several workspaces or without an allowlist", () => {
    assert.throws(() => resolver("a/x", "b/y").resolve("x"), /has no workspace/);
    assert.throws(() => resolver().resolve("x"), /has no workspace/);
  });

  test("a repository outside the allowlist is refused", () => {
    assert.throws(() => resolver("team/app").resolve("team/secret"), /not in the allowlist/);
    assert.throws(() => resolver("team/app").resolve("secret"), /not in the allowlist/);
  });

  test("unrestricted accepts any workspace/slug", () => {
    assert.equal(resolver().resolve("someone/thing").fullName, "someone/thing");
  });
});
