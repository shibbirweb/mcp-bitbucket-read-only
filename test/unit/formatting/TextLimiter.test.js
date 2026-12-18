import { test } from "node:test";
import assert from "node:assert/strict";
import { TextLimiter } from "../../../dist/formatting/TextLimiter.js";
import { TruncationNote } from "../../../dist/formatting/TruncationNote.js";

test("short text is untouched", () => {
  assert.deepEqual(TextLimiter.head("abc", 10), { text: "abc", truncated: false, totalBytes: 3 });
});

test("long text is cut on a character boundary", () => {
  const body = TextLimiter.head("abé", 3);
  assert.equal(body.text, "ab");
  assert.equal(body.truncated, true);
  assert.equal(body.totalBytes, 4);
});

test("the note names the limit and only appears when cut", () => {
  assert.equal(TruncationNote.append({ text: "x", truncated: false, totalBytes: 1 }, "Diff", "LIMIT", "hint"), "x");
  assert.match(TruncationNote.append({ text: "x", truncated: true, totalBytes: 9 }, "Diff", "LIMIT", "hint"), /Diff truncated: showing 1 of 9 bytes \(LIMIT\)\. hint/);
});
