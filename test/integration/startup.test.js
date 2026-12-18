import { test } from "node:test";
import assert from "node:assert/strict";
import { McpClient } from "../helpers/client.js";

/**
 * Misconfiguration must never stop the handshake: an MCP client cannot show
 * why a process died, but it can show a tool result that explains the problem.
 */
test("starts with no configuration at all and reports it on stderr", async () => {
  const client = new McpClient({
    BITBUCKET_EMAIL: "",
    BITBUCKET_API_TOKEN: "",
    BITBUCKET_ACCESS_TOKEN: "",
    BITBUCKET_REPOS: "",
    BITBUCKET_REPO_URLS: "",
  });
  try {
    const info = await client.initialize();
    assert.equal(info.serverInfo.name, "bitbucket-read-only");
    const tools = await client.listTools();
    assert.equal(tools.length, 28);
    const { text, isError } = await client.call("get_repo", {});
    assert.equal(isError, true);
    assert.match(text, /workspace\/slug/);
    assert.match(client.stderr, /only public repositories/);
  } finally {
    await client.close();
  }
});

test("reports its version from package.json", async () => {
  const client = new McpClient({});
  try {
    const info = await client.initialize();
    const { version } = (await import("../../package.json", { with: { type: "json" } })).default;
    assert.equal(info.serverInfo.version, version);
  } finally {
    await client.close();
  }
});
