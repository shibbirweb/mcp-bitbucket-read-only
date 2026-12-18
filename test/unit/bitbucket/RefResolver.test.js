import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { RefResolver } from "../../../dist/bitbucket/RefResolver.js";
import { BitbucketApiError } from "../../../dist/errors/BitbucketApiError.js";
import { RepoRef } from "../../../dist/domain/RepoRef.js";

const repo = RepoRef.of("team", "app");
const HASH = "a".repeat(40);

/** A reader answering getJson from a map of path strings. */
const reader = (answers) => ({
  asked: [],
  async getJson(path) {
    const key = path.toString();
    this.asked.push(key);
    if (!(key in answers)) {
      throw new BitbucketApiError(404, "not found");
    }
    return answers[key];
  },
});

const query = (kind, name) =>
  `/repositories/team/app/refs/${kind}?${new URLSearchParams({ q: `name = ${RefResolver.quote(name)}`, pagelen: "1" })}`;

describe("RefResolver", () => {
  test("resolves a branch with a slash through a query, not a path", async () => {
    const fake = reader({ [query("branches", "feature/login")]: { values: [{ name: "feature/login", target: { hash: HASH } }] } });
    const resolved = await new RefResolver(fake).resolve(repo, "feature/login");
    assert.deepEqual(resolved, { name: "feature/login", hash: HASH });
  });

  test("falls back to tags, then to commits", async () => {
    const fake = reader({
      [query("branches", "v1.0")]: { values: [] },
      [query("tags", "v1.0")]: { values: [{ name: "v1.0", target: { hash: HASH } }] },
    });
    assert.equal((await new RefResolver(fake).resolve(repo, "v1.0")).hash, HASH);

    const commit = reader({
      [query("branches", "abc1234")]: { values: [] },
      [query("tags", "abc1234")]: { values: [] },
      "/repositories/team/app/commit/abc1234": { hash: HASH },
    });
    assert.equal((await new RefResolver(commit).resolve(repo, "abc1234")).hash, HASH);
  });

  test("defaults to the main branch", async () => {
    const fake = reader({
      "/repositories/team/app": { mainbranch: { name: "main" } },
      [query("branches", "main")]: { values: [{ name: "main", target: { hash: HASH } }] },
    });
    assert.deepEqual(await new RefResolver(fake).resolve(repo), { name: "main", hash: HASH });
  });

  test("an unknown ref says so", async () => {
    const fake = reader({ [query("branches", "nope")]: { values: [] }, [query("tags", "nope")]: { values: [] } });
    await assert.rejects(new RefResolver(fake).resolve(repo, "nope"), /No branch, tag or commit named "nope"/);
  });

  test("quotes escape quotes and backslashes", () => {
    assert.equal(RefResolver.quote('a"b\\c'), '"a\\"b\\\\c"');
  });
});
