import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { McpClient } from "../helpers/client.js";
import { FakeBitbucket } from "../helpers/FakeBitbucket.js";

const HASH = "0123456789abcdef0123456789abcdef01234567";
const OTHER = "fedcba9876543210fedcba9876543210fedcba98";
const REPO = "/repositories/team/app";

const branchQuery = (name) => `${REPO}/refs/branches?${new URLSearchParams({ q: `name = "${name}"`, pagelen: "1" })}`;

const DIFF = [
  "diff --git a/src/a.ts b/src/a.ts",
  "@@ -1 +1 @@",
  "-old",
  "+new",
  "diff --git a/README.md b/README.md",
  "@@ -1 +1 @@",
  "+docs",
  "",
].join("\n");

const routes = {
  [REPO]: { json: { full_name: "team/app", name: "app", mainbranch: { name: "main" }, links: { html: { href: "https://bitbucket.org/team/app" } } } },
  [`${REPO}/pullrequests?state=OPEN&sort=-updated_on&pagelen=25`]: (fake) => ({
    json: {
      values: [{ id: 7, title: "Add login", state: "OPEN", author: { display_name: "Al" }, source: { branch: { name: "feature/login" } } }],
      next: `${fake.base}${REPO}/pullrequests?page=2`,
    },
  }),
  [`${REPO}/pullrequests?page=2`]: { json: { values: [] } },
  [`${REPO}/pullrequests/7/diff`]: (fake) => ({ status: 302, headers: { location: `${fake.base}${REPO}/diff/${HASH}..${OTHER}` } }),
  [`${REPO}/diff/${HASH}..${OTHER}`]: { text: DIFF },
  [branchQuery("feature/login")]: { json: { values: [{ name: "feature/login", target: { hash: HASH } }] } },
  [branchQuery("main")]: { json: { values: [{ name: "main", target: { hash: OTHER } }] } },
  [`${REPO}/src/${HASH}/src/a%20b.ts?format=meta`]: { json: { type: "commit_file", size: 24 } },
  [`${REPO}/src/${HASH}/src/a%20b.ts`]: { text: "first\nsecond\nthird\n" },
  [`${REPO}/src/${OTHER}/?pagelen=100`]: {
    json: { values: [{ path: "src", type: "commit_directory" }, { path: "README.md", type: "commit_file", size: 10 }] },
  },
  [`${REPO}/pipelines/42`]: { json: { uuid: "{11111111-1111-1111-1111-111111111111}", build_number: 42, state: { name: "COMPLETED", result: { name: "FAILED" } } } },
  [`${REPO}/pipelines/%7B11111111-1111-1111-1111-111111111111%7D/steps/?pagelen=100`]: {
    json: {
      values: [
        { uuid: "{22222222-2222-2222-2222-222222222222}", name: "Build", state: { name: "COMPLETED", result: { name: "SUCCESSFUL" } } },
        { uuid: "{33333333-3333-3333-3333-333333333333}", name: "Test", state: { name: "COMPLETED", result: { name: "FAILED" } } },
      ],
    },
  },
  [`${REPO}/pipelines/%7B11111111-1111-1111-1111-111111111111%7D/steps/%7B33333333-3333-3333-3333-333333333333%7D/log`]: {
    text: "setup\nrunning tests\n1 failing: expected 2 got 3\n",
  },
  [`${REPO}/pullrequests/7/mergeability/checks`]: {
    json: {
      values: [
        { type: "pullrequest_state_check", status: "PASSED", blocking: false, required: true, state: "OPEN" },
        { type: "git_mergeability_check", status: "FAILED", blocking: true, required: true, reason: "conflicts" },
      ],
    },
  },
  [`${REPO}/pullrequests/7/statuses?sort=-updated_on&pagelen=25`]: {
    json: { values: [{ key: "ci", name: "Unit tests", type: "build", state: "FAILED", url: "https://ci.example/1" }] },
  },
  [`${REPO}/commit/${OTHER}/statuses?sort=-updated_on&pagelen=25`]: {
    json: { values: [{ key: "branches:main", name: "Pipeline", type: "build", state: "SUCCESSFUL", refname: "main" }] },
  },
  [`${REPO}/environments/?pagelen=100`]: {
    json: {
      values: [
        { name: "Staging", slug: "staging", rank: 1, environment_type: { name: "Staging" }, lock: { name: "OPEN" } },
        { name: "Production", slug: "production", rank: 2, environment_type: { name: "Production" }, lock: { name: "LOCKED" } },
      ],
    },
  },
  [`${REPO}/deployments?sort=-state.started_on&pagelen=100`]: {
    json: {
      values: [
        { number: 9, environment: { name: "Staging", slug: "staging" }, state: { status: { name: "SUCCESSFUL" } }, release: { name: "#9", commit: { hash: HASH } } },
        { number: 8, environment: { name: "Production", slug: "production" }, state: { name: "IN_PROGRESS", started_on: "2026-12-01" }, release: { name: "#8", commit: { hash: OTHER } } },
      ],
    },
  },
  [`${REPO}/effective-default-reviewers?pagelen=100`]: {
    json: { values: [{ reviewer_type: "project", user: { display_name: "Ana", nickname: "ana" } }] },
  },
  "/workspaces/team/codesearch": {
    json: {
      repositories: [
        { id: "r-app", ns: "team", name: "app" },
        { id: "r-other", ns: "team", name: "other" },
      ],
      matched_files: [
        {
          repositoryId: "r-app",
          path: "src/user.ts",
          version: HASH,
          matched_chunks: [{ source_code: "export function createUser() {}", line_range: { start: 9 }, matched_line_numbers: [9], matched_ranges: [[9, 16, 26]] }],
        },
        {
          repositoryId: "r-other",
          path: "secret.ts",
          version: OTHER,
          matched_chunks: [{ source_code: "createUser()", line_range: { start: 1 }, matched_line_numbers: [1], matched_ranges: [[1, 0, 10]] }],
        },
      ],
      metadata: { total_count: 2 },
      pagination: { has_more: false },
    },
  },
};

