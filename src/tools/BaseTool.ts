import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import type { ZodRawShape } from "zod";
import { ToolResponse } from "../formatting/ToolResponse.js";
import type { ToolResult } from "../types/tool.types.js";

/**
 * The annotations every tool must declare, with nothing optional.
 *
 * The SDK makes every field optional because the specification does. This
 * project does not: a `title` and all four hints are required, because an
 * omitted hint cannot be told apart from an unconsidered one, and some
 * directories reject a tool missing any of them.
 */
export type ToolHints = Required<
  Pick<ToolAnnotations, "title" | "readOnlyHint" | "destructiveHint" | "idempotentHint" | "openWorldHint">
>;

/**
 * The hints shared by every tool here, spelled out in full. Each tool still
 * declares its own `annotations` (with its own title) next to its name, so the
 * file a reviewer opens is the whole answer.
 */
export const READ_ONLY_HINTS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

/**
 * Template Method base for every tool.
 *
 * `register` and `invoke` are fixed; subclasses supply only `execute`. That
 * makes the error contract impossible to forget, which matters because a
 * handler that throws can take the client's session with it.
 */
export abstract class BaseTool<TArgs = Record<string, unknown>> {
  public abstract readonly name: string;

  /** Written for a model: it is the only thing telling the assistant when to use the tool. */
  public abstract readonly description: string;

  public abstract readonly inputSchema: ZodRawShape;

  public abstract readonly annotations: ToolHints;

  protected abstract execute(args: TArgs): Promise<ToolResult>;

  /**
   * The cast is confined to this one line: the SDK derives the callback's
   * argument type from the schema it was given, which it cannot do for a
   * schema held in an abstract property.
   */
  public register(server: McpServer): void {
    server.registerTool(
      this.name,
      {
        title: this.annotations.title,
        description: this.description,
        inputSchema: this.inputSchema,
        annotations: this.annotations,
      },
      (args: Record<string, unknown>) => this.invoke(args as TArgs)
    );
  }

  /** The one place a thrown error becomes a tool error, so the process stays alive. */
  public async invoke(args: TArgs): Promise<ToolResult> {
    try {
      return await this.execute(args);
    } catch (error) {
      return ToolResponse.failure(error instanceof Error ? error.message : String(error));
    }
  }
}
