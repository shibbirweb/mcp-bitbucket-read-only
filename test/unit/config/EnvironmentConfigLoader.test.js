import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { EnvironmentConfigLoader } from "../../../dist/config/EnvironmentConfigLoader.js";

/** The environment is a constructor argument, so each case is an object literal. */
const load = (env) => new EnvironmentConfigLoader(env).load();

describe("credentials", () => {
  test("email and API token become Basic auth", () => {
    const config = load({ BITBUCKET_EMAIL: "a@b.c", BITBUCKET_API_TOKEN: "zq9secret" });
    assert.equal(config.credentials.authorizationHeader(), `Basic ${Buffer.from("a@b.c:zq9secret").toString("base64")}`);
    assert.doesNotMatch(config.credentials.describe(), /zq9secret/);
  });

  test("an access token becomes Bearer auth", () => {
    const config = load({ BITBUCKET_ACCESS_TOKEN: "xyz" });
    assert.equal(config.credentials.authorizationHeader(), "Bearer xyz");
    assert.doesNotMatch(config.credentials.describe(), /xyz/);
  });

  test("an API token without email is a warning, not a crash", () => {
    const config = load({ BITBUCKET_API_TOKEN: "tok" });
    assert.equal(config.credentials.authorizationHeader(), null);
    assert.ok(config.warnings.some((warning) => /needs the account email/.test(warning)));
  });

  test("no credentials means anonymous, with a warning", () => {
    const config = load({});
    assert.equal(config.credentials.authorizationHeader(), null);
    assert.ok(config.warnings.some((warning) => /public repositories/.test(warning)));
  });

  test("no warning ever contains a secret", () => {
    const config = load({ BITBUCKET_API_TOKEN: "s3cret", BITBUCKET_ACCESS_TOKEN: "s3cret2" });
    assert.ok(config.warnings.every((warning) => !warning.includes("s3cret")));
  });
});

describe("allowlist", () => {
  test("unset means unrestricted", () => {
    assert.equal(load({}).allowlist.isRestricted, false);
  });

  test("accepts commas, spaces and newlines, and removes duplicates", () => {
    const config = load({ BITBUCKET_REPOS: "team/app, team/*\nhttps://bitbucket.org/team/app" });
    assert.equal(config.allowlist.describe(), "team/app, team/*");
  });

  test("the legacy BITBUCKET_REPO_URLS name still works", () => {
    const config = load({ BITBUCKET_REPO_URLS: "https://bitbucket.org/team/app" });
    assert.equal(config.allowlist.describe(), "team/app");
  });

  test("bad entries are skipped with a warning", () => {
    const config = load({ BITBUCKET_REPOS: "team/app,nonsense" });
    assert.equal(config.allowlist.describe(), "team/app");
    assert.equal(config.warnings.filter((warning) => /BITBUCKET_REPOS/.test(warning)).length, 1);
  });

  test("set but entirely invalid fails closed", () => {
    const config = load({ BITBUCKET_REPOS: "nonsense" });
    assert.equal(config.allowlist.isRestricted, true);
    assert.equal(config.allowlist.explicitRepos().length, 0);
  });
});

describe("limits and base URL", () => {
  test("defaults apply when unset", () => {
    const config = load({});
    assert.equal(config.limits.maxDiffBytes, 100000);
    assert.equal(config.apiBaseUrl.href, "https://api.bitbucket.org/2.0");
  });

  test("a bad number falls back with a warning", () => {
    const config = load({ BITBUCKET_MAX_PAGES: "-3" });
    assert.equal(config.limits.maxPages, 10);
    assert.ok(config.warnings.some((warning) => /BITBUCKET_MAX_PAGES/.test(warning)));
  });

  test("plain http is accepted only on loopback", () => {
    assert.equal(load({ BITBUCKET_API_BASE_URL: "http://127.0.0.1:9999/2.0" }).apiBaseUrl.host, "127.0.0.1:9999");
    const remote = load({ BITBUCKET_API_BASE_URL: "http://example.com/2.0" });
    assert.equal(remote.apiBaseUrl.host, "api.bitbucket.org");
    assert.ok(remote.warnings.some((warning) => /https/.test(warning)));
  });
});
