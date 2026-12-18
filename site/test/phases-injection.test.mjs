import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot, readme } from "./sources.mjs";

// Builds a throwaway copy of the repo sources; `mutate` may edit files in `dir`.
function buildWith(mutate) {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-phases-"));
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
    const files = {};
    for (const f of ["phases/2-design-b-x-b-script-p-script/index.html"]) {
      try { files[f] = readFileSync(join(dir, "site", "_site", "claude-sdlc-agents", f), "utf8"); } catch {}
    }
    return { status: r.status, log: (r.stdout || "") + (r.stderr || ""), out: (f) => files[f] || "" };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const hostile = `---
name: sdlc-design
metadata:
  secret: front-matter-marker
---

# Design

Opening <b>bold</b> & <script>alert(1)</script> text with {{ 7 | plus: 1 }} and {% raw %}.

<img src=x onerror="alert(2)">

[rel](references/state.md) [up](../sdlc/SKILL.md) [js](javascript:alert(3)) [abs](https://example.com/a) [anchor](#top)

\`\`\`
<script>in-code</script> {{ code }}
\`\`\`

## Attribute lists

Block paragraph
{: onclick="alert(2)"}

An *em*{: onmouseover="alert(3)"} span.

[x](http://a.example/){: onclick="y"} link.

{: #evil style="color:red"}
Styled paragraph.

{:ref: onclick="x"}

Term using ref
: Definition text

{::nomarkdown}<script>nm()</script>{:/nomarkdown}

Entity [ent](&#106;avascript:alert(4)) link.

[r]: javascript:alert(5)

Ref style [r] link.

Code span \`{: onclick="keep"}\` stays.
\`\`\`
{: onclick="fenced"}
\`\`\`
`;

const inj = buildWith((dir) => {
  writeFileSync(join(dir, "skills", "sdlc-design", "SKILL.md"), hostile);
  writeFileSync(join(dir, "README.md"), readme.replace("| 2 Design |", "| 2 Design <b>x</b> & <script>p</script> |"));
});
const page = inj.out("phases/2-design-b-x-b-script-p-script/index.html");

test("injection: build succeeds with hostile SKILL.md and README cell", () => {
  assert.equal(inj.status, 0, inj.log);
});

test("injection: no live script, img or <b> element from sources; no event handlers", () => {
  assert.ok(page.length > 0, "phase page not found");
  assert.doesNotMatch(page, /<script(?![^>]*\ssrc="\/claude-sdlc-agents\/assets\/js\/[a-z.]+")/i);
  assert.doesNotMatch(page, /<img/i);
  assert.doesNotMatch(page, /<b>/i);
  assert.doesNotMatch(page, /href="javascript:/i);
});

test("injection: source values are shown escaped, & is escaped", () => {
  assert.match(page, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(page, /&lt;b&gt;bold&lt;\/b&gt; &amp;/);
  assert.match(page, /Design &lt;b&gt;x&lt;\/b&gt; &amp; &lt;script&gt;p&lt;\/script&gt;/);
});

test("injection: Liquid in SKILL.md is never evaluated", () => {
  assert.match(page, /\{\{ 7 \| plus: 1 \}\}/);
  assert.match(page, /\{% raw %\}/);
  assert.match(page, /\{\{ code \}\}/);
  assert.doesNotMatch(page, />\s*8\s*</);
});

test("injection: front matter is stripped", () => {
  assert.doesNotMatch(page, /front-matter-marker/);
});

test("links: relative links become GitHub blob URLs resolved against the skill dir; others kept or neutralised", () => {
  const b = "https://github.com/GritchJnr/claude-sdlc-agents/blob/main";
  assert.ok(page.includes(`href="${b}/skills/sdlc-design/references/state.md"`), page);
  assert.ok(page.includes(`href="${b}/skills/sdlc/SKILL.md"`), page);
  assert.ok(page.includes('href="https://example.com/a"'));
  assert.ok(page.includes('href="#top"'));
});

const body = page.slice(page.indexOf('class="skill-body"'));

test("injection: kramdown attribute lists never add attributes to elements", () => {
  const tags = body.match(/<[a-zA-Z][^<>]*>/g) || [];
  assert.ok(tags.length > 10);
  for (const t of tags) {
    assert.doesNotMatch(t, /\son[a-z]+\s*=/i, `event handler in ${t}`);
    assert.doesNotMatch(t, /\sstyle\s*=/i, `style in ${t}`);
    assert.doesNotMatch(t, /\sid="evil"/i, `id in ${t}`);
  }
});

test("injection: attribute-list text stays visible as literal text", () => {
  assert.match(body, /\{: onclick=(&quot;|")alert\(2\)(&quot;|")\}/);
  assert.match(body, /\{: onmouseover=/);
  assert.match(body, /\{: onclick=(&quot;|")y(&quot;|")\}/);
  assert.match(body, /\{: #evil style=/);
  assert.match(body, /\{:ref: onclick=/);
  assert.match(body, /\{::nomarkdown\}/);
});

test("injection: code spans and fenced blocks keep attribute-list text verbatim", () => {
  assert.match(body, /<code>\{: onclick=(&quot;|")keep(&quot;|")\}<\/code>/);
  assert.match(body, /\{: onclick=(&quot;|")fenced(&quot;|")\}/);
});

test("injection: entity-encoded scheme, reference definition and nomarkdown are neutralised", () => {
  assert.doesNotMatch(body, /href="javascript:/i);
  assert.doesNotMatch(body, /<script(?![^>]*\ssrc="\/claude-sdlc-agents\/assets\/js\/[a-z.]+")/i);
  assert.doesNotMatch(body, /nm\(\)<\/script>/i);
});
