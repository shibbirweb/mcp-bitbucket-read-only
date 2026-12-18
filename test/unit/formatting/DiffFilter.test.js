import { test } from "node:test";
import assert from "node:assert/strict";
import { DiffFilter } from "../../../dist/formatting/DiffFilter.js";

const DIFF = [
  "diff --git a/src/a.ts b/src/a.ts",
  "--- a/src/a.ts",
  "+++ b/src/a.ts",
  "@@ -1 +1 @@",
  "-old",
  "+new",
  "diff --git a/docs/readme.md b/docs/readme.md",
  "@@ -1 +1 @@",
  "+doc",
  "diff --git a/src/old.ts b/src/renamed.ts",
  "rename from src/old.ts",
  "",
].join("\n");

test("keeps only the requested file, with its hunks", () => {
  const { text, matched } = DiffFilter.select(DIFF, ["src/a.ts"]);
  assert.deepEqual(matched, ["src/a.ts"]);
  assert.match(text, /\+new/);
  assert.doesNotMatch(text, /doc/);
});

test("a trailing slash selects a directory", () => {
  const { matched } = DiffFilter.select(DIFF, ["src/"]);
  assert.deepEqual(matched, ["src/a.ts", "src/renamed.ts"]);
});

test("a rename matches by either name", () => {
  assert.deepEqual(DiffFilter.select(DIFF, ["src/old.ts"]).matched, ["src/renamed.ts"]);
});

test("nothing matching gives nothing", () => {
  assert.deepEqual(DiffFilter.select(DIFF, ["missing.ts"]), { text: "", matched: [] });
});
