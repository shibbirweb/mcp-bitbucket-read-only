#!/usr/bin/env node

// Prepares CHANGELOG.md for a release and prints a version's release notes.
//
// The release workflow runs both: `prepare` turns the changes waiting under
// [Unreleased] into the new version's section (or, when releasing the version
// already in package.json, checks its section and dates it), and `notes`
// prints that section's body, which becomes the GitHub release description.
// Release notes are therefore written in CHANGELOG.md and nowhere else.
//
// Usage:
//   node scripts/changelog.mjs prepare <version> <unreleased|current> <YYYY-MM-DD>
//   node scripts/changelog.mjs notes <version>
//
// Exit codes: 0 done, 1 the changelog cannot be released as asked (the
// message says why), 2 usage error.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const VERSION = /^\d+\.\d+\.\d+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const VERSION_HEADING = /^## \[(\d+\.\d+\.\d+)\](?: - (\d{4}-\d{2}-\d{2}))?\s*$/;
const UNRELEASED_HEADING = /^## \[Unreleased\]\s*$/i;

/** A problem with the changelog itself, as opposed to how the script was called. */
export class ChangelogError extends Error {}

/** Splits the file into the text before the first `## ` heading and one entry per section. */
function parse(text) {
  const lines = text.split("\n");
  const sections = [];
  const preamble = [];
  let current = null;
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
    }
    if (!inFence && line.startsWith("## ")) {
      current = { heading: line, body: [] };
      sections.push(current);
      continue;
    }
    (current ? current.body : preamble).push(line);
  }
  return { preamble, sections };
}

function render({ preamble, sections }) {
  const parts = [preamble.join("\n").trimEnd()];
  for (const section of sections) {
    const body = section.body.join("\n").trim();
    parts.push(body.length > 0 ? `${section.heading}\n\n${body}` : section.heading);
  }
  return `${parts.join("\n\n")}\n`;
}

function bodyOf(section) {
  return section.body.join("\n").trim();
}

function findVersion(sections, version) {
  return sections.find((section) => VERSION_HEADING.exec(section.heading)?.[1] === version);
}

/**
 * Returns the changelog with `version` ready to release.
 *
 * `unreleased`: the entries under [Unreleased] become `## [version] - date`,
 * and an empty [Unreleased] stays on top for the next changes. There must be
 * entries, and no section for `version` yet.
 *
 * `current`: `version` already has a section (the first release, or a version
 * bumped by hand). It must have entries, [Unreleased] must be empty so nothing
 * is left behind, and it gets the date if it has none.
 */
export function prepare(text, version, mode, date) {
  const parsed = parse(text);
  const unreleased = parsed.sections.find((section) => UNRELEASED_HEADING.test(section.heading));
  const existing = findVersion(parsed.sections, version);

  if (mode === "unreleased") {
    if (!unreleased || bodyOf(unreleased).length === 0) {
      throw new ChangelogError(
        "CHANGELOG.md has nothing under ## [Unreleased]. Add the changes this release ships there first."
      );
    }
    if (existing) {
      throw new ChangelogError(`CHANGELOG.md already has a section for ${version}.`);
    }
    const released = { heading: `## [${version}] - ${date}`, body: unreleased.body };
    unreleased.body = [];
    parsed.sections.splice(parsed.sections.indexOf(unreleased) + 1, 0, released);
    return render(parsed);
  }

  if (mode === "current") {
    if (!existing || bodyOf(existing).length === 0) {
      throw new ChangelogError(`CHANGELOG.md has no entries under ## [${version}].`);
    }
    if (unreleased && bodyOf(unreleased).length > 0) {
      throw new ChangelogError(
        `CHANGELOG.md has entries under ## [Unreleased] that ${version} would not ship. ` +
          "Release them with patch, minor or major instead, or move them into its section."
      );
    }
    if (!VERSION_HEADING.exec(existing.heading)[2]) {
      existing.heading = `## [${version}] - ${date}`;
    }
    return render(parsed);
  }

  throw new ChangelogError(`Unknown mode "${mode}": use unreleased or current.`);
}

/** The body of `version`'s section, without its heading: the GitHub release notes. */
export function notes(text, version) {
  const section = findVersion(parse(text).sections, version);
  const body = section ? bodyOf(section) : "";
  if (body.length === 0) {
    throw new ChangelogError(`CHANGELOG.md has no entries under ## [${version}].`);
  }
  return `${body}\n`;
}

function usage(message) {
  console.error(message);
  console.error("Usage: node scripts/changelog.mjs prepare <version> <unreleased|current> <YYYY-MM-DD>");
  console.error("       node scripts/changelog.mjs notes <version>");
  process.exit(2);
}

function main(argv) {
  const [command, version, mode, date] = argv;
  if (!VERSION.test(version ?? "")) {
    usage(`"${version ?? ""}" is not an X.Y.Z version.`);
  }
  const file = new URL("../CHANGELOG.md", import.meta.url);
  const text = readFileSync(file, "utf8");
  try {
    if (command === "prepare") {
      if (!DATE.test(date ?? "")) {
        usage(`"${date ?? ""}" is not a YYYY-MM-DD date.`);
      }
      writeFileSync(file, prepare(text, version, mode, date));
      console.log(`CHANGELOG.md is ready to release ${version}.`);
    } else if (command === "notes") {
      process.stdout.write(notes(text, version));
    } else {
      usage(`Unknown command "${command ?? ""}".`);
    }
  } catch (error) {
    if (error instanceof ChangelogError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
