import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { ChangelogError, notes, prepare } from "../../../scripts/changelog.mjs";

const PREAMBLE = "# Changelog\n\nAll notable changes.\n";

const waiting = `${PREAMBLE}
## [Unreleased]

### Added

- A new tool.

## [1.0.0] - 2026-12-18

First release.
`;

describe("prepare unreleased", () => {
  test("moves the waiting entries into a dated section under an empty Unreleased", () => {
    const result = prepare(waiting, "1.1.0", "unreleased", "2027-01-05");
    assert.equal(
      result,
      `${PREAMBLE}
## [Unreleased]

## [1.1.0] - 2027-01-05

### Added

- A new tool.

## [1.0.0] - 2026-12-18

First release.
`
    );
    assert.equal(notes(result, "1.1.0"), "### Added\n\n- A new tool.\n");
  });

  test("refuses when nothing is waiting", () => {
    const empty = `${PREAMBLE}\n## [Unreleased]\n\n## [1.0.0] - 2026-12-18\n\nFirst release.\n`;
    assert.throws(() => prepare(empty, "1.0.1", "unreleased", "2027-01-05"), ChangelogError);
  });

  test("refuses a version that already has a section", () => {
    assert.throws(() => prepare(waiting, "1.0.0", "unreleased", "2027-01-05"), /already has a section/);
  });
});

describe("prepare current", () => {
  const first = `${PREAMBLE}\n## [Unreleased]\n\n## [1.0.0]\n\nFirst release.\n`;

  test("dates an undated section and leaves the rest alone", () => {
    const result = prepare(first, "1.0.0", "current", "2026-12-18");
    assert.match(result, /^## \[1\.0\.0\] - 2026-12-18$/m);
    assert.equal(notes(result, "1.0.0"), "First release.\n");
  });

  test("keeps an existing date", () => {
    const dated = first.replace("## [1.0.0]", "## [1.0.0] - 2026-12-01");
    assert.match(prepare(dated, "1.0.0", "current", "2026-12-18"), /^## \[1\.0\.0\] - 2026-12-01$/m);
  });

  test("refuses when Unreleased has entries the version would not ship", () => {
    assert.throws(() => prepare(waiting, "1.0.0", "current", "2026-12-18"), /would not ship/);
  });

  test("refuses a version with no section", () => {
    assert.throws(() => prepare(first, "2.0.0", "current", "2026-12-18"), /no entries/);
  });
});

describe("notes", () => {
  test("refuses a missing or empty section", () => {
    assert.throws(() => notes(waiting, "9.9.9"), ChangelogError);
  });

  test("ignores headings inside code fences", () => {
    const fenced = `${PREAMBLE}\n## [1.0.0] - 2026-12-18\n\n\`\`\`text\n## [2.0.0]\n\`\`\`\n`;
    assert.equal(notes(fenced, "1.0.0"), "```text\n## [2.0.0]\n```\n");
  });
});
