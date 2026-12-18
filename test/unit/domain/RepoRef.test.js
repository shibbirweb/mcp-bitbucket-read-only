import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { RepoRef } from "../../../dist/domain/RepoRef.js";

describe("RepoRef.parse", () => {
  test("reads workspace/slug and lowercases both", () => {
    const ref = RepoRef.parse("MyTeam/Backend");
    assert.equal(ref.fullName, "myteam/backend");
  });

  test("reads any https page inside the repository", () => {
    assert.equal(RepoRef.parse("https://bitbucket.org/team/app/pull-requests/12").fullName, "team/app");
    assert.equal(RepoRef.parse("https://user@bitbucket.org/team/app.git").fullName, "team/app");
  });

  test("reads ssh clone URLs", () => {
    assert.equal(RepoRef.parse("git@bitbucket.org:team/app.git").fullName, "team/app");
    assert.equal(RepoRef.parse("git@ssh.bitbucket.org:team/app.git").fullName, "team/app");
    assert.equal(RepoRef.parse("ssh://git@ssh.bitbucket.org/team/app.git").fullName, "team/app");
  });

  test("returns null for a bare slug, which only the resolver can place", () => {
    assert.equal(RepoRef.parse("app"), null);
  });

  test("refuses traversal and stray separators", () => {
    assert.throws(() => RepoRef.parse("team/.."), /not a valid repository/);
    assert.throws(() => RepoRef.parse("team/a/b"), /not a valid repository/);
    assert.throws(() => RepoRef.of("te am", "x"), /not a valid repository/);
  });

  test("builds the web URL", () => {
    assert.equal(RepoRef.of("team", "app").url, "https://bitbucket.org/team/app");
  });
});
