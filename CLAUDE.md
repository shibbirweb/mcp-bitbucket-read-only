# CLAUDE.md

Guidance for Claude Code working in this repository.

This is a standalone project, not part of the KP Dashboard product. The monorepo conventions in the parent `CLAUDE.md` about Laravel, Vue and the Action Center do not apply here. The general working rules, such as commit message style and never pushing, do.

## What this is

A read-only MCP server for Bitbucket Cloud: pull requests, code, pipelines, deployments and code search, with an optional repository allowlist. TypeScript, ESM, Node 22, no framework. Distributed three ways from one codebase: an npm package, a Docker image (on Docker Hub and the GitHub Container Registry), and a listing on the MCP Registry.

It follows the architecture of `mcp-db-read-only`. Deep documentation lives in `docs/wiki/`. Read `docs/wiki/Architecture.md` before changing structure, and `docs/wiki/Read-Only-Enforcement.md` before touching anything in `src/bitbucket/`.

## Environment

Node 22 is required. The shell here defaults to Herd's Node 16, so start with:

```bash
export NVM_DIR="$HOME/Library/Application Support/Herd/config/nvm"
. "$NVM_DIR/nvm.sh" && nvm use 22
```

## Commands

```bash
npm run build            # tsc to dist/
npm run typecheck        # tsc --noEmit
npm test                 # build, then every test
npm run test:unit        # unit tests only
npm run test:integration # integration tests (a local fake Bitbucket, no network)
npm run sync-version     # propagate package.json version to README.dockerhub.md and server.json
```

## Invariants

- **Read-only, in two independent layers.** The HTTP client exposes reading methods only and sends GET, with one exception: `searchCode`, a POST because Bitbucket offers code search no other way, with its path fixed in the client, its body built from typed fields and no redirect followed. The token should carry read scopes only. Never add a tool that writes, and never give `BitbucketReader` a method, free-form body or free-form URL parameter.
- **Paths are built with `ApiPath` only.** Every segment encoded on its own, dot segments refused. Refs are resolved to commit hashes with `RefResolver` before they go into a path.
- **Credentials never leave the API origin.** `OriginGuard` decides; redirects are followed by hand. The only off-origin hop is the pipeline log redirect, sent without credentials, https only.
- **Credentials never reach output.** Errors carry status and Bitbucket's message only; transport errors name the host, not the URL.
- **The allowlist fails closed** and is checked before any request is built.
- **Nothing is written to disk and nothing is sent anywhere but Bitbucket.** `PRIVACY.md` states this publicly.
- **stdout carries JSON-RPC only.** Diagnostics go to stderr through the injected logger.

## Adding a tool

One class per tool, in its own file named after the class, extending `RepoTool` (or `BaseTool`), registered in `ApplicationFactory.createTools`. Declare `annotations` with a title and `...READ_ONLY_HINTS`. The description is written for a model, starts with List, Get, Read or Search, states what the tool does and stops. Update the tool count in the tests and README.

## Versioning and releasing

`package.json` is the single source of truth; never hardcode a version, and never bump it by hand. Releases are cut on GitHub: put the changes under `## [Unreleased]` in `CHANGELOG.md`, merge to `master` with CI green, then **Actions, Release, Run workflow** with `patch`, `minor` or `major` (`current` releases the version already in `package.json`). `release.yml` bumps the version (syncing `README.dockerhub.md` and `server.json`), turns `[Unreleased]` into the version's section, runs the suite, commits `chore: release X.Y.Z`, tags, creates the GitHub release with the changelog section as its notes, and starts the container image (Docker Hub and GHCR), npm and MCP Registry publish workflows. `scripts/changelog.mjs` does the changelog part. `docs/wiki/Release-Process.md` has the details, including the one-time npm setup.

## Documentation

- `README.md` and `README.dockerhub.md` carry the same content. Docker Hub renders neither mermaid nor relative links. **Change one, change the other.**
- `docs/wiki/` is the source of truth for the GitHub wiki.

## Style

- Comments explain **why**, not what.
- Semicolons, trailing commas in multi-line literals, full curly braces on every `if`.
- Never use the em dash character, in code, comments, commits, docs or PR text.
- Prefer a named class with a constructor argument over a module-level singleton.

## Git

- Conventional commit subjects: `feat:`, `fix:`, `chore:`, `docs:`, `ci:`, `refactor:`. No Jira ticket here.
- Use the personal git identity, configured locally on this repository.
- No `Co-Authored-By` lines.
- **Never commit without being asked, and never push.**
