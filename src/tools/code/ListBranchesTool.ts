import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListRefsTool } from "./ListRefsTool.js";

export class ListBranchesTool extends ListRefsTool {
  protected readonly kind = "branches";
  public readonly name = "list_branches";
  public readonly description = "List branches with their head commit, most recently committed first.";
  public readonly annotations: ToolHints = { title: "List branches", ...READ_ONLY_HINTS };
}
