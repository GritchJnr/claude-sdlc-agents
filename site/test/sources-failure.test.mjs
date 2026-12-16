import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot, readme } from "./sources.mjs";

// Builds a throwaway copy of the repo sources whose README is `mutate(readme)`.
function buildWith(mutate) {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-site-"));
  try {
    cpSync(join(repoRoot, ".claude-plugin"), join(dir, ".claude-plugin"), { recursive: true });
    cpSync(join(repoRoot, "config"), join(dir, "config"), { recursive: true });
    mkdirSync(join(dir, "site"));
    for (const f of ["_config.yml", "Gemfile", "Gemfile.lock", "index.md"]) {
      cpSync(join(repoRoot, "site", f), join(dir, "site", f));
    }
    for (const d of ["_plugins", "_layouts", "_includes", "_data", "assets"]) {
      cpSync(join(repoRoot, "site", d), join(dir, "site", d), { recursive: true });
    }
    writeFileSync(join(dir, "README.md"), mutate(readme));
    const r = spawnSync("bundle", ["exec", "jekyll", "build", "--destination", "_site/claude-sdlc-agents"],
      { cwd: join(dir, "site"), encoding: "utf8",
        // Use the real checkout's Gemfile and bundler config (CI installs gems under site/).
        env: { ...process.env, BUNDLE_GEMFILE: join(repoRoot, "site", "Gemfile") } });
    return { status: r.status, out: (r.stdout || "") + (r.stderr || "") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("build fails naming README.md and the phases table when the table is missing", () => {
  const r = buildWith((md) => md.replace("| Phase | Skill |", "| Stage | Skill |"));
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /README\.md/);
  assert.match(r.out, /table 'phases'/);
});

test("build fails naming README.md and the gates table when the table is missing", () => {
  const r = buildWith((md) => md.replace("| Gate | When |", "| Door | When |"));
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /README\.md/);
  assert.match(r.out, /table 'gates'/);
});

test("control: an unmodified README builds", () => {
  const r = buildWith((md) => md);
  assert.equal(r.status, 0, r.out);
});
