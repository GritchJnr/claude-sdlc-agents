import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { repoRoot } from "./helpers.mjs";

// AC-12: changes to agent descriptions, config/sdlc.json or new agent files show
// up after a rebuild with no edit under site/. The rebuild runs in a temp copy of
// the tracked tree, so the real checkout is never written (NFR-6).
const git = (...a) => execFileSync("git", a, { cwd: repoRoot, encoding: "utf8" });
const porcelain = () => git("status", "--porcelain", "--", ".", ":!site");
const srcState = () => git("status", "--porcelain", "--", "agents", "config");

test("AC-12: description, config and new agent changes appear after a rebuild", { timeout: 300000 }, () => {
  const before = porcelain();
  const srcBefore = srcState();
  const dir = mkdtempSync(join(tmpdir(), "sdlc-sync-"));
  try {
    for (const f of git("ls-files", "-z").split("\0").filter(Boolean)) {
      if (!existsSync(join(repoRoot, f))) continue;
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      cpSync(join(repoRoot, f), join(dir, f));
    }
    const site = join(dir, "site");
    // Reuse installed node_modules (mmdc) and the hash-keyed Mermaid cache.
    symlinkSync(join(repoRoot, "site", "node_modules"), join(site, "node_modules"));
    const cache = join(repoRoot, "site", ".jekyll-cache", "sdlc-mermaid");
    if (existsSync(cache)) cpSync(cache, join(site, ".jekyll-cache", "sdlc-mermaid"), { recursive: true });

    const scribePath = join(dir, "agents", "sdlc-scribe.md");
    const scribe = readFileSync(scribePath, "utf8");
    assert.ok(scribe.includes("mechanical GitHub"), "fixture word missing");
    writeFileSync(scribePath, scribe.replace("mechanical GitHub", "zzsyncword GitHub"));

    const cfgPath = join(dir, "config", "sdlc.json");
    const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
    cfg.models["sdlc-scribe"] = "zzsyncmodel";
    writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

    writeFileSync(join(dir, "agents", "sdlc-zz-probe.md"),
      '---\nname: sdlc-zz-probe\ndescription: "Probe agent for the sync test."\nmodel: haiku\n---\n\nProbe body.\n');

    // T-15 (AC-26): a new ADR and a new signoff.md get doc pages with no edit under site/.
    writeFileSync(join(dir, "docs", "adr", "9999-probe.md"), "# 9999. Sync probe ADR\n\n## Context\n\nzzadrprobe words.\n");
    writeFileSync(join(dir, "docs", "sdlc", "site-visual-design", "signoff.md"), "# Sign-off: sync probe run\n\n## Result\n\nzzsignoffprobe words.\n");

    const r = spawnSync("bundle", ["exec", "jekyll", "build", "--destination", "_site/claude-sdlc-agents"],
      { cwd: site, encoding: "utf8", env: { ...process.env, BUNDLE_GEMFILE: join(repoRoot, "site", "Gemfile") } });
    assert.equal(r.status, 0, (r.stdout || "") + (r.stderr || ""));

    const out = join(site, "_site", "claude-sdlc-agents", "agents");
    const index = readFileSync(join(out, "index.html"), "utf8");
    const scribePage = readFileSync(join(out, "sdlc-scribe", "index.html"), "utf8");
    assert.ok(index.includes("zzsyncword") && scribePage.includes("zzsyncword"), "description change missing");
    assert.ok(index.includes("zzsyncmodel") && scribePage.includes("zzsyncmodel"), "model change missing");
    assert.ok(index.includes("sdlc-zz-probe"), "new agent missing from index");
    assert.ok(existsSync(join(out, "sdlc-zz-probe", "index.html")), "new agent page missing");
    const docOut = join(site, "_site", "claude-sdlc-agents", "docs");
    const adrPage = readFileSync(join(docOut, "adr", "9999-probe", "index.html"), "utf8");
    assert.ok(adrPage.includes("zzadrprobe") && adrPage.includes("9999. Sync probe ADR"), "probe ADR page missing or wrong");
    const soPage = readFileSync(join(docOut, "sdlc", "site-visual-design", "signoff", "index.html"), "utf8");
    assert.ok(soPage.includes("zzsignoffprobe"), "probe signoff.md page missing");
    // T-12: the new agent gets a card with the default icon.
    const probeCard = index.match(/<li class="card"[^>]*>(?:(?!<\/li>)[\s\S])*sdlc-zz-probe(?:(?!<\/li>)[\s\S])*<\/li>/);
    assert.ok(probeCard, "new agent has no card");
    assert.match(probeCard[0], /data-icon="default"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(porcelain(), before, "sync test changed files outside site/");
  assert.equal(srcState(), srcBefore, "sync test changed agents/ or config/");
});
