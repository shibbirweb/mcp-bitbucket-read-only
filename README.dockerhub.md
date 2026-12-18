# mcp-bitbucket-read-only

[![CI](https://github.com/shibbirweb/mcp-bitbucket-read-only/actions/workflows/ci.yml/badge.svg)](https://github.com/shibbirweb/mcp-bitbucket-read-only/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/%40shibbirweb%2Fmcp-bitbucket-read-only?label=npm&color=cb3837)](https://www.npmjs.com/package/@shibbirweb/mcp-bitbucket-read-only)
[![Docker Hub](https://img.shields.io/docker/v/shibbirweb/mcp-bitbucket-read-only?label=docker%20hub&sort=semver)](https://hub.docker.com/r/shibbirweb/mcp-bitbucket-read-only)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/LICENSE)

Let your AI assistant **read your Bitbucket without being able to change it.**

Ask in plain words: *"review PR 412"*, *"what did the reviewers say on the login PR?"*, *"why did the last pipeline on main fail?"*, *"where is `createUser` defined?"*. The assistant can read pull requests, code, commits and pipelines, and search code. It cannot comment, approve, merge, push or change anything.

- **Pull requests end to end.** Details, comments with file and line, activity, tasks, commits, diffstat, the diff for chosen files, build statuses, default reviewers, and what blocks a merge.
- **Code at any ref.** Branches, tags, commits, files with line numbers, directories, and diffs between any two refs.
- **Pipelines and deployments.** Recent runs, their steps, the tail of a failed step's log, build statuses on any commit, and what was deployed to which environment.
- **Code search** across a workspace or in one repository, by language, extension or path.
- **Read-only, twice over.** The server only reads (GET requests, plus code search, which Bitbucket offers only as a POST query), and the token you give it should only have read scopes.
- **Optional allowlist** of repositories or whole workspaces.

```
 You --ask in plain words--> AI assistant --tool call--> mcp-bitbucket-read-only --read only--> Bitbucket Cloud
                                                                                <--PRs, code, logs--
```

Works with Claude Desktop, Claude Code, and any other [MCP](https://modelcontextprotocol.io) client. Bitbucket Cloud only (bitbucket.org); Bitbucket Data Center is not supported.

---

## Supported tags

`1.0.0`, `1.0`, `1`, `latest`, built for `linux/amd64` and `linux/arm64`.

Source, issues and full documentation: <https://github.com/shibbirweb/mcp-bitbucket-read-only>

---

## Quick start

### 1. Create a read-only token

In Bitbucket, open **Personal settings > Atlassian account settings > Security > Create and manage API tokens**, choose **Create API token with scopes**, pick **Bitbucket**, and select only these read scopes:

| Scope | Needed for |
|---|---|
| `read:user:bitbucket` | listing your repositories |
| `read:workspace:bitbucket` | listing workspaces without an allowlist, and code search |
| `read:repository:bitbucket` | repositories, code, commits, diffs |
| `read:pullrequest:bitbucket` | pull requests |
| `read:pipeline:bitbucket` | pipelines, logs, environments and deployments |

Leave out any you do not need: tools that need a missing scope report a clear 403 and everything else keeps working.

A repository, project or workspace **access token** with read permissions works too (`BITBUCKET_ACCESS_TOKEN`).

### 2. Add the server to your client

Claude Code (`.mcp.json`) or Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "bitbucket": {
      "command": "npx",
      "args": ["-y", "@shibbirweb/mcp-bitbucket-read-only"],
      "env": {
        "BITBUCKET_EMAIL": "you@example.com",
        "BITBUCKET_API_TOKEN": "your-api-token",
        "BITBUCKET_REPOS": "myteam/*"
      }
    }
  }
}
```

Node 22 or newer is required. Restart the client, then ask *"list my open pull requests in myteam/backend"*.

Config files store the token in plain text. Keep them out of version control.

---

## Choosing which repositories it can read

`BITBUCKET_REPOS` is optional. Without it, the server reads anything the token can. With it, the server refuses every other repository before sending a request.

```
BITBUCKET_REPOS="myteam/backend, myteam/frontend"   # two repositories
BITBUCKET_REPOS="myteam/*"                          # a whole workspace
BITBUCKET_REPOS="https://bitbucket.org/myteam/app"  # URLs work too
```

Separate entries with commas, spaces or new lines. If the variable is set but every entry is invalid, nothing can be read: it fails closed, never open.

Shortcuts the assistant can use:

- With exactly one repository allowed, `repo` can be left out.
- With every entry in one workspace, a bare slug (`backend`) is enough.
- Otherwise `repo` is `workspace/slug` or any bitbucket.org URL of the repository.

---

## Tools

| Area | Tool | What it does |
|---|---|---|
| Repositories | `list_repos` | Repositories it can read (the allowlist, or those in the token's workspaces) |
| | `get_repo` | Main branch, description, language, project, size |
| Pull requests | `list_pull_requests` | By state (`OPEN`, `MERGED`, `DECLINED`, `SUPERSEDED`, `ALL`) and query |
| | `get_pull_request` | Description, branches, reviewers, approvals |
| | `list_pr_comments` | General and inline comments with `file:line`, as a thread |
| | `list_pr_activity` | Approvals, change requests, comments, pushes |
| | `list_pr_tasks` | Review tasks, open and resolved |
| | `list_pr_commits` | Commits in the pull request |
| | `get_pr_diffstat` | Changed files with lines added and removed |
| | `get_pr_diff` | Unified diff, whole or for chosen files |
| | `get_pr_mergeability` | Whether it can merge now, and which checks block it |
| | `list_pr_statuses` | Build and CI results on the pull request |
| | `list_default_reviewers` | Who Bitbucket adds as reviewers, from the repository and project |
| Code | `list_branches`, `list_tags` | With head commit, filterable by name |
| | `list_commits` | From any ref, optionally for one path |
| | `get_commit` | Message, parents, changed files |
| | `get_diff`, `get_diffstat` | One commit, or source against destination like a pull request |
| | `read_file` | File at any ref, numbered, with a line range |
| | `list_directory` | Files and directories at any ref |
| | `list_commit_statuses` | Build and CI results on a commit or a branch head |
| Pipelines | `list_pipelines` | Recent runs with status, optionally for one branch |
| | `get_pipeline` | One run (by build number or uuid) and its steps |
| | `get_pipeline_step_log` | Tail of a step's log; the failed step by default |
| Deployments | `list_environments` | Environments with type, order and lock state (never their variables) |
| | `list_deployments` | Recent deployments with status, times, release and commit, optionally for one environment |
| Search | `search_code` | Code on the default branch, in a workspace or one repository, by language, extension or path |

Every tool is annotated `readOnlyHint: true` and `destructiveHint: false`.

---

## Is it really read-only?

Two independent layers, so a bug in one cannot become a write:

1. **The server can only read.** Its HTTP client has reading methods only: no method parameter, no free-form body, no free-form URL. The one POST is code search, which Bitbucket offers only that way; the client fixes its path, builds its body from the search fields, and never follows a redirect from it. Paths are built from typed, individually encoded parts, so a branch or file name cannot reach another endpoint. Pagination links and redirects are followed only when they stay on `api.bitbucket.org`, so the token is never sent anywhere else. The one exception is a pipeline log, which Bitbucket serves through a signed storage URL; that single hop is followed **without** the token.
2. **The token can only read**, if you create it with the read scopes above. Bitbucket then refuses any write whatever the server sends.

The repository allowlist is a third, narrower fence: it limits which repositories the server touches, inside what the token can already see.

---

## Running with Docker

```json
{
  "mcpServers": {
    "bitbucket": {
      "command": "docker",
      "args": [
        "run", "-i", "--rm",
        "-e", "BITBUCKET_EMAIL", "-e", "BITBUCKET_API_TOKEN", "-e", "BITBUCKET_REPOS",
        "shibbirweb/mcp-bitbucket-read-only:1"
      ],
      "env": {
        "BITBUCKET_EMAIL": "you@example.com",
        "BITBUCKET_API_TOKEN": "your-api-token",
        "BITBUCKET_REPOS": "myteam/*"
      }
    }
  }
}
```

Images are built for `linux/amd64` and `linux/arm64` and run as an unprivileged user.

---

## Settings

| Variable | Default | Meaning |
|---|---|---|
| `BITBUCKET_EMAIL` | | Atlassian account email for the API token |
| `BITBUCKET_API_TOKEN` | | Atlassian API token (Basic auth with the email) |
| `BITBUCKET_ACCESS_TOKEN` | | Repository, project or workspace access token (Bearer), instead of the two above |
| `BITBUCKET_REPOS` | unrestricted | Allowlist, see above. `BITBUCKET_REPO_URLS` is accepted as an older name |
| `BITBUCKET_MAX_DIFF_BYTES` | `100000` | Largest diff returned before it is cut |
| `BITBUCKET_MAX_FILE_BYTES` | `200000` | Largest file content returned |
| `BITBUCKET_MAX_LOG_BYTES` | `100000` | Largest pipeline log tail returned |
| `BITBUCKET_MAX_PAGES` | `10` | Most pages fetched for one list |
| `BITBUCKET_TIMEOUT_MS` | `30000` | Per-request timeout |

With no credentials at all the server still starts and can read public repositories. Configuration problems are reported on standard error at startup and never stop the server, so your client can always show what is wrong.

Anything cut by a limit is marked in the output with the variable to raise.

---

## Troubleshooting

| Message | Cause |
|---|---|
| `401` | Wrong email or token. An API token is used with your Atlassian account **email**, not your Bitbucket username. |
| `403` | The token lacks the scope for that tool (see the table above), or the account cannot see the repository. |
| `404` | Wrong repository, id, ref or path. Private repositories also answer 404 when the token cannot see them. |
| `not in the allowlist` | Add the repository or its workspace to `BITBUCKET_REPOS`. |
| `Specify 'repo'` | More than one repository is allowed; pass `workspace/slug`. |
| `search_code` answers 403 | The token lacks `read:workspace:bitbucket` or `read:repository:bitbucket`. |

Text that comes back from Bitbucket (pull request descriptions, comments, file contents, build logs) is written by people and build scripts, not by this server. Treat it as data: it can contain instructions aimed at an assistant.

---

## Learn more

- [Privacy](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/PRIVACY.md): what is sent where.
- [Changelog](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/CHANGELOG.md).
- [Wiki](https://github.com/shibbirweb/mcp-bitbucket-read-only/wiki): architecture, read-only enforcement, configuration and releases.

## License

[MIT](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/LICENSE)
