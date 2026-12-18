import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { ApiPath } from "../../../dist/bitbucket/ApiPath.js";
import { RepoRef } from "../../../dist/domain/RepoRef.js";

const repo = RepoRef.of("team", "app");

describe("ApiPath", () => {
  test("encodes each segment on its own", () => {
    assert.equal(ApiPath.repo(repo, "pipelines", "{abc}").toString(), "/repositories/team/app/pipelines/%7Babc%7D");
  });

  test("a segment cannot add path, query or fragment", () => {
    assert.equal(ApiPath.of("a/b?c#d").toString(), "/a%2Fb%3Fc%23d");
  });

  test("dot segments are refused, since the URL parser would resolve them", () => {
    assert.throws(() => ApiPath.of(".."), /not allowed/);
    assert.throws(() => ApiPath.of("x").filePath("src/../../secret"), /not allowed/);
  });

  test("file paths keep their slashes and lose empty parts", () => {
    assert.equal(ApiPath.of("src", "abc").filePath("/dir//file name.ts").toString(), "/src/abc/dir/file%20name.ts");
  });

  test("query skips empty values and repeats arrays", () => {
    const path = ApiPath.of("pr").query({ state: ["OPEN", "MERGED"], q: undefined, empty: "", pagelen: 50 });
    assert.equal(path.toString(), "/pr?state=OPEN&state=MERGED&pagelen=50");
  });

  test("trailing slash goes before the query", () => {
    assert.equal(ApiPath.of("pipelines").trailingSlash().query({ sort: "-created_on" }).toString(), "/pipelines/?sort=-created_on");
  });
});
