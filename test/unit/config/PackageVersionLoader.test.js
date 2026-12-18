import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PackageVersionLoader } from "../../../dist/config/PackageVersionLoader.js";

const loadFrom = (contents) => {
  const file = join(mkdtempSync(join(tmpdir(), "mcp-bb-version-")), "package.json");
  writeFileSync(file, contents);
  return new PackageVersionLoader(pathToFileURL(file)).load();
};

test("reads the version field", () => {
  assert.equal(loadFrom('{"version":"9.8.7"}'), "9.8.7");
});

test("falls back when the file is broken or has no version", () => {
  assert.equal(loadFrom("not json"), PackageVersionLoader.UNKNOWN_VERSION);
  assert.equal(loadFrom("{}"), PackageVersionLoader.UNKNOWN_VERSION);
});

test("the default location is this package's own package.json", () => {
  const actual = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")).version;
  assert.equal(new PackageVersionLoader().load(), actual);
});
