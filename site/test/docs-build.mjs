// Throwaway build of the repo's sources plus the docs, for the doc-page failure and injection
// tests (ADR 0013). `mutate(dir)` may edit or add files in the temp copy; the real checkout is
// never written (NFR-6). Same layout as sources-failure.test, plus the real site/_data and docs/.
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot, readme } from "./sources.mjs";

export function buildDocsCopy(mutate = () => {}, readRoutes = []) {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-docs-"));
  try {
    for (const d of [".claude-plugin", "config", "skills", "agents", "docs"]) {
      cpSync(join(repoRoot, d), join(dir, d), { recursive: true });
    }
    writeFileSync(join(dir, "README.md"), readme);
    mkdirSync(join(dir, "site"));
    for (const f of ["_config.yml", "Gemfile", "Gemfile.lock", "index.md", "walkthrough.md"]) {
      cpSync(join(repoRoot, "site", f), join(dir, "site", f));
    }
    for (const d of ["_plugins", "_layouts", "_includes", "_data", "assets", "skills", "agents"]) {
      cpSync(join(repoRoot, "site", d), join(dir, "site", d), { recursive: true });
    }
    mutate(dir);
    const r = spawnSync("bundle", ["exec", "jekyll", "build", "--destination", "_site/claude-sdlc-agents"],
      { cwd: join(dir, "site"), encoding: "utf8", env: { ...process.env, BUNDLE_GEMFILE: join(repoRoot, "site", "Gemfile") } });
    const pages = {};
    for (const route of readRoutes) {
      try { pages[route] = readFileSync(join(dir, "site", "_site", "claude-sdlc-agents", route, "index.html"), "utf8"); } catch {}
    }
    return { status: r.status, out: (r.stdout || "") + (r.stderr || ""), page: (route) => pages[route] ?? "" };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export const readCopy = (dir, path) => readFileSync(join(dir, path), "utf8");
export const writeCopy = (dir, path, text) => writeFileSync(join(dir, path), text);
