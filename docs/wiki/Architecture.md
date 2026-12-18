# Architecture

TypeScript, ESM, Node 22, no framework. Every class takes its collaborators through its constructor, and one composition root wires them, so each piece is testable with fakes.

```mermaid
flowchart TD
    IDX["index.ts"] --> AF["ApplicationFactory<br/>composition root"]
    AF --> CFG["EnvironmentConfigLoader<br/>credentials, allowlist, limits"]
    AF --> SRV["McpBitbucketServer<br/>stdio lifetime"]
    AF --> TOOLS["28 tools"]
    TOOLS --> RT["RepoTool<br/>resolve + allowlist check"]
    RT --> RES["RepoResolver + RepoAllowlist"]
    TOOLS --> HELP["RefResolver, DiffReader,<br/>DiffSpec, PipelineLocator"]
    TOOLS --> CL["BitbucketReader<br/>(HttpBitbucketClient)"]
    HELP --> CL
    CL --> GUARD["OriginGuard"]
    CL --> BODY["BodyReader"]
    CL --> API[("api.bitbucket.org")]
```

## Layers

| Folder | Holds |
| --- | --- |
| `src/config/` | Reading the environment into an `AppConfig`, and the package version |
| `src/domain/` | `RepoRef`, `RepoAllowlist`, `RepoResolver`, `Credentials`, `Limits`. No I/O |
| `src/bitbucket/` | The HTTP client, path builder, origin guard, body reader, ref resolver, diff reader, and `mappers/` that turn API objects into tool output |
| `src/tools/` | One class per tool, grouped by area, plus `BaseTool` and `RepoTool` |
| `src/formatting/` | Tool result envelopes, diff filtering, line windows, truncation notes |
| `src/server/` | The MCP server's lifetime |
| `src/errors/` | Errors whose messages name the fix |

## Patterns

- **Template Method.** `BaseTool.invoke` turns any thrown error into a tool error, so no tool can crash the session. `RepoTool.execute` resolves and allowlist-checks the repository before the subclass's `read` runs, so no tool can forget to.
- **Interface for the outside world.** Tools depend on `BitbucketReader`, which has only reading methods. `HttpBitbucketClient` is the one implementation, and tests substitute fakes.
- **Immutable value objects.** `ApiPath` and `RepoRef` validate on construction and never change, so a value that exists is a valid one.
- **Mappers.** Each Bitbucket entity has a mapper with static functions that read only the fields they need and default the rest to null, so a field Bitbucket drops degrades one value instead of failing a call.

## Adding a tool

1. One class in `src/tools/<area>/`, named after the tool, extending `RepoTool` (or `BaseTool` when it is not about one repository).
2. Declare `name`, a `description` written for a model that starts with List, Get, Read or Search, an `inputSchema`, and `annotations` with a title and `...READ_ONLY_HINTS`.
3. Build every path with `ApiPath`, and resolve refs with `RefResolver` before putting them in a path.
4. Register it in `ApplicationFactory.createTools`.
5. Add a route to the integration fake if the behaviour is worth proving end to end, and bump the tool count in the tests and README.
