import { readFileSync } from "node:fs";

/**
 * Reads the version clients see in the MCP handshake from `package.json`.
 *
 * A literal in the server class would be a second place to bump at release
 * time, and the one that silently wins when it is forgotten. `package.json` is
 * present in every distribution: the npm tarball, the runtime image and a
 * local checkout.
 */
export class PackageVersionLoader {
  /** Reported when `package.json` cannot be read: obviously wrong, but not fatal. */
  public static readonly UNKNOWN_VERSION = "0.0.0";

  /** Resolved from this module, so it does not depend on the launch directory. */
  constructor(private readonly packageJsonUrl: URL = new URL("../../package.json", import.meta.url)) {}

  public load(): string {
    try {
      const version = JSON.parse(readFileSync(this.packageJsonUrl, "utf8")).version;
      return typeof version === "string" && version.length > 0 ? version : PackageVersionLoader.UNKNOWN_VERSION;
    } catch {
      return PackageVersionLoader.UNKNOWN_VERSION;
    }
  }
}
