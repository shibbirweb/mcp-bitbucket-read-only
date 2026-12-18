# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

Each release is published to npm, Docker Hub, the GitHub Container Registry and the MCP Registry from the same tag. Where a version reaches one channel but not another, the entry says so.

## [Unreleased]

## [1.1.0] - 2026-12-18

### Added

- Docker images are also published to the GitHub Container Registry, as `ghcr.io/shibbirweb/mcp-bitbucket-read-only`, with the same tags as on Docker Hub.

## [1.0.1] - 2026-12-18

### Changed

- npm releases publish through the npm trusted publisher (OIDC) alone; the `NPM_TOKEN` fallback that published 1.0.0 has been removed.

### Fixed

- The npm publish summary says when the `NPM_TOKEN` fallback was available, instead of always reporting trusted publishing.

## [1.0.0] - 2026-12-18

First release.

### Added

- 28 read-only tools for Bitbucket Cloud: repositories, pull requests (details, comments, activity, tasks, commits, diffstat, diff, mergeability checks, build statuses, default reviewers), code (branches, tags, commits, diffs between refs, files, directories, commit build statuses), pipelines (runs, steps, step logs), deployments (environments, deployment history) and code search on Bitbucket's `codesearch` API.
- Authentication with an Atlassian API token (`BITBUCKET_EMAIL` + `BITBUCKET_API_TOKEN`) or an access token (`BITBUCKET_ACCESS_TOKEN`), or anonymously for public repositories.
- Optional repository allowlist (`BITBUCKET_REPOS`) of repositories, whole workspaces or URLs, failing closed when misconfigured. `BITBUCKET_REPO_URLS` is accepted as an older name.
- A read-only HTTP client that never sends credentials off the API origin, encodes every path segment and refuses dot segments. It sends GET requests only, except code search, which Bitbucket offers only as a POST: that one request has a fixed path, a body built from typed fields, and follows no redirect.
- No issue tools: Bitbucket Cloud removed its issue tracker and the issue API answers 410 (CHANGE-3071).
- `list_repos` without an allowlist walks the credentials' workspaces, since Bitbucket removed the cross-workspace repository list (CHANGE-2770).
- Repository URLs on `ssh.bitbucket.org`, Bitbucket's new SSH host (CHANGE-3530), are accepted.
- Size limits for diffs, files and logs, and a page limit for lists, each named in the output when it cuts something.
- Releases cut from GitHub Actions: the Release workflow bumps the version, writes the release notes from this changelog, tags, and publishes to Docker Hub, npm and the MCP Registry.
