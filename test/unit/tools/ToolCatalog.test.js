import { test } from "node:test";
import assert from "node:assert/strict";
import { ApplicationFactory } from "../../../dist/ApplicationFactory.js";
import { EnvironmentConfigLoader } from "../../../dist/config/EnvironmentConfigLoader.js";

const tools = new ApplicationFactory().createTools(new EnvironmentConfigLoader({}).load(), "0.0.0");

test("names are unique snake_case", () => {
  const names = tools.map((tool) => tool.name);
  assert.equal(new Set(names).size, names.length);
  for (const name of names) {
    assert.match(name, /^[a-z]+(_[a-z]+)*$/);
  }
});

test("every tool declares itself read-only, non-destructive, with a title", () => {
  for (const tool of tools) {
    assert.equal(tool.annotations.readOnlyHint, true, tool.name);
    assert.equal(tool.annotations.destructiveHint, false, tool.name);
    assert.equal(tool.annotations.idempotentHint, true, tool.name);
    assert.equal(tool.annotations.openWorldHint, true, tool.name);
    assert.ok(tool.annotations.title.length > 0, tool.name);
  }
});

test("every description leads with a reading verb", () => {
  for (const tool of tools) {
    assert.match(tool.description, /^(List|Get|Read|Search) /, tool.name);
  }
});
