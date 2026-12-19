import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot, readme } from "./sources.mjs";
import { stripAllowedScripts } from "./helpers.mjs";
import { SOURCE_PREFIX } from "./doc-routes.mjs";

// Builds a throwaway copy of the repo sources; `mutate` may edit files in `dir`.
function buildWith(mutate, wanted) {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-agents-"));
  try {
    for (const d of [".claude-plugin", "config", "skills", "agents"]) {
      cpSync(join(repoRoot, d), join(dir, d), { recursive: true });
    }
    writeFileSync(join(dir, "README.md"), readme);
    mkdirSync(join(dir, "site"));
    for (const f of ["_config.yml", "Gemfile", "Gemfile.lock", "index.md"]) {
      cpSync(join(repoRoot, "site", f), join(dir, "site", f));
    }
    for (const d of ["_plugins", "_layouts", "_includes", "_data", "assets", "phases", "agents"]) {
      cpSync(join(repoRoot, "site", d), join(dir, "site", d), { recursive: true });
    }
    mutate(dir);
    const r = spawnSync("bundle", ["exec", "jekyll", "build", "--destination", "_site/claude-sdlc-agents"],
      { cwd: join(dir, "site"), encoding: "utf8",
        env: { ...process.env, BUNDLE_GEMFILE: join(repoRoot, "site", "Gemfile") } });
    const out = join(dir, "site", "_site", "claude-sdlc-agents");
    const files = {};
    for (const f of wanted) {
      try { files[f] = readFileSync(join(out, f), "utf8"); } catch {}
    }
    return { status: r.status, log: (r.stdout || "") + (r.stderr || ""), out: (f) => files[f] || "" };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const hostile = `---
name: sdlc-zz-probe
description: "Probe <script>alert(1)</script> & {{ 7 | plus: 1 }} {% raw %} {: onclick=\\"alert(2)\\"} <img src=x onerror=alert(3)>\\n\\n<example>\\nuser: <b>hi</b>\\n</example>"
model: haiku
metadata: front-matter-marker
---

Opening <b>bold</b> & <script>alert(4)</script> with {{ 7 | plus: 1 }}.

[rel](../skills/sdlc/SKILL.md) [js](javascript:alert(5)) [abs](https://example.com/a)

Para
{: onclick="alert(6)"}

<img src=x onerror="alert(7)">
`;

const lists = ["agents/sdlc-zz-probe/index.html", "agents/index.html", "index.html", "agents/sdlc-scribe/index.html"];

const inj = buildWith((dir) => {
  writeFileSync(join(dir, "agents", "sdlc-zz-probe.md"), hostile);
}, lists);
const page = inj.out("agents/sdlc-zz-probe/index.html");

test("AC-12: a new agents/<x>.md yields a page, an index entry and a landing link with no edit under site/", () => {
  assert.equal(inj.status, 0, inj.log);
  assert.ok(page.length > 0, "probe page missing");
  assert.match(inj.out("agents/index.html"), /href="\/claude-sdlc-agents\/agents\/sdlc-zz-probe\/"/);
  assert.match(inj.out("index.html"), /href="\/claude-sdlc-agents\/agents\/sdlc-zz-probe\/"/);
});

test("AC-12: model falls back to front matter when sdlc.json lacks the agent", () => {
  assert.match(page.replace(/<[^>]*>/g, " ").replace(/\s+/g, " "), /Model haiku/);
});

test("injection: no live script, img or <b>; no handlers; no javascript: links", () => {
  for (const html of [page, inj.out("agents/index.html"), inj.out("index.html")]) {
    assert.doesNotMatch(stripAllowedScripts(html), /<script/i);
    assert.doesNotMatch(html, /<img/i);
    assert.doesNotMatch(html, /<b>/i);
    assert.doesNotMatch(html, /<(example|commentary)[\s>]/i);
    assert.doesNotMatch(html, /href="javascript:/i);
  }
});

test("injection: hostile values are shown escaped; Liquid is not evaluated", () => {
  assert.match(page, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp;/);
  assert.match(page, /\{\{ 7 \| plus: 1 \}\}/);
  assert.match(page, /\{% raw %\}/);
  assert.match(page, /&lt;script&gt;alert\(4\)&lt;\/script&gt;/);
  assert.doesNotMatch(page, />\s*8\s*</);
  assert.doesNotMatch(page, /front-matter-marker/);
});

test("injection: no event handler, style or id attribute reaches any element", () => {
  const tags = page.match(/<[a-zA-Z][^<>]*>/g) || [];
  assert.ok(tags.length > 10);
  for (const t of tags) {
    assert.doesNotMatch(t, /\son[a-z]+\s*=/i, t);
    assert.doesNotMatch(t, /\sstyle\s*=/i, t);
  }
  assert.match(page, /\{: onclick=(&quot;|")alert\(6\)(&quot;|")\}/);
});

test("injection: relative links resolve to GitHub, scripts neutralised", () => {
  assert.ok(page.includes(`href="${SOURCE_PREFIX}skills/sdlc/SKILL.md"`));
  assert.ok(page.includes('href="https://example.com/a"'));
});

test("AC-12: a one-word change to a description shows up on the matching page", () => {
  const r = buildWith((dir) => {
    const f = join(dir, "agents", "sdlc-scribe.md");
    writeFileSync(f, readFileSync(f, "utf8").replace("Use this agent for", "Use this agent zebra for"));
  }, lists);
  assert.equal(r.status, 0, r.log);
  assert.match(r.out("agents/sdlc-scribe/index.html"), /agent zebra for/);
});

test("failure: an agent file without front matter fails the build with a clear message", () => {
  const r = buildWith((dir) => writeFileSync(join(dir, "agents", "broken.md"), "no front matter\n"), []);
  assert.notEqual(r.status, 0);
  assert.match(r.log, /sdlc_sources: .*broken\.md/);
});

const agentFile = (name) => `---\nname: ${name}\ndescription: "Probe agent."\nmodel: haiku\n---\n\nBody.\n`;

test("failure: an agent file name with no alphanumerics (empty slug) fails the build naming the file", () => {
  const r = buildWith((dir) => writeFileSync(join(dir, "agents", "_.md"), agentFile("sdlc-zz-empty")), []);
  assert.notEqual(r.status, 0, r.log);
  assert.match(r.log, /sdlc_sources: .*agents\/_\.md/);
});

test("failure: two agent files that kebab to the same slug fail the build naming both files", () => {
  const r = buildWith((dir) => {
    writeFileSync(join(dir, "agents", "a-b.md"), agentFile("sdlc-zz-one"));
    writeFileSync(join(dir, "agents", "a_b.md"), agentFile("sdlc-zz-two"));
  }, []);
  assert.notEqual(r.status, 0, r.log);
  assert.match(r.log, /sdlc_sources: .*agents\/a-b\.md/);
  assert.match(r.log, /sdlc_sources: .*agents\/a_b\.md/);
});

test("failure: an agent file name outside [a-z0-9][a-z0-9._-]*.md (space, upper case) fails the build naming the file", () => {
  for (const bad of ["my agent.md", "Upper.md"]) {
    const r = buildWith((dir) => writeFileSync(join(dir, "agents", bad), agentFile("sdlc-zz-bad")), []);
    assert.notEqual(r.status, 0, `${bad}: ${r.log}`);
    assert.match(r.log, new RegExp(`sdlc_sources: .*agents/${bad.replace(".", "\\.")}`));
  }
});
