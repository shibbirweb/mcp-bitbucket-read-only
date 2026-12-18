import { z } from "zod";
import { ApiPath } from "../../bitbucket/ApiPath.js";
import type { BitbucketReader } from "../../bitbucket/BitbucketReader.js";
import type { Raw } from "../../bitbucket/mappers/Raw.js";
import type { RefResolver } from "../../bitbucket/RefResolver.js";
import type { Limits } from "../../domain/Limits.js";
import type { RepoRef } from "../../domain/RepoRef.js";
import type { RepoResolver } from "../../domain/RepoResolver.js";
import { InvalidArgumentError } from "../../errors/InvalidArgumentError.js";
import { LineWindow } from "../../formatting/LineWindow.js";
import { ToolResponse } from "../../formatting/ToolResponse.js";
import type { ToolResult } from "../../types/tool.types.js";
import { Arguments } from "../Arguments.js";
import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { RepoTool } from "../RepoTool.js";

interface Args {
  readonly repo?: string;
  readonly path: string;
  readonly ref?: string;
  readonly start_line?: number;
  readonly end_line?: number;
}

/**
 * Reads a file's text with line numbers.
 *
 * Asks for the file's metadata first: it says whether the path is a
 * directory, and its size, before any content is downloaded. A NUL byte in the
 * content is the same test git uses to call a file binary, and a binary file
 * is described rather than dumped into the conversation.
 */
export class ReadFileTool extends RepoTool<Args> {
  private static readonly BINARY_PROBE = 8_000;

  public readonly name = "read_file";
  public readonly description =
    "Read a file from the repository at a branch, tag or commit, with line numbers. Use start_line and end_line for part of a large file.";
  public readonly inputSchema = {
    repo: RepoTool.repoArg,
    path: z.string().min(1).describe("File path from the repository root, e.g. src/index.ts."),
    ref: Arguments.ref,
    start_line: z.number().int().min(1).optional().describe("First line to return (1-based)."),
    end_line: z.number().int().min(1).optional().describe("Last line to return (inclusive)."),
  };
  public readonly annotations: ToolHints = { title: "Read file", ...READ_ONLY_HINTS };

  constructor(
    client: BitbucketReader,
    resolver: RepoResolver,
    private readonly refs: RefResolver,
    private readonly limits: Limits
  ) {
    super(client, resolver);
  }

  protected async read(repo: RepoRef, args: Args): Promise<ToolResult> {
    const ref = await this.refs.resolve(repo, args.ref);
    const file = ApiPath.repo(repo, "src", ref.hash).filePath(args.path);

    const meta = await this.client.getJson<Raw>(file.query({ format: "meta" }));
    if (meta.type === "commit_directory") {
      throw new InvalidArgumentError(`${args.path} is a directory. Use list_directory.`);
    }

    const body = await this.client.getText(file, { maxBytes: this.limits.maxFileBytes, keep: "head" });
    const size = typeof meta.size === "number" ? meta.size : body.totalBytes;
    const header = `${args.path} @ ${ref.name} (${ref.hash.slice(0, 12)})`;

    if (body.text.slice(0, ReadFileTool.BINARY_PROBE).includes("\u0000")) {
      return ToolResponse.text(`${header}\nBinary file (${size ?? "unknown"} bytes), not shown.`);
    }

    const windowed = this.window(body.text, body.truncated, args);
    const lines = `lines ${windowed.first}-${windowed.last} of ${windowed.total}${body.truncated ? "+" : ""}`;
    const note = body.truncated && windowed.last >= windowed.total
      ? `\n\n[File truncated at ${this.limits.maxFileBytes} of ${size ?? "?"} bytes (BITBUCKET_MAX_FILE_BYTES); lines past ${windowed.total} are not available.]`
      : "";
    return ToolResponse.text(`${header}, ${lines}\n\n${windowed.text}${note}`);
  }

  /**
   * When the download was cut, the last line may be partial, so it is dropped,
   * and a start line past the cut is reported as the limit's doing rather than
   * as the end of the file.
   */
  private window(text: string, truncated: boolean, args: Args) {
    const usable = truncated ? text.slice(0, Math.max(text.lastIndexOf("\n"), 0)) : text;
    const available = usable.split("\n").length;
    if (truncated && args.start_line !== undefined && args.start_line > available) {
      throw new InvalidArgumentError(
        `Only the first ${available} lines are within BITBUCKET_MAX_FILE_BYTES (${this.limits.maxFileBytes} bytes); line ${args.start_line} is past that.`
      );
    }
    return LineWindow.select(usable, args.start_line, args.end_line);
  }
}
