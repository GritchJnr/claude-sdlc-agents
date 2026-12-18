import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, cpSync, writeFileSync, readFileSync, rmSync, readdirSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { siteDir } from "./helpers.mjs";
import { repoRoot as root } from "./sources.mjs";

// ADR 0002: when mmdc fails the build fails; no fallback to raw text.
test("ADR 0002: invalid Mermaid source fails the build and names mermaid", () => {
  const tmp = mkdtempSync(join(tmpdir(), "sdlc-mmd-"));
  try {
    for (const d of ["agents", "skills", "config", ".claude-plugin"]) cpSync(join(root, d), join(tmp, d), { recursive: true });
    const readme = readFileSync(join(root, "README.md"), "utf8")
      .replace(/```mermaid\n[\s\S]*?```/, "```mermaid\nflowchart TD\n  A --> ((( broken [[\n```");
    writeFileSync(join(tmp, "README.md"), readme);
    const site = join(tmp, "site");
    cpSync(siteDir, site, { recursive: true, filter: (s) => !/(_site|\.jekyll-cache|node_modules)$/.test(s) });
    symlinkSync(join(siteDir, "node_modules"), join(site, "node_modules"));
    const r = spawnSync("bundle", ["exec", "jekyll", "build", "--destination", join(tmp, "out")],
      { cwd: site, encoding: "utf8" });
    assert.notEqual(r.status, 0, "build should fail");
    assert.match(r.stdout + r.stderr, /mermaid|mmdc/i);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ADR 0008: slim_svg guards. Build a temp site whose README flowchart is replaced.
function buildWithMermaid(block) {
  const tmp = mkdtempSync(join(tmpdir(), "sdlc-slim-"));
  try {
    for (const d of ["agents", "skills", "config", ".claude-plugin"]) cpSync(join(root, d), join(tmp, d), { recursive: true });
    const readme = readFileSync(join(root, "README.md"), "utf8")
      .replace(/```mermaid\n[\s\S]*?```/, () => "```mermaid\n" + block + "\n```");
    writeFileSync(join(tmp, "README.md"), readme);
    const site = join(tmp, "site");
    cpSync(siteDir, site, { recursive: true, filter: (s) => !/(_site|\.jekyll-cache|node_modules)$/.test(s) });
    symlinkSync(join(siteDir, "node_modules"), join(site, "node_modules"));
    return spawnSync("bundle", ["exec", "jekyll", "build", "--destination", join(tmp, "out")],
      { cwd: site, encoding: "utf8" });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

test("ADR 0008: an SVG over 60 KB fails the build and names the size", () => {
  const nodes = Array.from({ length: 400 }, (_, i) => `  N${i}["Node number ${i} with a label"] --> N${i + 1}`).join("\n");
  const r = buildWithMermaid("flowchart TD\n" + nodes);
  assert.notEqual(r.status, 0, "build should fail");
  assert.match(r.stdout + r.stderr, /60 KB|61440|too large|over/i);
  assert.match(r.stdout + r.stderr, /svg/i);
});

test("ADR 0008: an SVG containing @font-face fails the build and names it", () => {
  const r = buildWithMermaid('flowchart TD\n  A["@font-face"] --> B');
  assert.notEqual(r.status, 0, "build should fail");
  assert.match(r.stdout + r.stderr, /@font-face/);
});
