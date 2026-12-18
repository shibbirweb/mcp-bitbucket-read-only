# Privacy Policy

Last updated: 14 October 2026

This policy covers `mcp-bitbucket-read-only`, distributed as the npm package `@shibbirweb/mcp-bitbucket-read-only` and the Docker image `shibbirweb/mcp-bitbucket-read-only`.

The short version: the server runs on your machine, talks to the Bitbucket Cloud API with the credentials you give it, and to nothing else. It listens on no network port. It collects nothing, sends nothing to the author, and writes nothing to disk.

## What the server sends, and where

Only read requests to the Bitbucket Cloud API (`https://api.bitbucket.org/2.0`), authenticated with the token you configured. They are GET requests, except code search, which Bitbucket offers only as a POST carrying your search text and filters. One more exception: a pipeline step log is served by Bitbucket through a redirect to a signed storage URL, and the server follows that single redirect **without** your token, because the signature in the URL is its authorisation.

There is no telemetry, no analytics, no crash reporting, no update check and no licence check. The author receives no data about you, your repositories or your usage, and has no way to. The runtime dependencies are the MCP SDK and a validation library; HTTP uses Node's built-in `fetch`.

## What leaves your machine through the assistant

When your AI assistant calls a tool, the result goes back to the assistant. If that assistant is a hosted model, **pull requests, comments, diffs, file contents, build logs and search results returned by a tool are sent to the model provider along with the rest of your conversation**, under their privacy policy, not this one.

This server cannot prevent that, and neither can any other MCP server. What you can do:

- Give the token access only to repositories you are willing to share, or set `BITBUCKET_REPOS`.
- Remember that build logs and files can contain secrets that were committed or printed by mistake.

The read-only guarantee protects your repositories from being *changed*. It does not stop them from being *read*, which is the point of the tool.

## Tool descriptions

Every tool's description states what the tool does and stops there. None contains instructions to the assistant about unrelated actions, hidden text, or any attempt to influence behaviour beyond choosing the right tool. Every tool declares `readOnlyHint: true` and `destructiveHint: false`, and the HTTP client behind them can only send GET requests. The tool list is fixed at build time; nothing is fetched at runtime that could change a description.

## Credentials

Credentials are read from environment variables at startup, held in memory for the life of the process, and never written to disk. They are sent only to the configured API origin. Log lines and error messages describe the credentials by kind and email only, never the token, and errors about unreachable hosts name the host, never a full URL.

MCP client configuration files such as `claude_desktop_config.json` and `.mcp.json` store whatever you put in them in plain text. Keep them out of version control.

## Logs

Diagnostics go to standard error: configuration warnings, which credential kind is in use, the allowlist, and a startup line. No tokens, no request content, no response data. Standard error is captured by your MCP client, so where those lines end up is decided by that client.

## Contact

Questions or concerns: open an issue at <https://github.com/shibbirweb/mcp-bitbucket-read-only/issues>.
