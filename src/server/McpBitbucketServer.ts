import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { BaseTool } from "../tools/BaseTool.js";

/**
 * Owns the MCP server's lifetime.
 *
 * Takes tools already constructed, so this class knows nothing about Bitbucket
 * or which tools exist. Wiring is the composition root's job; running is this
 * one's.
 */
export class McpBitbucketServer {
  public static readonly NAME = "bitbucket-read-only";

  private readonly server: McpServer;

  /** `version` has no default: the composition root reads it from package.json. */
  constructor(
    private readonly tools: readonly BaseTool<never>[],
    private readonly logger: (message: string) => void,
    version: string
  ) {
    this.server = new McpServer({ name: McpBitbucketServer.NAME, version });
  }

  public async start(): Promise<void> {
    // Before the transport connects, so a tools/list sent straight after the
    // handshake can be answered.
    for (const tool of this.tools) {
      tool.register(this.server);
    }

    process.on("SIGINT", () => process.exit(0));
    process.on("SIGTERM", () => process.exit(0));

    await this.server.connect(new StdioServerTransport());

    // stderr, always: on stdio stdout carries JSON-RPC and one stray byte
    // corrupts the stream.
    this.logger(`running (read-only), ${this.tools.length} tools`);
  }
}
