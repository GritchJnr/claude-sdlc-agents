// File contracts over the plugin's own files. Grows with each ticket; T-1 owns AC-47.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { repoRoot } from "./sources.mjs";

const listFiles = (p) => {
  if (!existsSync(p)) return [];
  if (statSync(p).isFile()) return [p];
  return readdirSync(p, { withFileTypes: true }).flatMap((d) => listFiles(join(p, d.name)));
};

// AC-47 file set: tracks.json and its schema, the config schema, the script, the
// triage and docs skills, the template catalogue and the new agents. Entries that
// a later ticket creates are simply absent until then.
const NEW_AGENTS = ["spec-reviewer", "quality-reviewer", "security-reviewer", "performance-reviewer",
  "accessibility-reviewer", "data-reviewer", "tech-writer"].map((n) => `agents/sdlc-${n}.md`);
const AC47_FILES = [
  "config/tracks.json", "config/tracks.schema.json", "config/sdlc.schema.json", "scripts/sdlc.mjs",
  "skills/sdlc-triage", "skills/sdlc-docs", "templates", ...NEW_AGENTS,
].flatMap((p) => listFiles(join(repoRoot, p)));

const TOKENS = [
  { name: "jira", re: /jira/i },
  { name: "issuetype", re: /issuetype/i },
  { name: "gh issue", re: /gh issue/i },
  { name: "gh label", re: /gh label/i },
  { name: "milestones", re: /milestones/i },
];

test("AC-47: the file set is not empty and includes the T-1 files", () => {
  const rel = AC47_FILES.map((f) => relative(repoRoot, f));
  for (const f of ["config/tracks.json", "config/tracks.schema.json", "config/sdlc.schema.json", "scripts/sdlc.mjs"]) {
    assert.ok(rel.includes(f), `${f} missing from the AC-47 file set`);
  }
});

test("AC-47: no tracker-specific token in tracks, schemas, script, triage, docs, templates or new agents", () => {
  for (const file of AC47_FILES) {
    const text = readFileSync(file, "utf8");
    for (const { name, re } of TOKENS) {
      assert.ok(!re.test(text), `${relative(repoRoot, file)} contains "${name}"`);
    }
  }
});

test("AC-47: the grep test itself fails on a tracker token", () => {
  for (const { name, re } of TOKENS) assert.ok(re.test(`x ${name.toUpperCase()} y`), name);
});

test("NFR-3: no forbidden literal under agents/, skills/ or templates/ from files this ticket owns", () => {
  // The existing reviewer still carries `--approve` until the reviewer split (T-7), so the
  // full NFR-3 grep waits for that ticket. This guards everything else.
  const owned = ["agents", "skills", "templates"].flatMap((d) => listFiles(join(repoRoot, d)))
    .filter((f) => !f.endsWith(join("agents", "sdlc-reviewer.md")));
  for (const f of owned) {
    const text = readFileSync(f, "utf8");
    for (const lit of ["--approve", "gh pr merge", "--admin"]) assert.ok(!text.includes(lit), `${relative(repoRoot, f)} contains ${lit}`);
  }
});
