# Configuration

Every setting is an environment variable. Nothing is fatal: a problem becomes a warning on stderr and a safe fallback, because an MCP client cannot show why a process died during the handshake but can show a tool error.

| Variable | Default | On a bad value |
| --- | --- | --- |
| `BITBUCKET_EMAIL` + `BITBUCKET_API_TOKEN` | | Missing half: warning, falls back to the access token or anonymous |
| `BITBUCKET_ACCESS_TOKEN` | | Ignored with a warning when an API token is also set |
| `BITBUCKET_REPOS` (or `BITBUCKET_REPO_URLS`) | unrestricted | Bad entries skipped with a warning; if none are valid, **nothing** is allowed |
| `BITBUCKET_MAX_DIFF_BYTES` | `100000` | Default, with a warning |
| `BITBUCKET_MAX_FILE_BYTES` | `200000` | Default, with a warning |
| `BITBUCKET_MAX_LOG_BYTES` | `100000` | Default, with a warning |
| `BITBUCKET_MAX_PAGES` | `10` | Default, with a warning |
| `BITBUCKET_TIMEOUT_MS` | `30000` | Default, with a warning |
| `BITBUCKET_API_BASE_URL` | `https://api.bitbucket.org/2.0` | Default, with a warning. Meant for tests |

## Credentials

| Kind | Header | Use for |
| --- | --- | --- |
| API token | `Basic base64(email:token)` | A person's access across workspaces |
| Access token | `Bearer token` | One repository, project or workspace |
| None | none | Public repositories |

`list_repos` without an allowlist lists the workspaces the credentials belong to (`/user/workspaces`) and the repositories in each, since Bitbucket removed the cross-workspace repository list (CHANGE-2770). An access token is not a user, so pass `workspace` to it, or set an allowlist.

## Allowlist entries

| Entry | Allows |
| --- | --- |
| `team/app` | That repository |
| `team/*` | Every repository in the workspace |
| `https://bitbucket.org/team/app`, `git@bitbucket.org:team/app.git` or `git@ssh.bitbucket.org:team/app.git` | That repository |

Matching is case-insensitive. With exactly one repository allowed, tools accept no `repo`. With every entry in one workspace, a bare slug is enough.
