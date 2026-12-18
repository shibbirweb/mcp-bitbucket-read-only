import { test } from "node:test";
import assert from "node:assert/strict";
import { LineWindow } from "../../../dist/formatting/LineWindow.js";

const TEXT = Array.from({ length: 12 }, (_, index) => `line ${index + 1}`).join("\n") + "\n";

test("numbers every line by default, padded to the widest number", () => {
  const window = LineWindow.select(TEXT);
  assert.equal(window.total, 12);
  assert.match(window.text, /^ 1  line 1$/m);
  assert.match(window.text, /^12  line 12$/m);
});

test("selects an inclusive range", () => {
  const window = LineWindow.select(TEXT, 3, 4);
  assert.equal(window.text, "3  line 3\n4  line 4");
});

test("end past the file is clamped", () => {
  assert.equal(LineWindow.select(TEXT, 11, 99).last, 12);
});

test("bad ranges are refused", () => {
  assert.throws(() => LineWindow.select(TEXT, 5, 4), /end_line/);
  assert.throws(() => LineWindow.select(TEXT, 13), /past the end/);
});
