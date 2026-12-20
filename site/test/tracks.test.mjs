import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import Ajv2020 from "ajv/dist/2020.js";
import { repoRoot, readme } from "./sources.mjs";
import { readJson, applyOps, clone } from "./sdlc.mjs";
import { validateTracks, validateSchema, unsupportedKeywords, runCli } from "../../scripts/sdlc.mjs";

const tracks = readJson("config", "tracks.json");
const schema = readJson("config", "tracks.schema.json");
const fixtureDir = join(import.meta.dirname, "fixtures", "sdlc");
const invalid = readdirSync(join(fixtureDir, "invalid-tracks")).filter((f) => f.endsWith(".json")).sort()
  .map((f) => ({ name: f.replace(/\.json$/, ""), ...JSON.parse(readFileSync(join(fixtureDir, "invalid-tracks", f), "utf8")) }));
const useCases = JSON.parse(readFileSync(join(fixtureDir, "use-cases.json"), "utf8")).tracks;

test("AC-1: the plugin's tracks.json is valid", () => {
  const r = validateTracks(tracks);
  assert.deepEqual(r.errors, []);
  assert.equal(r.ok, true);
});

test("AC-1: there are 7 invalid fixtures and each fails with its offending path", () => {
  assert.equal(invalid.length, 7);
  for (const f of invalid) {
    const r = validateTracks(applyOps(tracks, f.ops), { file: "tracks.json" });
    assert.equal(r.ok, false, `${f.name} should fail`);
    const hit = r.errors.find((e) => e.startsWith(`tracks.json: ${f.path}: `) && e.includes(f.contains));
    assert.ok(hit, `${f.name}: no error at "${f.path}" containing "${f.contains}" in ${JSON.stringify(r.errors)}`);
  }
});

test("AC-1: the schema only uses keywords the bundled validator supports", () => {
  assert.deepEqual(unsupportedKeywords(schema), []);
  assert.deepEqual(unsupportedKeywords({ type: "object", oneOf: [] }), ["oneOf"]);
});

test("AC-1: ajv agrees with the hand-written validator on every fixture", () => {
  const ajv = new Ajv2020({ allErrors: true });
  const validate = ajv.compile(schema);
  const cases = [{ name: "plugin file", doc: tracks }, ...invalid.map((f) => ({ name: f.name, doc: applyOps(tracks, f.ops) }))];
  for (const { name, doc } of cases) {
    const ours = validateSchema(doc, schema).length === 0;
    assert.equal(validate(doc), ours, `${name}: ajv and sdlc.mjs disagree`);
  }
  // The schema layer alone rejects exactly the 5 schema fixtures.
  const rejected = invalid.filter((f) => validateSchema(applyOps(tracks, f.ops), schema).length > 0).map((f) => f.layer);
  assert.deepEqual(rejected, Array(5).fill("schema"));
});

test("AC-1: the 8 type ids and their fields", () => {
  assert.deepEqual(Object.keys(tracks.types).sort(),
    ["bug", "chore", "enhancement", "feature", "hotfix", "security-fix", "solution", "spike"]);
  for (const [id, t] of Object.entries(tracks.types)) {
    assert.equal(typeof t.shipsCode, "boolean", id);
    assert.ok(["S", "M", "L"].includes(t.maxSize), id);
  }
  assert.equal(tracks.types.spike.shipsCode, false);
  assert.match(tracks.types.enhancement.contract, /existing feature/);
});

test("AC-2: ten tracks UC1 to UC10 with the interview's names, status, plannedRun and step labels", () => {
  assert.equal(tracks.tracks.length, 10);
  assert.equal(useCases.length, 10);
  tracks.tracks.forEach((t, i) => {
    const want = useCases[i];
    assert.equal(t.id, want.id);
    assert.equal(t.name, want.name, t.id);
    assert.equal(t.status, want.status, t.id);
    assert.equal(t.plannedRun, want.plannedRun, t.id);
    assert.deepEqual(t.before.map((s) => s.label), want.before, `${t.id} before`);
    assert.deepEqual(t.after.map((s) => s.label), want.after, `${t.id} after`);
  });
});

