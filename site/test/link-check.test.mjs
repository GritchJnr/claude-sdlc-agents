import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));

const workflow = readFileSync(join(repoRoot, ".github", "workflows", "site.yml"), "utf8");

test("link check: this repo's blob/main links are remapped to the checked-out files", () => {
  const m = workflow.match(/--remap '([^']+)'/);
  assert.ok(m, "site.yml has no --remap for the link check");
  const i = m[1].indexOf(" ");
  const [pattern, target] = [m[1].slice(0, i), m[1].slice(i + 1)];
  const re = new RegExp(pattern);
  const base = "https://github.com/GritchJnr/claude-sdlc-agents/blob/main/";
  assert.equal("docs/adr/0020-x.md", "https://github.com/GritchJnr/claude-sdlc-agents/blob/main/docs/adr/0020-x.md".replace(re, "$1"));
  assert.equal("docs/a.md", (base + "docs/a.md#L10").replace(re, "$1"), "fragment is dropped");
  const sha = "0123456789abcdef0123456789abcdef01234567";
  assert.equal("docs/a.md", `https://github.com/GritchJnr/claude-sdlc-agents/blob/${sha}/docs/a.md#L1`.replace(re, "$1"), "the built commit on PR builds");
  assert.equal(
    "https://github.com/GritchJnr/claude-sdlc-agents/blob/feature/docs/a.md".replace(re, "X"),
    "https://github.com/GritchJnr/claude-sdlc-agents/blob/feature/docs/a.md",
    "other refs are not remapped",
  );
  assert.ok(target.startsWith("file://${{ github.workspace }}/"), "target is the workspace");
  assert.equal(
    "https://github.com/GritchJnr/claude-sdlc-agents/tree/main/docs".replace(re, "X"),
    "https://github.com/GritchJnr/claude-sdlc-agents/tree/main/docs",
    "only blob/main links are remapped",
  );
});
