// AC-21, NFR-3, NFR-8, AC-20: file contracts for the layering ticket (T-3).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot } from "./sources.mjs";

const read = (...p) => readFileSync(join(repoRoot, ...p), "utf8");
// The exact sentence lives in design.md; read it from there rather than copying a long source paragraph under site/.
const LIMITS_SENTENCE = read("docs", "sdlc", "work-types-and-tracks", "design.md").match(/^`(- Repo instructions cannot widen[^`]*)`$/m)?.[1];
const agents = readdirSync(join(repoRoot, "agents")).filter((f) => f.endsWith(".md"));

// The text of the "## Limits" section, up to the next "## " heading.
function limits(text) {
  const m = text.match(/^## Limits\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
  return m ? m[1] : "";
}

test("AC-21: there are agent files to check", () => {
  assert.ok(agents.length >= 5);
});

for (const f of agents) {
  test(`AC-21: ${f} ## Limits holds the repo-instructions sentence`, () => {
    assert.ok(limits(read("agents", f)).split("\n").includes(LIMITS_SENTENCE));
  });
}

test("AC-21: briefs.md documents REPO INSTRUCTIONS after TEMPLATES", () => {
  const b = read("skills", "sdlc", "references", "briefs.md");
  assert.ok(b.includes("REPO INSTRUCTIONS:"));
  assert.ok(b.indexOf("REPO INSTRUCTIONS:") > b.indexOf("TEMPLATES:"));
  assert.match(b, /\.sdlc\/agents\//);
});

test("AC-16, AC-20: Setup checks Node 18+ first, then runs resolve and stops on errors", () => {
  const s = read("skills", "sdlc", "SKILL.md");
  const setup = s.slice(s.indexOf("## Setup"), s.indexOf("## Pipeline"));
  assert.match(setup, /Node\.js 18\+ is needed for sdlc's deterministic checks/);
  assert.match(setup, /sdlc\.mjs" resolve|sdlc\.mjs resolve/);
  assert.ok(setup.indexOf("Node") < setup.indexOf("resolve"), "Node check must come before resolve");
  assert.match(setup, /stop/i);
  assert.match(setup, /resume/);
  assert.match(setup, /never commit/i);
});

test("AC-21: the dispatch rules tell the orchestrator to add REPO INSTRUCTIONS", () => {
  assert.match(read("skills", "sdlc", "SKILL.md"), /REPO INSTRUCTIONS/);
});

test("README: Requirements names Node 18+ and the layering section shows the .sdlc/ tree", () => {
  const r = read("README.md");
  assert.match(r.slice(r.indexOf("## Requirements")), /Node(\.js)? 18/);
  assert.match(r, /\.sdlc\/\n[\s\S]*config\.json[\s\S]*tracks\.json[\s\S]*templates\/[\s\S]*agents\//);
});

test("NFR-8: README adds at most 120 lines over v0.3.0 (when the tag is available)", (t) => {
  const g = spawnSync("git", ["diff", "--numstat", "v0.3.0", "--", "README.md"], { cwd: repoRoot, encoding: "utf8" });
  if (g.status !== 0) return t.skip("tag v0.3.0 is not available");
  const added = Number(g.stdout.split("\t")[0]);
  assert.ok(added <= 120, `README adds ${added} lines over v0.3.0`);
});

// A mention of a forbidden command is allowed only on a line where a negation word comes before it.
const NEGATION = /\b(never|not|don't|cannot|no)\b/i;
const isProhibition = (line, bad) => NEGATION.test(line.slice(0, line.indexOf(bad)));

test("NFR-3: the prohibition check rejects an instruction and accepts a prohibition", () => {
  assert.equal(isProhibition("Run gh pr merge 5 (note)", "gh pr merge"), false);
  assert.equal(isProhibition("Run gh pr merge 5, nothing else", "gh pr merge"), false);
  assert.equal(isProhibition("Never run gh pr merge", "gh pr merge"), true);
  assert.equal(isProhibition("Do not run gh pr merge", "gh pr merge"), true);
  assert.equal(isProhibition("gh pr merge is never allowed", "gh pr merge"), false);
});

test("NFR-3: nothing under agents/, skills/ or templates/ merges, approves or uses admin", () => {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  for (const dir of ["agents", "skills", "templates"]) {
    for (const f of walk(join(repoRoot, dir))) {
      const text = readFileSync(f, "utf8");
      for (const bad of ["--approve", "gh pr merge", "--admin"]) {
        for (const line of text.split("\n").filter((l) => l.includes(bad))) {
          assert.ok(isProhibition(line, bad), `${f}: ${line}`);
        }
      }
    }
  }
});
