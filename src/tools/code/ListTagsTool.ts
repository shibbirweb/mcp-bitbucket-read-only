import { READ_ONLY_HINTS, type ToolHints } from "../BaseTool.js";
import { ListRefsTool } from "./ListRefsTool.js";

export class ListTagsTool extends ListRefsTool {
  protected readonly kind = "tags";
  public readonly name = "list_tags";
  public readonly description = "List tags with the commit each points to, most recent first.";
  public readonly annotations: ToolHints = { title: "List tags", ...READ_ONLY_HINTS };
}
