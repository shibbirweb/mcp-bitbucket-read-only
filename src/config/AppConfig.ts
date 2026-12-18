import type { Credentials } from "../domain/Credentials.js";
import type { Limits } from "../domain/Limits.js";
import type { RepoAllowlist } from "../domain/RepoAllowlist.js";

/** Everything the server needs from its environment, already validated. */
export interface AppConfig {
  readonly credentials: Credentials;
  readonly allowlist: RepoAllowlist;
  readonly limits: Limits;
  /** The API root, e.g. https://api.bitbucket.org/2.0. Always ends without a slash. */
  readonly apiBaseUrl: URL;
  /** Problems found while loading, reported once at startup. Never fatal. */
  readonly warnings: string[];
}

export interface ConfigurationLoader {
  load(): AppConfig;
}
