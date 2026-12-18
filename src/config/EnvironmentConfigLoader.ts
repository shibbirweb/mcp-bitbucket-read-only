import {
  AccessTokenCredentials,
  AnonymousCredentials,
  ApiTokenCredentials,
  type Credentials,
} from "../domain/Credentials.js";
import { DEFAULT_LIMITS, type Limits } from "../domain/Limits.js";
import { RepoAllowlist, type RepoPattern } from "../domain/RepoAllowlist.js";
import type { AppConfig, ConfigurationLoader } from "./AppConfig.js";

type Environment = Readonly<Record<string, string | undefined>>;

/**
 * Reads configuration from environment variables.
 *
 * Nothing here is fatal. A server that exits during the handshake shows up in
 * an MCP client as "failed to start" with no reason, while a server that starts
 * and reports the problem in a tool result can be fixed in the same
 * conversation. Every problem therefore becomes a warning and a safe fallback.
 *
 * "Safe" is chosen per setting: a broken limit falls back to its default, but a
 * broken allowlist falls back to allowing nothing, never to allowing everything.
 *
 * The environment is a constructor argument, so tests pass an object literal.
 */
export class EnvironmentConfigLoader implements ConfigurationLoader {
  public static readonly DEFAULT_API_BASE_URL = "https://api.bitbucket.org/2.0";

  private static readonly LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

  constructor(private readonly env: Environment = process.env) {}

  public load(): AppConfig {
    const warnings: string[] = [];
    return {
      credentials: this.loadCredentials(warnings),
      allowlist: this.loadAllowlist(warnings),
      limits: this.loadLimits(warnings),
      apiBaseUrl: this.loadApiBaseUrl(warnings),
      warnings,
    };
  }

  private value(name: string): string | undefined {
    const raw = this.env[name]?.trim();
    return raw === undefined || raw === "" ? undefined : raw;
  }

  private loadCredentials(warnings: string[]): Credentials {
    const email = this.value("BITBUCKET_EMAIL");
    const apiToken = this.value("BITBUCKET_API_TOKEN");
    const accessToken = this.value("BITBUCKET_ACCESS_TOKEN");

    if (apiToken && email) {
      if (accessToken) {
        warnings.push("both BITBUCKET_API_TOKEN and BITBUCKET_ACCESS_TOKEN are set; using the API token");
      }
      return new ApiTokenCredentials(email, apiToken);
    }
    if (apiToken && !email) {
      warnings.push("BITBUCKET_API_TOKEN is set without BITBUCKET_EMAIL; an Atlassian API token needs the account email");
    }
    if (email && !apiToken && !accessToken) {
      warnings.push("BITBUCKET_EMAIL is set without BITBUCKET_API_TOKEN");
    }
    if (accessToken) {
      return new AccessTokenCredentials(accessToken);
    }
    warnings.push("no credentials configured; only public repositories can be read");
    return new AnonymousCredentials();
  }

  /**
   * BITBUCKET_REPO_URLS is the name the predecessor of this server used, kept
   * so an existing configuration works unchanged.
   */
  private loadAllowlist(warnings: string[]): RepoAllowlist {
    const raw = this.value("BITBUCKET_REPOS") ?? this.value("BITBUCKET_REPO_URLS");
    if (raw === undefined) {
      return new RepoAllowlist();
    }

    const patterns: RepoPattern[] = [];
    const seen = new Set<string>();
    for (const entry of raw.split(/[\s,]+/).filter((part) => part.length > 0)) {
      try {
        const pattern = RepoAllowlist.parsePattern(entry);
        const key = `${pattern.workspace}/${pattern.slug ?? "*"}`;
        if (!seen.has(key)) {
          seen.add(key);
          patterns.push(pattern);
        }
      } catch (error) {
        warnings.push(`BITBUCKET_REPOS: ${(error as Error).message} Skipped.`);
      }
    }

    if (patterns.length === 0) {
      warnings.push("BITBUCKET_REPOS has no valid entries, so no repository can be read");
    }
    return new RepoAllowlist(patterns, true);
  }

  private loadLimits(warnings: string[]): Limits {
    return {
      maxDiffBytes: this.positiveInt("BITBUCKET_MAX_DIFF_BYTES", DEFAULT_LIMITS.maxDiffBytes, warnings),
      maxFileBytes: this.positiveInt("BITBUCKET_MAX_FILE_BYTES", DEFAULT_LIMITS.maxFileBytes, warnings),
      maxLogBytes: this.positiveInt("BITBUCKET_MAX_LOG_BYTES", DEFAULT_LIMITS.maxLogBytes, warnings),
      maxPages: this.positiveInt("BITBUCKET_MAX_PAGES", DEFAULT_LIMITS.maxPages, warnings),
      timeoutMs: this.positiveInt("BITBUCKET_TIMEOUT_MS", DEFAULT_LIMITS.timeoutMs, warnings),
    };
  }

  private positiveInt(name: string, fallback: number, warnings: string[]): number {
    const raw = this.value(name);
    if (raw === undefined) {
      return fallback;
    }
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      warnings.push(`${name} must be a positive integer, got "${raw}"; using ${fallback}`);
      return fallback;
    }
    return parsed;
  }

  /**
   * Overridable so tests can point the server at a fake, and https-only
   * except on loopback, so a typo cannot send the token over plain http.
   */
  private loadApiBaseUrl(warnings: string[]): URL {
    const raw = this.value("BITBUCKET_API_BASE_URL");
    const fallback = new URL(EnvironmentConfigLoader.DEFAULT_API_BASE_URL);
    if (raw === undefined) {
      return fallback;
    }

    let url: URL;
    try {
      url = new URL(raw.replace(/\/+$/, ""));
    } catch {
      warnings.push(`BITBUCKET_API_BASE_URL "${raw}" is not a URL; using ${fallback.href}`);
      return fallback;
    }
    const loopback = EnvironmentConfigLoader.LOOPBACK_HOSTS.has(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
      warnings.push(`BITBUCKET_API_BASE_URL must use https (plain http only on localhost); using ${fallback.href}`);
      return fallback;
    }
    if (url.username || url.password || url.search || url.hash) {
      warnings.push(`BITBUCKET_API_BASE_URL must not carry credentials, a query or a fragment; using ${fallback.href}`);
      return fallback;
    }
    return url;
  }
}
