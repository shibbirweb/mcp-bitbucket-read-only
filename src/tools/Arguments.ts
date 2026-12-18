import { z } from "zod";

/** Schema pieces shared by several tools, so the same argument reads the same everywhere. */
export class Arguments {
  public static readonly prId = z.number().int().positive().describe("Pull request id (the number in its URL).");

  public static limit(defaultValue: number, max = 100) {
    return z
      .number()
      .int()
      .min(1)
      .max(max)
      .default(defaultValue)
      .describe(`Most items to return (1 to ${max}, default ${defaultValue}).`);
  }

  public static readonly ref = z
    .string()
    .min(1)
    .optional()
    .describe("Branch, tag or commit hash. Defaults to the repository's main branch.");

  public static readonly query = z
    .string()
    .optional()
    .describe('Bitbucket query language filter, e.g. author.nickname = "alice" AND updated_on > 2026-01-01.');
}
