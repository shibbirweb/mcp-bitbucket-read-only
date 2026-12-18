import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { BodyReader } from "../../../dist/bitbucket/BodyReader.js";

/** A stream delivered in the given chunks, to exercise chunk boundaries. */
const stream = (...chunks) =>
  new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(new TextEncoder().encode(chunk));
      }
      controller.close();
    },
  });

const reader = new BodyReader();

describe("head", () => {
  test("returns everything under the limit", async () => {
    const body = await reader.read(stream("abc", "def"), 10, "head");
    assert.deepEqual(body, { text: "abcdef", truncated: false, totalBytes: 6 });
  });

  test("cuts at the limit and reports truncation", async () => {
    const body = await reader.read(stream("abcd", "efgh", "ijkl"), 6, "head");
    assert.equal(body.text, "abcdef");
    assert.equal(body.truncated, true);
  });

  test("never ends on half a character", async () => {
    const body = await reader.read(stream("aé"), 2, "head");
    assert.equal(body.text, "a");
  });
});

describe("tail", () => {
  test("keeps the end", async () => {
    const body = await reader.read(stream("line1\n", "line2\n", "line3\n"), 8, "tail");
    assert.equal(body.text, "2\nline3\n");
    assert.equal(body.truncated, true);
    assert.equal(body.totalBytes, 18);
  });

  test("starts on a character boundary", async () => {
    const body = await reader.read(stream("éé"), 3, "tail");
    assert.equal(body.text, "é");
  });
});

test("a null body is empty", async () => {
  assert.deepEqual(await reader.read(null, 10, "head"), { text: "", truncated: false, totalBytes: 0 });
});