test("AC-2: only UC2 and UC3 are available, and every planned step in an available track is marked", () => {
  assert.deepEqual(tracks.tracks.filter((t) => t.status === "available").map((t) => t.id), ["UC2", "UC3"]);
  for (const t of tracks.tracks.filter((x) => x.status === "planned")) {
    assert.equal(t.before.concat(t.after).every((s) => s.planned === true), true, `${t.id}: every step of a planned track is planned`);
  }
});

test("AC-26: UC2 starts with the optional idea step (no phase, gate or planned flag)", () => {
  const uc2 = tracks.tracks.find((t) => t.id === "UC2");
  assert.deepEqual(uc2.before[0], { id: "idea", label: "Idea (optional)", kind: "skill", skill: "sdlc-spark", agents: ["sdlc-researcher"], template: "idea-brief" });
  for (const k of ["phase", "gate", "planned"]) assert.equal(k in uc2.before[0], false, k);
  assert.equal(uc2.before[1].id, "setup");
});

test("AC-2: UC3 follows AC-51 (no G1 or G3, design check by condition)", () => {
  const uc3 = tracks.tracks.find((t) => t.id === "UC3");
  assert.deepEqual(uc3.types, ["enhancement"]);
  assert.equal(uc3.usesLoop, true);
  assert.deepEqual(uc3.before.map((s) => s.id), ["triage", "ticket-acs", "design-check"]);
  assert.deepEqual(uc3.after.map((s) => s.id), ["docs", "batched-release", "light-signoff"]);
  assert.equal(uc3.before[2].condition, "adr-worthy");
  assert.deepEqual(uc3.after[0].agents, ["sdlc-tech-writer"]);
  const gates = uc3.before.concat(uc3.after).map((s) => s.gate).filter(Boolean);
  assert.deepEqual(gates, ["G0", "G2", "G5"]);
});

// README phase table: [{ phase, skill, gate }]
const readmePhases = (() => {
  const m = readme.match(/\|\s*Phase\s*\|\s*Skill\s*\|[^\n]*\n\|[-| ]+\|\n((?:\|[^\n]*\n?)+)/);
  return m[1].trim().split("\n").map((l) => {
    const [cell, skill, , gate] = l.split("|").slice(1, -1).map((c) => c.trim());
    return { phase: Number(cell.match(/^(\d+)/)[1]), skill: skill.replace(/`/g, ""), gate: gate.replace(/`/g, "") };
  });
})();

test("AC-3: the Feature track's built phase steps equal the README phase table (planned steps skipped)", () => {
  const uc2 = tracks.tracks.find((t) => t.id === "UC2");
  const steps = [...uc2.before, ...tracks.loop, ...uc2.after].filter((s) => s.phase !== undefined && !s.planned);
  const byPhase = new Map();
  for (const s of steps) {
    const e = byPhase.get(s.phase) ?? { skills: new Set(), gates: new Set() };
    // A `kind: "skill"` step is a sub-skill the phase's own skill follows (triage in Setup), so it adds a gate but not a README skill.
    if (s.skill && s.kind !== "skill") e.skills.add(s.skill);
    if (s.gate) e.gates.add(s.gate);
    byPhase.set(s.phase, e);
  }
  const fromTrack = [...byPhase.entries()].sort(([a], [b]) => a - b).map(([phase, e]) => ({
    phase, skill: [...e.skills].join("+"), gate: [...e.gates].join("+") || "none",
  }));
  assert.deepEqual(fromTrack, readmePhases);
  assert.deepEqual(fromTrack.map((p) => p.phase), [0, 1, 2, 3, 4, 5, 6, 7]);
});

test("AC-4: the loop order and every usesLoop reference", () => {
  assert.deepEqual(tracks.loop.map((s) => s.id), ["implement", "spec-review", "quality-review", "specialists", "ci-green", "merge"]);
  assert.deepEqual(tracks.loop[3].agents, ["sdlc-security-reviewer", "sdlc-performance-reviewer", "sdlc-accessibility-reviewer", "sdlc-data-reviewer"]);
  assert.equal(tracks.loop[5].gate, "G4");
  const loopIds = new Set(tracks.loop.map((s) => s.id));
  for (const t of tracks.tracks) {
    assert.equal(typeof t.usesLoop, "boolean", t.id);
    for (const s of t.before.concat(t.after)) assert.equal(loopIds.has(s.id), false, `${t.id} repeats loop step ${s.id}`);
  }
  const served = new Set(tracks.tracks.filter((t) => t.usesLoop).flatMap((t) => t.types));
  for (const [id, def] of Object.entries(tracks.types)) {
    if (def.shipsCode) assert.ok(served.has(id), `${id} ships code but no loop track serves it`);
  }
});

