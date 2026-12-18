import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { CommentMapper } from "../../../dist/bitbucket/mappers/CommentMapper.js";
import { DeploymentMapper } from "../../../dist/bitbucket/mappers/DeploymentMapper.js";
import { MergeabilityMapper } from "../../../dist/bitbucket/mappers/MergeabilityMapper.js";
import { PipelineMapper } from "../../../dist/bitbucket/mappers/PipelineMapper.js";
import { PullRequestMapper } from "../../../dist/bitbucket/mappers/PullRequestMapper.js";
import { SearchMapper } from "../../../dist/bitbucket/mappers/SearchMapper.js";

describe("CommentMapper", () => {
  test("renders oldest first with inline location and replies", () => {
    const text = CommentMapper.render([
      { id: 2, parent: { id: 1 }, user: { display_name: "Bo" }, created_on: "2026-01-02", content: { raw: "agreed" } },
      {
        id: 1,
        user: { display_name: "Al" },
        created_on: "2026-01-01",
        content: { raw: "rename this" },
        inline: { path: "src/a.ts", to: 12 },
      },
    ]);
    assert.ok(text.indexOf("Comment 1") < text.indexOf("Comment 2"));
    assert.match(text, /Inline: src\/a\.ts:12 \(new\)/);
    assert.match(text, /Comment 2 \(reply to 1\)/);
  });

  test("an old-side comment is marked old", () => {
    assert.equal(CommentMapper.location({ path: "x", from: 3, to: null }), "x:3 (old)");
  });
});

describe("PipelineMapper.status", () => {
  test("prefers the result, then the stage, then the state", () => {
    assert.equal(PipelineMapper.status({ name: "COMPLETED", result: { name: "FAILED" } }), "FAILED");
    assert.equal(PipelineMapper.status({ name: "IN_PROGRESS", stage: { name: "RUNNING" } }), "RUNNING");
    assert.equal(PipelineMapper.status({ name: "PENDING" }), "PENDING");
    assert.equal(PipelineMapper.status(undefined), null);
  });
});

describe("PullRequestMapper", () => {
  test("missing fields become null rather than failing", () => {
    const summary = PullRequestMapper.summary({ id: 7 });
    assert.equal(summary.id, 7);
    assert.equal(summary.author, null);
    assert.equal(summary.url, null);
  });
});

describe("SearchMapper", () => {
  const response = {
    repositories: [{ id: "r1", ns: "Team", name: "app" }],
    matched_files: [
      {
        repositoryId: "r1",
        path: "src/a.py",
        language: "Python",
        version: "0123456789abcdef0123",
        branch_or_tag_name: "main",
        matched_chunks: [
          {
            source_code: "import os\ndef create_user():\n    return create_user_row()",
            line_range: { start: 3, end: 5 },
            matched_line_numbers: [4, 5],
            matched_ranges: [[4, 4, 15], [5, 11, 22]],
          },
        ],
      },
    ],
  };

  test("names repositories by id and marks matched columns on matched lines only", () => {
    const names = SearchMapper.repositoryNames(response);
    const result = SearchMapper.result(response.matched_files[0], names);
    assert.equal(result.repository, "team/app");
    assert.equal(result.commit, "0123456789ab");
    assert.equal(result.branch, "main");
    assert.deepEqual(result.matches, ["4: def **create_user**():", "5:     return **create_user**_row()"]);
  });

  test("touching match ranges are marked once", () => {
    const file = {
      matched_chunks: [
        { source_code: "Route::get()", line_range: { start: 1 }, matched_line_numbers: [1], matched_ranges: [[1, 5, 6], [1, 0, 5], [1, 6, 7]] },
      ],
    };
    assert.deepEqual(SearchMapper.result(file, new Map()).matches, ["1: **Route::**get()"]);
  });

  test("a chunk with no marked lines shows its first lines", () => {
    const file = { matched_chunks: [{ source_code: "a\nb", line_range: { start: 10 }, matched_line_numbers: [] }] };
    assert.deepEqual(SearchMapper.result(file, new Map()).matches, ["10: a", "11: b"]);
  });

  test("an unknown repository id maps to null", () => {
    assert.equal(SearchMapper.repository({ repositoryId: "nope" }, new Map()), null);
  });
});

describe("DeploymentMapper", () => {
  test("prefers the completed result over the state name", () => {
    assert.equal(DeploymentMapper.status({ name: "COMPLETED", status: { name: "FAILED" } }), "FAILED");
    assert.equal(DeploymentMapper.status({ name: "IN_PROGRESS" }), "IN_PROGRESS");
    assert.equal(DeploymentMapper.status(undefined), null);
  });

  test("matches an environment by name or slug, ignoring case", () => {
    const raw = { environment: { name: "Production", slug: "production" } };
    assert.equal(DeploymentMapper.inEnvironment(raw, "PRODUCTION"), true);
    assert.equal(DeploymentMapper.inEnvironment(raw, "staging"), false);
  });
});

describe("MergeabilityMapper", () => {
  test("is mergeable only when no check blocks, and keeps each check's own fields", () => {
    const summary = MergeabilityMapper.summary([
      { type: "pullrequest_state_check", status: "PASSED", blocking: false, required: true, state: "OPEN" },
      { type: "git_mergeability_check", status: "FAILED", blocking: true, required: true, reason: "conflicts", links: { self: {} } },
    ]);
    assert.equal(summary.mergeable, false);
    assert.deepEqual(summary.blocked_by, ["git_mergeability_check"]);
    assert.equal(summary.checks[1].reason, "conflicts");
    assert.equal(summary.checks[1].links, undefined);
    assert.equal(MergeabilityMapper.summary([]).mergeable, true);
  });
});