describe("the server over stdio, against a fake Bitbucket", () => {
  const fake = new FakeBitbucket(routes);
  let client;

  before(async () => {
    await fake.start();
    client = new McpClient({
      BITBUCKET_API_BASE_URL: fake.base,
      BITBUCKET_EMAIL: "me@example.com",
      BITBUCKET_API_TOKEN: "integration-secret",
      BITBUCKET_REPOS: "team/app",
    });
    await client.initialize();
  });

  after(async () => {
    await client.close();
    await fake.stop();
  });

  test("lists 28 tools, every one marked read-only", async () => {
    const tools = await client.listTools();
    assert.equal(tools.length, 28);
    for (const tool of tools) {
      assert.equal(tool.annotations.readOnlyHint, true, tool.name);
      assert.equal(tool.annotations.destructiveHint, false, tool.name);
    }
  });

  test("lists pull requests, using the only allowed repo by default", async () => {
    const { text, isError } = await client.call("list_pull_requests");
    assert.equal(isError, false, text);
    const result = JSON.parse(text);
    assert.equal(result.pull_requests[0].id, 7);
    assert.equal(result.pull_requests[0].source_branch, "feature/login");
    assert.equal(result.has_more, false);
  });

  test("follows the diff redirect and narrows to the requested file", async () => {
    const { text, isError } = await client.call("get_pr_diff", { pr_id: 7, paths: ["src/a.ts"] });
    assert.equal(isError, false, text);
    assert.match(text, /\+new/);
    assert.doesNotMatch(text, /docs/);
  });

  test("reads a file at a branch with a slash, numbered", async () => {
    const { text, isError } = await client.call("read_file", { path: "src/a b.ts", ref: "feature/login", start_line: 2, end_line: 3 });
    assert.equal(isError, false, text);
    assert.match(text, /^src\/a b\.ts @ feature\/login \(0123456789ab\), lines 2-3 of 3/);
    assert.match(text, /2 {2}second\n3 {2}third/);
  });

  test("lists the root directory of the main branch", async () => {
    const { text, isError } = await client.call("list_directory", {});
    assert.equal(isError, false, text);
    const result = JSON.parse(text);
    assert.deepEqual(result.entries.map((entry) => entry.type), ["directory", "file"]);
    assert.equal(result.ref, "main");
  });

  test("reads the failed step's log by build number", async () => {
    const { text, isError } = await client.call("get_pipeline_step_log", { pipeline: "42" });
    assert.equal(isError, false, text);
    assert.match(text, /Pipeline #42 step "Test" \(FAILED\)/);
    assert.match(text, /1 failing/);
  });

  test("reports what blocks a merge", async () => {
    const { text, isError } = await client.call("get_pr_mergeability", { pr_id: 7 });
    assert.equal(isError, false, text);
    const result = JSON.parse(text);
    assert.equal(result.mergeable, false);
    assert.deepEqual(result.blocked_by, ["git_mergeability_check"]);
  });

  test("lists build statuses on a pull request and on the main branch head", async () => {
    const pr = JSON.parse((await client.call("list_pr_statuses", { pr_id: 7 })).text);
    assert.equal(pr.statuses[0].state, "FAILED");
    assert.equal(pr.statuses[0].name, "Unit tests");

    const head = await client.call("list_commit_statuses", {});
    assert.equal(head.isError, false, head.text);
    const result = JSON.parse(head.text);
    assert.equal(result.ref, "main");
    assert.equal(result.commit, OTHER.slice(0, 12));
    assert.equal(result.statuses[0].state, "SUCCESSFUL");
  });

  test("lists environments and filters deployments by environment here, since Bitbucket ignores the query", async () => {
    const environments = JSON.parse((await client.call("list_environments")).text);
    assert.deepEqual(environments.environments.map((env) => [env.name, env.locked]), [["Staging", false], ["Production", true]]);

    const { text, isError } = await client.call("list_deployments", { environment: "production" });
    assert.equal(isError, false, text);
    const result = JSON.parse(text);
    assert.equal(result.count, 1);
    assert.equal(result.deployments[0].number, 8);
    assert.equal(result.deployments[0].status, "IN_PROGRESS");
    assert.equal(result.deployments[0].commit, OTHER.slice(0, 12));
  });

  test("lists the effective default reviewers", async () => {
    const result = JSON.parse((await client.call("list_default_reviewers")).text);
    assert.deepEqual(result.reviewers, [{ user: "Ana", nickname: "ana", from: "project" }]);
  });

  test("searches code with a POST narrowed to the allowlist, and drops matches outside it", async () => {
    const { text, isError } = await client.call("search_code", { search: "createUser", extension: ".ts" });
    assert.equal(isError, false, text);
    const result = JSON.parse(text);
    assert.equal(result.count, 1);
    assert.equal(result.hidden_by_allowlist, 1);
    assert.equal(result.results[0].repository, "team/app");
    assert.deepEqual(result.results[0].matches, ["9: export function **createUser**() {}"]);

    const [request] = fake.requestsTo("/workspaces/team/codesearch");
    assert.equal(request.method, "POST");
    assert.equal(request.contentType, "application/json");
    assert.deepEqual(JSON.parse(request.body).query, {
      search_term: "createUser",
      filters: { and: [{ attribute: "repository", eq: "app" }, { attribute: "extension", eq: "ts" }] },
    });
  });

  test("refuses a repository outside the allowlist without contacting it", async () => {
    const { text, isError } = await client.call("get_repo", { repo: "team/secret" });
    assert.equal(isError, true);
    assert.match(text, /not in the allowlist/);
    assert.equal(fake.requestsTo("/repositories/team/secret").length, 0);
  });

  test("Bitbucket errors come back as tool errors, and the server keeps going", async () => {
    const failed = await client.call("get_pull_request", { pr_id: 999 });
    assert.equal(failed.isError, true);
    assert.match(failed.text, /^Error: Not found \(404\)/);
    const next = await client.call("get_repo", {});
    assert.equal(next.isError, false);
  });

  test("every request was a GET with credentials, except the code search POST, and output never shows the token", async () => {
    assert.ok(fake.requests.length > 0);
    for (const request of fake.requests) {
      const search = request.target === "/2.0/workspaces/team/codesearch";
      assert.equal(request.method, search ? "POST" : "GET", request.target);
      assert.equal(request.body !== undefined, search, request.target);
      assert.match(request.authorization ?? "", /^Basic /, request.target);
    }
    assert.doesNotMatch(client.stderr, /integration-secret/);
  });
});

describe("list_repos without an allowlist", () => {
  const fake = new FakeBitbucket({
    "/user/workspaces?sort=slug&pagelen=100": {
      json: { values: [{ workspace: { slug: "team" } }, { workspace: { slug: "side" } }] },
    },
    "/repositories/team?sort=-updated_on&pagelen=50": { json: { values: [{ full_name: "team/app", name: "app" }] } },
    "/repositories/side?sort=-updated_on&pagelen=49": { json: { values: [{ full_name: "side/tool", name: "tool" }] } },
  });
  let client;

  before(async () => {
    await fake.start();
    client = new McpClient({
      BITBUCKET_API_BASE_URL: fake.base,
      BITBUCKET_EMAIL: "me@example.com",
      BITBUCKET_API_TOKEN: "integration-secret",
      BITBUCKET_REPOS: "",
      BITBUCKET_REPO_URLS: "",
    });
    await client.initialize();
  });

  after(async () => {
    await client.close();
    await fake.stop();
  });

  test("walks the credentials' workspaces, never the removed cross-workspace list", async () => {
    const { text, isError } = await client.call("list_repos");
    assert.equal(isError, false, text);
    const result = JSON.parse(text);
    assert.deepEqual(result.repositories.map((repo) => repo.full_name), ["team/app", "side/tool"]);
    assert.equal(fake.requests.filter((entry) => entry.target.startsWith("/2.0/repositories?")).length, 0);
  });
});
