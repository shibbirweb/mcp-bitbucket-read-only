import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { RepoAllowlist } from "../../../dist/domain/RepoAllowlist.js";
import { RepoRef } from "../../../dist/domain/RepoRef.js";

const list = (...entries) => new RepoAllowlist(entries.map((entry) => RepoAllowlist.parsePattern(entry)));

describe("RepoAllowlist", () => {
  test("empty means unrestricted", () => {
    const allowlist = new RepoAllowlist();
    assert.equal(allowlist.isRestricted, false);
    assert.equal(allowlist.allows(RepoRef.of("any", "repo")), true);
  });

  test("an exact entry allows only that repository", () => {
    const allowlist = list("team/app");
    assert.equal(allowlist.allows(RepoRef.of("team", "app")), true);
    assert.equal(allowlist.allows(RepoRef.of("team", "other")), false);
    assert.equal(allowlist.allows(RepoRef.of("other", "app")), false);
  });

  test("workspace/* allows the whole workspace and nothing else", () => {
    const allowlist = list("team/*");
    assert.equal(allowlist.allows(RepoRef.of("team", "anything")), true);
    assert.equal(allowlist.allows(RepoRef.of("teammate", "anything")), false);
    assert.deepEqual(allowlist.wildcardWorkspaces(), ["team"]);
  });

  test("URLs are accepted as entries", () => {
    const allowlist = list("https://bitbucket.org/Team/App");
    assert.deepEqual(allowlist.explicitRepos().map((ref) => ref.fullName), ["team/app"]);
  });

  test("restricted with no valid entries allows nothing (fails closed)", () => {
    const allowlist = new RepoAllowlist([], true);
    assert.equal(allowlist.isRestricted, true);
    assert.equal(allowlist.allows(RepoRef.of("team", "app")), false);
    assert.match(allowlist.describe(), /nothing/);
  });

  test("a bare slug is refused as an entry", () => {
    assert.throws(() => RepoAllowlist.parsePattern("app"), /needs a workspace/);
  });
});