test("AC-4: a track repeating a loop step, or a code type with no loop track, fails", () => {
  const dup = applyOps(tracks, [{ op: "push", path: ["tracks", 1, "after"], value: { id: "merge", label: "Merge", kind: "gate" } }]);
  assert.ok(validateTracks(dup).errors.some((e) => e.includes("repeats a core loop step")));
  const noLoop = applyOps(tracks, [{ op: "set", path: ["tracks", 1, "usesLoop"], value: false }]);
  assert.ok(validateTracks(noLoop).errors.some((e) => e.includes('type "feature" ships code')));
});

test("CLI: validate exits 0 on the plugin, 1 on an invalid file, 2 on a usage error or a missing file", () => {
  const node = (args) => spawnSync(process.execPath, [join(repoRoot, "scripts", "sdlc.mjs"), ...args], { encoding: "utf8" });
  const ok = node(["validate", "--plugin", repoRoot]);
  assert.equal(ok.status, 0, ok.stderr);
  assert.deepEqual(JSON.parse(ok.stdout), { ok: true, errors: [] });

  const missing = node(["validate", "--plugin", repoRoot, "--tracks", join(repoRoot, "config", "nope.json")]);
  assert.equal(missing.status, 2); // a missing input file is a usage error, not a rule failure
  assert.match(missing.stderr, /nope\.json: \$: file not found/);

  assert.equal(node(["frobnicate"]).status, 2);
  assert.equal(node([]).status, 2);
  assert.equal(node(["validate", "--tracks"]).status, 2);
  assert.equal(node(["validate", "--bogus", "x"]).status, 2);
});

test("CLI: runCli reports a bad tracks file on stderr, one line per error", () => {
  const bad = join(fixtureDir, "bad-tracks.json");
  const r = runCli(["validate", "--tracks", bad]);
  assert.equal(r.code, 1);
  const lines = r.stderr.trim().split("\n");
  assert.ok(lines.length >= 1);
  for (const l of lines) assert.match(l, /^.+: .+: .+$/);
  assert.equal(JSON.parse(r.stdout).ok, false);
});

test("validators are pure: the same input gives the same output twice", () => {
  for (const f of invalid) {
    const doc = applyOps(tracks, f.ops);
    assert.deepEqual(validateTracks(clone(doc)), validateTracks(clone(doc)));
  }
});

// --- AC-10, AC-11: triage data -----------------------------------------------------
test("AC-10: triage.signals holds the label prefix, the 10 commit prefixes and the 2 bots", () => {
  assert.deepEqual(tracks.triage.signals, {
    labelPrefix: "type:",
    prefixes: { feat: "feature", fix: "bug", chore: "chore", build: "chore", ci: "chore", refactor: "chore", deps: "chore", docs: "chore", perf: "enhancement", security: "security-fix" },
    bots: { "dependabot[bot]": "chore", "renovate[bot]": "chore" },
  });
});

test("AC-11: triage.disqualifiers has the 8 default ids with their words", () => {
  const d = tracks.triage.disqualifiers;
  assert.deepEqual(d.map((x) => x.id), ["urgency-wording", "security-wording", "new-dependency", "data-migration", "auth-change", "public-interface", "size-over-limit", "specialist-path"]);
  assert.deepEqual(d[0].words, ["production", "prod", "outage", "down", "urgent", "incident", "hotfix"]);
  assert.deepEqual(d[1].words, ["security", "CVE", "vulnerability", "exploit"]);
  assert.deepEqual(d.slice(2, 6).map((x) => x.fact), ["newDependency", "dataMigration", "authChange", "publicInterface"]);
  assert.deepEqual(d.slice(6).map((x) => x.kind), ["size", "specialist-paths"]);
});

test("AC-10: every signal maps to a defined type", () => {
  const { prefixes, bots } = tracks.triage.signals;
  for (const t of [...Object.values(prefixes), ...Object.values(bots)]) assert.ok(t in tracks.types, t);
});
