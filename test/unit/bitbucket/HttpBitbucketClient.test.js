import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { ApiPath } from "../../../dist/bitbucket/ApiPath.js";
import { HttpBitbucketClient } from "../../../dist/bitbucket/HttpBitbucketClient.js";
import { ApiTokenCredentials } from "../../../dist/domain/Credentials.js";
import { DEFAULT_LIMITS } from "../../../dist/domain/Limits.js";
import { fakeFetch, json, redirect, text } from "../../helpers/fakeFetch.js";

const BASE = "https://api.bitbucket.org/2.0";
const credentials = new ApiTokenCredentials("me@example.com", "secret-token");

const client = (routes, limits = DEFAULT_LIMITS) => {
  const fake = fakeFetch(routes);
  return { client: new HttpBitbucketClient(new URL(BASE), credentials, limits, "test/1", fake.fetchFunction), calls: fake.calls };
};

describe("requests", () => {
  test("are GET, with credentials, and never auto-follow redirects", async () => {
    const { client: bb, calls } = client({ [`${BASE}/user`]: () => json({ ok: true }) });
    assert.deepEqual(await bb.getJson(ApiPath.of("user")), { ok: true });
    assert.equal(calls[0].method, "GET");
    assert.equal(calls[0].redirect, "manual");
    assert.match(calls[0].headers.Authorization, /^Basic /);
    assert.equal(calls[0].headers["User-Agent"], "test/1");
  });
});

describe("code search", () => {
  test("is the one POST: fixed path, JSON body built from typed fields, with credentials", async () => {
    const { client: bb, calls } = client({ [`${BASE}/workspaces/team/codesearch`]: () => json({ matched_files: [] }) });
    await bb.searchCode("team", { searchTerm: "createUser", filters: { attribute: "repository", eq: "app" }, maxResults: 5 });
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].headers["Content-Type"], "application/json");
    assert.match(calls[0].headers.Authorization, /^Basic /);
    assert.deepEqual(JSON.parse(calls[0].body), {
      query: { search_term: "createUser", filters: { attribute: "repository", eq: "app" } },
      config: { max_results: 5 },
    });
  });

  test("never follows a redirect, so the POST is not replayed anywhere", async () => {
    const { client: bb, calls } = client({ [`${BASE}/workspaces/team/codesearch`]: () => redirect(`${BASE}/elsewhere`, 307) });
    await assert.rejects(bb.searchCode("team", { searchTerm: "x", maxResults: 1 }), /Refused to resend a search request/);
    assert.equal(calls.length, 1);
  });

  test("encodes the workspace as one segment", async () => {
    const { client: bb } = client({});
    await assert.rejects(bb.searchCode("..", { searchTerm: "x", maxResults: 1 }), /not allowed as part of a path/);
  });
});

describe("pagination", () => {
  test("follows next links up to the limit and reports more", async () => {
    const { client: bb } = client({
      [`${BASE}/items`]: () => json({ values: [1, 2], next: `${BASE}/items?page=2` }),
      [`${BASE}/items?page=2`]: () => json({ values: [3, 4], next: `${BASE}/items?page=3` }),
    });
    const page = await bb.getPages(ApiPath.of("items"), 3);
    assert.deepEqual(page, { values: [1, 2, 3], hasMore: true });
  });

  test("stops at maxPages", async () => {
    const { client: bb, calls } = client(
      {
        [`${BASE}/items`]: () => json({ values: [1], next: `${BASE}/items?page=2` }),
        [`${BASE}/items?page=2`]: () => json({ values: [2], next: `${BASE}/items?page=3` }),
      },
      { ...DEFAULT_LIMITS, maxPages: 2 }
    );
    const page = await bb.getPages(ApiPath.of("items"), 100);
    assert.deepEqual(page, { values: [1, 2], hasMore: true });
    assert.equal(calls.length, 2);
  });

  test("refuses a next link to another host, and never sends it the token", async () => {
    const { client: bb, calls } = client({
      [`${BASE}/items`]: () => json({ values: [1], next: "https://evil.example/2.0/items?page=2" }),
    });
    await assert.rejects(bb.getPages(ApiPath.of("items"), 10), /Refused to follow a link to evil\.example/);
    assert.equal(calls.length, 1);
  });
});

describe("redirects", () => {
  test("same-origin redirects keep credentials", async () => {
    const { client: bb, calls } = client({
      [`${BASE}/pr/diff`]: () => redirect(`${BASE}/diff/abc`),
      [`${BASE}/diff/abc`]: () => text("diff --git a/x b/x\n"),
    });
    const body = await bb.getText(ApiPath.of("pr", "diff"), { maxBytes: 1000, keep: "head" });
    assert.equal(body.text, "diff --git a/x b/x\n");
    assert.match(calls[1].headers.Authorization, /^Basic /);
  });

  test("a foreign redirect is refused unless the call opted in", async () => {
    const { client: bb } = client({ [`${BASE}/log`]: () => redirect("https://storage.example/log?sig=abc") });
    await assert.rejects(bb.getText(ApiPath.of("log"), { maxBytes: 1000, keep: "tail" }), /storage\.example/);
  });

  test("an opted-in foreign redirect is followed without credentials", async () => {
    const { client: bb, calls } = client({
      [`${BASE}/log`]: () => redirect("https://storage.example/log?sig=abc"),
      "https://storage.example/log?sig=abc": () => text("build output\n"),
    });
    const body = await bb.getText(ApiPath.of("log"), { maxBytes: 1000, keep: "tail", allowUnauthenticatedRedirect: true });
    assert.equal(body.text, "build output\n");
    assert.equal(calls[1].headers.Authorization, undefined);
  });

  test("an opted-in redirect still refuses plain http", async () => {
    const { client: bb } = client({ [`${BASE}/log`]: () => redirect("http://storage.example/log") });
    await assert.rejects(
      bb.getText(ApiPath.of("log"), { maxBytes: 1000, keep: "tail", allowUnauthenticatedRedirect: true }),
      /storage\.example/
    );
  });
});

describe("errors", () => {
  test("use Bitbucket's message and never contain the token", async () => {
    const { client: bb } = client({
      [`${BASE}/x`]: () => json({ error: { message: "Token is invalid" } }, 401),
    });
    await assert.rejects(bb.getJson(ApiPath.of("x")), (error) => {
      assert.match(error.message, /401.*Atlassian account email.*Token is invalid/s);
      assert.doesNotMatch(error.message, /secret-token/);
      return true;
    });
  });

  test("HTML error pages are reduced to text", async () => {
    const { client: bb } = client({ [`${BASE}/x`]: () => text("<html><body><h1>Bad gateway</h1></body></html>", 502) });
    await assert.rejects(bb.getJson(ApiPath.of("x")), /502.*Bad gateway/);
  });

  test("network failures name the host, not the URL", async () => {
    const bb = new HttpBitbucketClient(new URL(BASE), credentials, DEFAULT_LIMITS, "t", async () => {
      throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
    });
    await assert.rejects(bb.getJson(ApiPath.of("x")), /Could not reach api\.bitbucket\.org: ENOTFOUND/);
  });
});
