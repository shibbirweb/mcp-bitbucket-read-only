# mcp-bitbucket-read-only

[![CI](https://github.com/shibbirweb/mcp-bitbucket-read-only/actions/workflows/ci.yml/badge.svg)](https://github.com/shibbirweb/mcp-bitbucket-read-only/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/%40shibbirweb%2Fmcp-bitbucket-read-only?label=npm&color=cb3837)](https://www.npmjs.com/package/@shibbirweb/mcp-bitbucket-read-only)
[![npm downloads](https://img.shields.io/npm/dm/%40shibbirweb%2Fmcp-bitbucket-read-only?style=flat&label=npm%20downloads)](https://www.npmjs.com/package/@shibbirweb/mcp-bitbucket-read-only)
[![Docker Hub](https://img.shields.io/docker/v/shibbirweb/mcp-bitbucket-read-only?label=docker%20hub&sort=semver)](https://hub.docker.com/r/shibbirweb/mcp-bitbucket-read-only)
[![Docker pulls](https://img.shields.io/docker/pulls/shibbirweb/mcp-bitbucket-read-only?style=flat)](https://hub.docker.com/r/shibbirweb/mcp-bitbucket-read-only)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/LICENSE)

Let your AI assistant **read your Bitbucket without being able to change it.**

Point it at Bitbucket Cloud, then just ask in plain words: *"review PR 412"*, *"what did the reviewers say on the login PR?"*, *"why did the last pipeline on main fail?"*, *"what is on production right now?"*, *"where is `createUser` defined?"*. It can read pull requests, code, commits, pipelines and deployments, and search code. It cannot comment, approve, merge, push or change anything.

- **Pull requests end to end.** Details, comments with file and line, activity, tasks, commits, the diff for chosen files, build results, and what blocks a merge.
- **Code at any branch, tag or commit.** Files with line numbers, directories, commits, and the diff between any two refs.
- **Pipelines and deployments.** Recent runs, the log of the step that failed, build results on any commit, and what was deployed where.
- **Code search** across a workspace or in one repository, by language, file extension or path.
- **Read-only, twice over.** The server can only read, and the token you give it should only have read scopes.
- **An optional allowlist** of repositories or whole workspaces; everything else is refused before a request is sent.

```
 You --ask in plain words--> AI assistant --tool call--> mcp-bitbucket-read-only --read only--> Bitbucket Cloud
                                                                                 <--PRs, code, logs--
```

Works with Claude Desktop, Claude Code, and any other [MCP](https://modelcontextprotocol.io) client. Bitbucket Cloud (bitbucket.org) only; Bitbucket Data Center is not supported.

## Supported tags

`1.1.0`, `1.1`, `1`, `latest`, built for `linux/amd64` and `linux/arm64`.

Source, issues and full documentation: <https://github.com/shibbirweb/mcp-bitbucket-read-only>

---

## Quick start

**1. Have Node.js 22 or newer** (`node --version`), or Docker.

**2. Create a read-only API token.** In Bitbucket, open your avatar, **Account settings**, **Security**, **Create and manage API tokens**, then **Create API token with scopes**. Choose the **Bitbucket** app and tick only these read scopes:

| Scope | Lets the assistant read |
| --- | --- |
| `read:repository:bitbucket` | Repositories, code, commits, diffs, build statuses |
| `read:pullrequest:bitbucket` | Pull requests, comments, tasks, default reviewers |
| `read:pipeline:bitbucket` | Pipelines, step logs, environments and deployments |
| `read:workspace:bitbucket` | Your workspaces (for `list_repos` without an allowlist) and code search |

Copy the token when it is shown; Bitbucket shows it once. More options, including repository access tokens, are in the [Tokens and Access guide](https://github.com/shibbirweb/mcp-bitbucket-read-only/wiki/Tokens-and-Access).

**3. Add the server to your client.** For Claude Desktop, edit `claude_desktop_config.json` (Settings, Developer, Edit Config). For Claude Code, create `.mcp.json` in your project:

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

`BITBUCKET_EMAIL` is your Atlassian account email, not your Bitbucket username. `BITBUCKET_REPOS` is optional; leave it out to read everything the token can.

**4. Restart the client once, and ask away:**

> "List the open pull requests in myteam/backend."
> "Review PR 412: what changed, and is anything risky?"
> "Why did the last pipeline on main fail?"

That's it. The config file holds your token in plain text, so keep it out of version control.

---

## What you can ask

| You want to | Ask something like | Tools it uses |
| --- | --- | --- |
| Review a pull request | "Review PR 412. Start with the files that changed." | `get_pull_request`, `get_pr_diffstat`, `get_pr_diff` |
| Catch up on a discussion | "What did the reviewers say on PR 412, and is anything unresolved?" | `list_pr_comments`, `list_pr_tasks`, `list_pr_activity` |
| Know if it can merge | "Can PR 412 merge? Did its build pass?" | `get_pr_mergeability`, `list_pr_statuses` |
| Debug a pipeline | "Why did the last pipeline on main fail?" | `list_pipelines`, `get_pipeline_step_log` |
| Check a release | "What is on production right now, and from which commit?" | `list_deployments`, `list_environments` |
| Read code at any ref | "Show `src/auth/login.ts` on the release/2.0 branch." | `read_file`, `list_directory` |
| Compare two refs | "What changed between master and develop?" | `get_diffstat`, `get_diff` |
| Find code | "Where is `createUser` called in the PHP code?" | `search_code` |
| Trace history | "Who last changed `config/app.php`, and why?" | `list_commits`, `get_commit` |

The [Using the Tools guide](https://github.com/shibbirweb/mcp-bitbucket-read-only/wiki/Using-the-Tools) lists all 28 tools, their arguments, and more examples.

---

## All 28 tools

| Area | Tool | What it does |
| --- | --- | --- |
| Repositories | `list_repos` | Repositories it can read: the allowlist, or those in the token's workspaces |
| | `get_repo` | Main branch, description, language, project, size, clone URLs |
| Pull requests | `list_pull_requests` | By state (`OPEN`, `MERGED`, `DECLINED`, `SUPERSEDED`, `ALL`) and query |
| | `get_pull_request` | Description, branches, reviewers, approvals, merge commit |
| | `list_pr_comments` | General and inline comments with `file:line`, as a thread |
| | `list_pr_activity` | Approvals, change requests, comments, pushes, state changes |
| | `list_pr_tasks` | Review tasks, open and resolved |
| | `list_pr_commits` | The commits in the pull request |
| | `get_pr_diffstat` | Changed files with lines added and removed |
| | `get_pr_diff` | Unified diff, whole or for chosen files |
| | `get_pr_mergeability` | Whether it can merge now, and which checks block it |
| | `list_pr_statuses` | Build and CI results on the pull request |
| | `list_default_reviewers` | Who Bitbucket adds as reviewers, from the repository and its project |
| Code | `list_branches`, `list_tags` | With their head commit, filterable by name |
| | `list_commits` | From any ref, optionally only those touching a path |
| | `get_commit` | Message, author, parents, changed files |
| | `get_diff`, `get_diffstat` | One commit, or source against destination as a pull request would show it |
| | `read_file` | A file at any ref, numbered, with an optional line range |
| | `list_directory` | Files and directories at any ref |
| | `list_commit_statuses` | Build and CI results on a commit or a branch head |
| Pipelines | `list_pipelines` | Recent runs with status, optionally for one branch |
| | `get_pipeline` | One run, by build number or uuid, with its steps |
| | `get_pipeline_step_log` | The end of a step's log; the failed step by default |
| Deployments | `list_environments` | Environments with type, order and lock state (never their variables) |
| | `list_deployments` | Recent deployments with status, times, release and commit, optionally for one environment |
| Search | `search_code` | Code on the default branch, by language, extension or path |

Every tool is annotated `readOnlyHint: true` and `destructiveHint: false`.

---

## Choosing which repositories it can read

`BITBUCKET_REPOS` is optional. Without it, the server reads anything the token can. With it, every other repository is refused before a request is built.

```text
BITBUCKET_REPOS="myteam/backend, myteam/frontend"   # two repositories
BITBUCKET_REPOS="myteam/*"                          # a whole workspace
BITBUCKET_REPOS="https://bitbucket.org/myteam/app"  # URLs work too
```

Separate entries with commas, spaces or new lines. If the variable is set but no entry is valid, nothing can be read: it fails closed, never open.

The allowlist also saves typing. With one repository allowed, the assistant can leave `repo` out; with every entry in one workspace, a bare slug such as `backend` is enough.

---

## Running with Docker

Nothing to install but Docker:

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

`-e NAME` with no value passes the variable through from `env`, so the token never appears in the `args`. The image is built for `linux/amd64` and `linux/arm64` and runs as an unprivileged user. The same image, with the same tags, is on GitHub Container Registry as `ghcr.io/shibbirweb/mcp-bitbucket-read-only`. More in the [Docker guide](https://github.com/shibbirweb/mcp-bitbucket-read-only/wiki/Docker).

---

## Is it really read-only?

Yes, in two independent ways, so a mistake in one is caught by the other:

```
 The assistant calls a tool
   |
   v
 1. This server: a reading request, to the Bitbucket API?  --no-->  never built
   | yes
   v
 2. Bitbucket checks the token's scopes  --a write-->  refused by Bitbucket
   | a read
   v
 The answer
```

1. **The server can only read.** Its HTTP client has reading methods only: no HTTP method parameter, no free-form body, no free-form URL. Every request is a GET except code search, which Bitbucket offers only as a POST query; that one has a fixed path, a body built from the search fields, and never follows a redirect. Paths are built from individually encoded parts, so a branch or file name cannot reach another endpoint.
2. **The token can only read**, if you create it with read scopes only. Bitbucket then refuses any write, whatever is sent.

The token never leaves `api.bitbucket.org`: pagination links and redirects are followed only when they stay there. The one exception is a pipeline log, which Bitbucket serves from a signed storage URL; that single hop is made **without** the token.

Keep in mind that the assistant **can read** whatever the token can see, and what it reads becomes part of your conversation with the AI provider. Text in pull requests, comments, files and build logs is written by people and build scripts; treat it as data, since it can contain instructions aimed at an assistant. See [PRIVACY.md](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/PRIVACY.md).

---

## Settings

Set them in the server's `env`. Only the credentials are needed in practice.

| Setting | What it does |
| --- | --- |
| `BITBUCKET_EMAIL` | Your Atlassian account email, used with `BITBUCKET_API_TOKEN` |
| `BITBUCKET_API_TOKEN` | An Atlassian API token with read scopes |
| `BITBUCKET_ACCESS_TOKEN` | A repository, project or workspace access token, instead of the two above |
| `BITBUCKET_REPOS` | The allowlist (see above). `BITBUCKET_REPO_URLS` is read as an older name |
| `BITBUCKET_MAX_DIFF_BYTES` | Cut a diff after this many bytes (default 100000) |
| `BITBUCKET_MAX_FILE_BYTES` | Cut a file after this many bytes (default 200000) |
| `BITBUCKET_MAX_LOG_BYTES` | Keep this many bytes from the end of a pipeline log (default 100000) |
| `BITBUCKET_MAX_PAGES` | Fetch at most this many pages for one list (default 10) |
| `BITBUCKET_TIMEOUT_MS` | Give up on a request after this long (default 30000, that is 30 seconds) |

With no credentials at all, the server still starts and can read public repositories. A setting it cannot use is reported as a warning and replaced with a safe default; it never stops the server, so your client can always show what is wrong.

Anything cut by a limit says so in the output, with the setting to raise. Full details: [Configuration guide](https://github.com/shibbirweb/mcp-bitbucket-read-only/wiki/Configuration).

---

## Troubleshooting

**401 "rejected the credentials".** `BITBUCKET_EMAIL` must be your Atlassian account email, not your Bitbucket username, and the token must be an API token for that account.

**403 "refused access".** The token is missing the scope that tool needs (see the table in the quick start), or your account cannot see the repository.

**404 "Not found" on a repository you can see in the browser.** Check the `workspace/slug` spelling. Bitbucket also answers 404, not 403, when the token cannot see a private repository.

**"not in the allowlist".** Add the repository, or `workspace/*`, to `BITBUCKET_REPOS`.

**"Specify 'repo'".** More than one repository is allowed, so the assistant has to say which one. Ask for it by name, or as `workspace/slug`.

**The server won't start with npx.** Check `node --version` is 22 or newer.

More answers in the [Troubleshooting guide](https://github.com/shibbirweb/mcp-bitbucket-read-only/wiki/Troubleshooting).

---

## Learn more

- [Wiki](https://github.com/shibbirweb/mcp-bitbucket-read-only/wiki): user guides for every feature, plus developer documentation
- [CHANGELOG.md](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/CHANGELOG.md): what changed in each version
- [PRIVACY.md](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/PRIVACY.md): what the server sends where (nothing, except to Bitbucket)
- Contributing: pull requests to `master` are welcome. `npm test` runs the whole suite against a local fake of the Bitbucket API, with no network or credentials; see [Testing](https://github.com/shibbirweb/mcp-bitbucket-read-only/wiki/Testing). If you change this README, change [README.dockerhub.md](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/README.dockerhub.md) to match.

## License

[MIT](https://github.com/shibbirweb/mcp-bitbucket-read-only/blob/master/LICENSE) © Md. Shibbir Ahmed
