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
  "accessibility-reviewer", "data-reviewer", "tech-writer", "researcher"].map((n) => `agents/sdlc-${n}.md`);
const AC47_FILES = [
  "config/tracks.json", "config/tracks.schema.json", "config/sdlc.schema.json", "scripts/sdlc.mjs",
  "skills/sdlc-triage", "skills/sdlc-docs", "skills/sdlc-spark", "templates", ...NEW_AGENTS,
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

test("AC-30: the AC-47 file set includes the spark skill and the idea-brief template", () => {
  const rel = AC47_FILES.map((f) => relative(repoRoot, f).replace(/\\/g, "/"));
  for (const f of ["skills/sdlc-spark/SKILL.md", "templates/idea-brief.md"]) assert.ok(rel.includes(f), `${f} missing from the AC-47 file set`);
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

// ---- T-6: the sdlc-triage skill, G0, run-state fields (AC-5 to AC-9, AC-15, AC-29, AC-46) ----
const readRepo = (...p) => readFileSync(join(repoRoot, ...p), "utf8");
const section = (md, heading) => {
  const m = md.match(new RegExp(`^## ${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
  return m ? m[1] : "";
};
const triageSkill = () => readRepo("skills", "sdlc-triage", "SKILL.md");
const tracksJson = () => JSON.parse(readRepo("config", "tracks.json"));

test("AC-6: skills/sdlc-triage/SKILL.md has front matter and the 6 sections in order", () => {
  const s = triageSkill();
  const fm = s.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(fm, "no front matter");
  assert.match(fm[1], /^name: sdlc-triage$/m);
  assert.match(fm[1], /^description: \S/m);
  const heads = [...s.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  const want = ["Inputs", "Classify", "Confidence", "Gate G0", "Record", "Reclassify"];
  assert.deepEqual(want.filter((h) => heads.includes(h)), want);
  assert.deepEqual(heads.filter((h) => want.includes(h)), want);
});

test("AC-6: standalone use reports a classification and writes nothing", () => {
  const s = triageSkill();
  assert.match(s, /what type is this\?/i);
  assert.match(s, /writes? nothing/i);
});

test("AC-6: the orchestrator Setup follows sdlc-triage after the epic and before requirements", () => {
  const setup = section(readRepo("skills", "sdlc", "SKILL.md"), "Setup (start, and the Node and `resolve` steps again on every resume)");
  assert.ok(setup.includes("sdlc-triage"), "Setup does not name sdlc-triage");
  assert.ok(setup.indexOf("sdlc-triage") > setup.indexOf("**Epic.**"), "triage must come after the epic");
  assert.match(setup, /before (the )?requirements/i);
  assert.match(setup, /G0/);
});

test("AC-6: the orchestrator pipeline table and gate rules know G0", () => {
  const s = readRepo("skills", "sdlc", "SKILL.md");
  assert.match(section(s, "Pipeline"), /\| 0 \| Setup[^\n]*sdlc-triage[^\n]*G0/);
  assert.match(section(s, "Gates"), /G0/);
});

test("AC-7: ## Gate G0 shows type, track and status, confidence with every reason, specialists, and the 4 options", () => {
  const g = section(triageSkill(), "Gate G0");
  for (const item of [/proposed type/i, /track/i, /status/i, /confidence/i, /`high`/, /`low`/, /signal/i, /model reading/i, /disqualifier/i, /specialists/i]) {
    assert.match(g, item, String(item));
  }
  for (const opt of ["Confirm", "Change type", "Add/remove specialists", "Stop"]) assert.ok(g.includes(`**${opt}**`), `option ${opt}`);
  assert.match(g, /never enters? requirements without/i);
});

test("AC-8: a planned track offers Run on the Feature track or Stop, keeps the type, and never auto-accepts", () => {
  const g = section(triageSkill(), "Gate G0");
  assert.ok(g.includes("**Run on the Feature track**"));
  assert.match(g, /planned/i);
  assert.match(g, /type is kept/i);
  assert.match(g, /[Aa]uto-accept never applies to a planned track/);
});

test("AC-12, NFR-3: auto-accept is narrow, still recorded, and never lets an agent pass G1 to G5", () => {
  const s = triageSkill();
  const g = section(s, "Gate G0");
  assert.match(g, /autoAccept/);
  assert.match(g, /`auto-accepted`|auto-accepted/);
  assert.match(g, /reclassify/i);
  assert.match(s, /never (bypass|skip|pass)[^\n]*G1/i);
});

test("AC-29: at G0 the user can add or remove specialists for the run, stored in state, and a mandatory one cannot be removed", () => {
  const g = section(triageSkill(), "Gate G0");
  assert.match(g, /specialists/);
  assert.match(g, /sdlc\.mjs"? specialists|sdlc\.mjs specialists/);
  assert.match(g, /`specialists`/);
  assert.match(g, /mandatoryFor/);
  assert.match(g, /refus/i);
});

test("AC-9: ## Record posts a Triage: comment through the scribe's comment-epic with every field and decision", () => {
  const r = section(triageSkill(), "Record");
  assert.match(r, /comment-epic/);
  assert.match(r, /^Triage:/m);
  for (const f of ["type", "track", "confidence", "signal", "model", "disqualifiers", "specialists", "decision"]) assert.ok(r.includes(`\`${f}\``) || r.includes(`${f}:`), f);
  for (const d of ["user-confirmed", "user-changed", "auto-accepted", "stopped"]) assert.ok(r.includes(d), d);
});

test("AC-9, AC-46: state.md documents the 3 fields, the Triage: format and the v0.3.0 defaults", () => {
  const s = readRepo("skills", "sdlc", "references", "state.md");
  assert.match(s, /"type"/);
  assert.match(s, /"track"/);
  assert.match(s, /"specialists":\s*\{"add"/);
  assert.match(s, /^Triage:/m);
  for (const d of ["user-confirmed", "user-changed", "auto-accepted", "stopped", "reclassified from"]) assert.ok(s.includes(d), d);
  assert.match(s, /`feature`/);
  assert.match(s, /`UC2`/);
  assert.match(s, /sdlc\.mjs"? state|sdlc\.mjs state/);
  assert.match(s, /not (re-run|rewritten)|never rewrit/i);
});

test("AC-9, AC-46: the example state block in state.md is valid JSON with the 3 additive fields", () => {
  const s = readRepo("skills", "sdlc", "references", "state.md");
  const block = s.match(/<!-- sdlc-state\n([\s\S]*?)\n-->/)[1].replace(/<[^>]*>/g, "x");
  const j = JSON.parse(block);
  assert.equal(j.type, "x");
  assert.equal(j.track, "x");
  assert.deepEqual(j.specialists, { add: [], remove: [] });
  for (const k of ["run", "feature", "phase", "status", "gate", "docsPr", "tickets", "failures", "fixRounds", "updated"]) assert.ok(k in j, k);
});

test("AC-15: ## Reclassify blocks the ticket, re-presents G0 with evidence, records the old type, and never auto-accepts", () => {
  const r = section(triageSkill(), "Reclassify");
  assert.match(r, /stops? that ticket's loop/i);
  assert.match(r, /`blocked`/);
  assert.match(r, /re-present/i);
  assert.match(r, /evidence/i);
  assert.match(r, /decision: reclassified from <old>/);
  assert.match(r, /updates? `type`/i);
  assert.match(r, /[Aa]uto-accept never applies to a reclassification/);
});

test("AC-56: ## Reclassify covers going back to design when the user keeps enhancement", () => {
  const r = section(triageSkill(), "Reclassify");
  assert.match(r, /design-check/);
  assert.match(r, /adr-worthy/);
});

test("AC-10: the triage skill names no label or commit prefix that triage.signals does not define", () => {
  const sig = tracksJson().triage.signals;
  const types = Object.keys(tracksJson().types);
  const s = triageSkill();
  for (const m of s.matchAll(/`type:([a-z-]+)`/g)) assert.ok(types.includes(m[1]), `type:${m[1]}`);
  assert.ok(s.includes(`\`${sig.labelPrefix}`) || s.includes("triage.signals"), "label prefix is read from triage.signals");
  for (const m of s.matchAll(/`([a-z]+)(?:\([^)]*\))?!?:`/g)) {
    if (["type", "decision"].includes(m[1])) continue;
    assert.ok(m[1] in sig.prefixes, `prefix ${m[1]}: is not in triage.signals.prefixes`);
  }
});

test("AC-13: the skill runs the triage script and treats its confidence as the answer", () => {
  const s = triageSkill();
  assert.match(s, /sdlc\.mjs"? triage|sdlc\.mjs triage/);
  assert.match(s, /modelType/);
  assert.match(s, /never (rate|set|self)/i);
});

test("AC-3: the Feature and Enhancement tracks have a live (not planned) triage step with gate G0", () => {
  for (const id of ["UC2", "UC3"]) {
    const t = tracksJson().tracks.find((x) => x.id === id);
    const step = t.before.find((s) => s.id === "triage");
    assert.equal(step.skill, "sdlc-triage", id);
    assert.equal(step.gate, "G0", id);
    assert.notEqual(step.planned, true, `${id} triage step is still planned`);
  }
});

test("AC-5, AC-9: the README has the G0 row, the Setup gate, the G0 node, the Skills row and a short types paragraph", () => {
  const r = readRepo("README.md");
  assert.match(r, /^\| G0 Work type confirmed \| at setup, before requirements \| answer in chat \|$/m);
  assert.ok(r.indexOf("| G0 Work type confirmed") < r.indexOf("| G1 Spec approved"), "G0 row must come first");
  assert.match(r, /^\| 0 Setup \| `sdlc` \| scribe, triage \| G0 \|$/m);
  assert.match(r, /G0\{\{"G0 Work type confirmed/);
  assert.match(r, /^\| `sdlc-triage` \|/m);
  assert.match(r, /G0 .*(work type|type)[^\n]*(track|auto)/i);
});
