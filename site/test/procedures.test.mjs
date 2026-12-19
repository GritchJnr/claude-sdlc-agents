// AC-16, AC-17, AC-20, AC-21, NFR-4: layered config, tracks, template guard and repo instructions via `resolve`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot } from "./sources.mjs";
import { deepMerge, resolve, resolveSpecialists, gateErrors, triage, compileGlob } from "../../scripts/sdlc.mjs";

const script = join(repoRoot, "scripts", "sdlc.mjs");
const cli = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
const fixtures = join(import.meta.dirname, "fixtures", "sdlc", "template-overrides");
const pluginTracks = JSON.parse(readFileSync(join(repoRoot, "config", "tracks.json"), "utf8"));
const pluginConfig = JSON.parse(readFileSync(join(repoRoot, "config", "sdlc.json"), "utf8"));

// A repo whose .sdlc/ holds the given files: a string is written as is, anything else as JSON.
function repoWith(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-resolve-"));
  for (const [rel, body] of Object.entries(files)) {
    const f = join(dir, ".sdlc", rel);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, typeof body === "string" ? body : JSON.stringify(body));
  }
  return dir;
}
// Resolve twice and require identical output (NFR-4).
function resolveTwice(files) {
  const repo = repoWith(files);
  const a = resolve(repoRoot, repo);
  assert.deepEqual(resolve(repoRoot, repo), a);
  return a;
}

// --- AC-16: config layering -------------------------------------------------
test("AC-16: no .sdlc/ gives the plugin config and tracks unchanged", () => {
  const r = resolveTwice({});
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.config, pluginConfig);
  assert.deepEqual(r.tracks, pluginTracks);
  assert.deepEqual(r.repoInstructions, {});
  assert.deepEqual(r.warnings, []);
  assert.ok(r.templates.spec.endsWith(join("templates", "spec.md")));
});

test("AC-16: a scalar override replaces that key and keeps the rest", () => {
  const r = resolveTwice({ "config.json": { maxFixRounds: 5 } });
  assert.deepEqual(r.errors, []);
  assert.equal(r.config.maxFixRounds, 5);
  assert.deepEqual({ ...r.config, maxFixRounds: pluginConfig.maxFixRounds }, pluginConfig);
});

test("AC-16: objects merge key by key (models), so other agents keep their model", () => {
  const r = resolveTwice({ "config.json": { models: { "sdlc-scribe": "sonnet" } } });
  assert.equal(r.config.models["sdlc-scribe"], "sonnet");
  assert.equal(r.config.models["sdlc-architect"], pluginConfig.models["sdlc-architect"]);
});

test("AC-16: arrays and scalars in the override replace the default; objects merge", () => {
  assert.deepEqual(deepMerge({ a: [1, 2, 3], o: { x: 1, y: 2 }, s: 1 }, { a: [9], o: { y: 3 }, s: 2 }), { a: [9], o: { x: 1, y: 3 }, s: 2 });
  assert.deepEqual(deepMerge({ a: { b: 1 } }, { a: [1] }), { a: [1] });
});

test("AC-16: a merged config that breaks the schema stops with an error naming the file and path", () => {
  const r = resolveTwice({ "config.json": { maxFixRounds: "two", bogus: 1 } });
  assert.ok(r.errors.some((e) => e.includes(".sdlc/config.json: maxFixRounds")), r.errors.join("\n"));
  assert.ok(r.errors.some((e) => e.includes(".sdlc/config.json: bogus")), r.errors.join("\n"));
});

test("AC-16: .sdlc/config.json that is not JSON is an error naming the file", () => {
  const r = resolve(repoRoot, repoWith({ "config.json": "{nope" }));
  assert.ok(r.errors.some((e) => e.startsWith(".sdlc/config.json:")), r.errors.join("\n"));
});

// --- AC-17: tracks layering --------------------------------------------------
test("AC-17: a valid override of a type contract text is merged", () => {
  const text = "Restores the documented behaviour, proven by a failing test, and nothing else.";
  const r = resolveTwice({ "tracks.json": { types: { bug: { contract: text } } } });
  assert.deepEqual(r.errors, []);
  assert.equal(r.tracks.types.bug.contract, text);
  assert.equal(r.tracks.types.bug.name, pluginTracks.types.bug.name);
  assert.equal(r.tracks.types.feature.contract, pluginTracks.types.feature.contract);
});

test("AC-17: a track override merges by id and replaces its fields", () => {
  const r = resolveTwice({ "tracks.json": { tracks: [{ id: "UC2", description: "Our feature flow." }] } });
  assert.deepEqual(r.errors, []);
  const uc2 = r.tracks.tracks.find((t) => t.id === "UC2");
  assert.equal(uc2.description, "Our feature flow.");
  assert.deepEqual(uc2.before, pluginTracks.tracks[1].before);
  assert.equal(r.tracks.tracks.length, pluginTracks.tracks.length);
});

test("AC-17: an added type id is an error naming the file and path", () => {
  const r = resolveTwice({ "tracks.json": { types: { epic: { name: "Epic", description: "d", contract: "c", shipsCode: false, maxSize: "L" } } } });
  assert.ok(r.errors.some((e) => e.startsWith(".sdlc/tracks.json: types.epic:") && e.includes("new type")), r.errors.join("\n"));
});

test("AC-17: an added track id is an error naming the file and path", () => {
  const r = resolveTwice({ "tracks.json": { tracks: [{ id: "UC99", name: "Mine" }] } });
  assert.ok(r.errors.some((e) => e.startsWith(".sdlc/tracks.json: tracks[UC99]:") && e.includes("new track")), r.errors.join("\n"));
});

test("AC-17: marking a planned track available is an error", () => {
  const planned = pluginTracks.tracks.find((t) => t.status === "planned");
  assert.ok(planned, "fixture needs a planned track in the plugin");
  const r = resolveTwice({ "tracks.json": { tracks: [{ id: planned.id, status: "available" }] } });
  assert.ok(r.errors.some((e) => e.startsWith(`.sdlc/tracks.json: tracks[${planned.id}].status:`)), r.errors.join("\n"));
});

test("AC-17: removing the loop from a track that serves a code-shipping type is an error", () => {
  const r = resolveTwice({ "tracks.json": { tracks: [{ id: "UC2", usesLoop: false }] } });
  assert.ok(r.errors.some((e) => e.startsWith(".sdlc/tracks.json: tracks[UC2].usesLoop:")), r.errors.join("\n"));
  const uc2 = pluginTracks.tracks[1];
  const strip = (steps) => steps.filter((s) => s.kind !== "loop");
  if ([...uc2.before, ...uc2.after].some((s) => s.kind === "loop")) {
    const r2 = resolveTwice({ "tracks.json": { tracks: [{ id: "UC2", before: strip(uc2.before), after: strip(uc2.after) }] } });
    assert.ok(r2.errors.some((e) => e.startsWith(".sdlc/tracks.json: tracks[UC2]")), r2.errors.join("\n"));
  }
});

const coreLoop = pluginTracks.loop;
const loopOverrides = {
  "makes spec-review conditional": [{ id: coreLoop[0].id, condition: "hasUi" }],
  "marks spec-review planned": [{ id: coreLoop[0].id, planned: true }],
  "swaps the agents of a review stage": [{ id: coreLoop[0].id, agents: ["sdlc-scribe"] }],
  "demotes a gate to a phase": [{ id: coreLoop[coreLoop.length - 1].id, kind: "phase" }],
  "appends an arbitrary step": [{ id: "extra", label: "Extra", kind: "agent" }],
};
for (const [name, loop] of Object.entries(loopOverrides)) {
  test(`AC-17: a repo loop override that ${name} is an error naming loop`, () => {
    const r = resolveTwice({ "tracks.json": { loop } });
    assert.ok(r.errors.some((e) => e.startsWith(".sdlc/tracks.json: loop:")), r.errors.join("\n"));
  });
}

test("AC-17: a loop override stops resolve with exit 1", () => {
  const repo = repoWith({ "tracks.json": JSON.stringify({ loop: loopOverrides["swaps the agents of a review stage"] }) });
  const r = cli("resolve", "--plugin", repoRoot, "--repo", repo);
  assert.equal(r.status, 1, r.stderr);
  assert.ok(r.stderr.includes("loop"), r.stderr);
});

test("AC-17: changing usesLoop on any track is an error", () => {
  for (const t of pluginTracks.tracks) {
    const r = resolveTwice({ "tracks.json": { tracks: [{ id: t.id, usesLoop: !t.usesLoop }] } });
    assert.ok(r.errors.some((e) => e.startsWith(`.sdlc/tracks.json: tracks[${t.id}].usesLoop:`)), `${t.id}: ${r.errors.join("\n")}`);
  }
});

test("AC-17: a merged tracks file that breaks the schema or semantics is an error", () => {
  const r = resolveTwice({ "tracks.json": { tracks: [{ id: "UC2", before: [{ id: "x", label: "X", kind: "agent", condition: "nope" }] }] } });
  assert.ok(r.errors.some((e) => e.includes(".sdlc/tracks.json")), r.errors.join("\n"));
});

// --- AC-20: template overrides are guarded -----------------------------------
test("AC-20: a valid template override is resolved to the repo path", () => {
  const repo = repoWith({ "templates/spec.md": readFileSync(join(repoRoot, "templates", "spec.md"), "utf8") + "\nExtra.\n" });
  const r = resolve(repoRoot, repo);
  assert.deepEqual(r.errors, []);
  assert.equal(r.templates.spec, join(repo, ".sdlc", "templates", "spec.md"));
});

for (const [dir, as, missing] of [
  ["no-ac-table", "spec", "ID | Criterion | Check by"],
  ["pr-body-no-docs", "pr-body", "## Documentation impact"],
  ["design-no-map", "design", "AC | Satisfied by | How it will be tested"],
]) {
  test(`AC-20: override ${dir} stops resolve (exit 1) naming the file and ${missing}`, () => {
    const repo = repoWith({ [`templates/${as}.md`]: readFileSync(join(fixtures, dir, `${as}.md`), "utf8") });
    const r = cli("resolve", "--plugin", repoRoot, "--repo", repo);
    assert.equal(r.status, 1, r.stderr);
    assert.ok(r.stderr.includes(join(".sdlc", "templates", `${as}.md`)), r.stderr);
    assert.ok(r.stderr.includes(missing), r.stderr);
    assert.ok(JSON.parse(r.stdout).errors.length > 0);
  });
}

test("AC-20: an override named for no plugin template is a warning, not used", () => {
  const r = resolve(repoRoot, repoWith({ "templates/mystery.md": "# x\n" }));
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some((w) => w.includes("mystery")), r.warnings.join("\n"));
  assert.equal(r.templates.mystery, undefined);
});

// --- AC-21: repo instructions ------------------------------------------------
test("AC-21: .sdlc/agents/<agent>.md is listed under repoInstructions", () => {
  const repo = repoWith({ "agents/sdlc-implementer.md": "Use pnpm.\n" });
  const r = resolve(repoRoot, repo);
  assert.deepEqual(r.warnings, []);
  assert.deepEqual(r.repoInstructions, { "sdlc-implementer": join(repo, ".sdlc", "agents", "sdlc-implementer.md") });
});

test("AC-21: an unknown agent name gives a warning that names it", () => {
  const r = resolveTwice({ "agents/foo.md": "hi\n" });
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some((w) => w.includes("foo")), r.warnings.join("\n"));
  assert.equal(r.repoInstructions.foo, undefined);
});

// --- CLI and exit codes -------------------------------------------------------
test("CLI: resolve prints JSON on stdout, exits 0, and prints warnings on stderr", () => {
  const repo = repoWith({ "agents/foo.md": "hi\n" });
  const r = cli("resolve", "--plugin", repoRoot, "--repo", repo);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(Object.keys(out).sort(), ["config", "errors", "repoInstructions", "templates", "tracks", "warnings"]);
  assert.match(r.stderr, /foo/);
});

test("CLI: resolve without --repo uses the plugin only", () => {
  assert.equal(cli("resolve", "--plugin", repoRoot).status, 0);
});

test("CLI: resolve exits 1 with the errors on stderr, one per line", () => {
  const r = cli("resolve", "--plugin", repoRoot, "--repo", repoWith({ "tracks.json": { tracks: [{ id: "UC99" }] } }));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^\.sdlc\/tracks\.json: tracks\[UC99\]/m);
});

test("CLI: a missing or unreadable input file is a usage error (exit 2) on every command", () => {
  const nope = join(tmpdir(), "sdlc-does-not-exist");
  assert.equal(cli("validate", "--plugin", repoRoot, "--tracks", join(nope, "t.json")).status, 2);
  assert.equal(cli("validate", "--plugin", repoRoot, "--config", join(nope, "c.json")).status, 2);
  assert.equal(cli("guard", "--plugin", repoRoot, "--file", join(nope, "x.md"), "--as", "spec").status, 2);
  assert.equal(cli("resolve", "--plugin", repoRoot, "--repo", nope).status, 2);
  assert.equal(cli("resolve", "--plugin", nope).status, 2);
  assert.equal(cli("templates", "--plugin", repoRoot, "--repo", nope, "--names", "spec").status, 2);
  assert.equal(cli("validate", "--plugin", repoRoot, "--tracks", tmpdir()).status, 2);
  assert.match(cli("validate", "--plugin", repoRoot, "--tracks", join(nope, "t.json")).stderr, /t\.json: \$: file not found/);
});

test("CLI: a file that exists but is not JSON is still a validation failure (exit 1)", () => {
  const f = join(repoWith({ "x.json": "{nope" }), ".sdlc", "x.json");
  assert.equal(cli("validate", "--plugin", repoRoot, "--tracks", f).status, 1);
});

// --- NFR-3 / AC-17: gated steps cannot be removed or changed by a repo ---------------
const trackById = (id) => pluginTracks.tracks.find((t) => t.id === id);
const gatedOf = (id) => [...trackById(id).before, ...trackById(id).after].filter((s) => s.gate);
const without = (steps, stepId) => steps.filter((s) => s.id !== stepId);
const edit = (steps, stepId, patch) => steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s));
const gateError = (r, track, step, gate) =>
  r.errors.some((e) => e === `.sdlc/tracks.json: tracks.${track}: step "${step}" carries gate ${gate} and cannot be removed or changed by a repo`);
const override = (id, before, after) => ({ "tracks.json": { tracks: [{ id, before, after }] } });

for (const [step, gate] of [["requirements", "G1"], ["design", "G2"], ["plan", "G3"], ["signoff", "G5"]]) {
  test(`NFR-3: removing the ${gate} step "${step}" from UC2 is an error naming file, track, step and gate`, () => {
    const uc2 = trackById("UC2");
    const r = resolveTwice(override("UC2", without(uc2.before, step), without(uc2.after, step)));
    assert.ok(gateError(r, "UC2", step, gate), r.errors.join("\n"));
  });
}

test("NFR-3: emptying before and after on UC2 is an error for every gated step", () => {
  const r = resolveTwice(override("UC2", [], []));
  for (const s of gatedOf("UC2")) assert.ok(gateError(r, "UC2", s.id, s.gate), `${s.id}: ${r.errors.join("\n")}`);
  const repo = repoWith(override("UC2", [], []));
  const c = cli("resolve", "--plugin", repoRoot, "--repo", repo);
  assert.equal(c.status, 1, c.stderr);
  assert.ok(c.stderr.includes('step "signoff" carries gate G5'), c.stderr);
});

test("NFR-3: changing a gated step's gate value is an error", () => {
  const uc2 = trackById("UC2");
  const r = resolveTwice(override("UC2", edit(uc2.before, "requirements", { gate: "G2" }), uc2.after));
  assert.ok(gateError(r, "UC2", "requirements", "G1"), r.errors.join("\n"));
  const r2 = resolveTwice(override("UC2", uc2.before, edit(uc2.after, "signoff", { gate: undefined })));
  assert.ok(gateError(r2, "UC2", "signoff", "G5"), r2.errors.join("\n"));
});

test("NFR-3: making a gated step planned is an error", () => {
  const uc2 = trackById("UC2");
  const r = resolveTwice(override("UC2", uc2.before, edit(uc2.after, "signoff", { planned: true })));
  assert.ok(gateError(r, "UC2", "signoff", "G5"), r.errors.join("\n"));
});

test("NFR-3: adding a condition to a gated step is an error", () => {
  const uc2 = trackById("UC2");
  const r = resolveTwice(override("UC2", edit(uc2.before, "design", { condition: "adr-worthy" }), uc2.after));
  assert.ok(gateError(r, "UC2", "design", "G2"), r.errors.join("\n"));
});

test("NFR-3: reordering two gated steps is an error", () => {
  const uc2 = trackById("UC2");
  const byId = (id) => uc2.before.find((s) => s.id === id);
  const swapped = uc2.before.map((s) => (s.id === "requirements" ? byId("design") : s.id === "design" ? byId("requirements") : s));
  const r = resolveTwice(override("UC2", swapped, uc2.after));
  assert.ok(r.errors.some((e) => e.startsWith(".sdlc/tracks.json: tracks.UC2: step ") && e.includes("carries gate")), r.errors.join("\n"));
});

test("NFR-3: relabelling a gated step is allowed", () => {
  const uc2 = trackById("UC2");
  const r = resolveTwice(override("UC2", edit(uc2.before, "requirements", { label: "Discovery" }), uc2.after));
  assert.deepEqual(r.errors, []);
  assert.equal(r.tracks.tracks.find((t) => t.id === "UC2").before.find((s) => s.id === "requirements").label, "Discovery");
});

// A gated step keeps its agents, skill, kind and phase; only labels may change.
const fieldError = (r, track, step, gate, field) =>
  r.errors.some((e) => e === `.sdlc/tracks.json: tracks.${track}: step "${step}" carries gate ${gate} and its ${field} cannot be changed by a repo`);
for (const [field, step, gate, patch] of [
  ["agents", "design", "G2", { agents: ["sdlc-scribe"] }],
  ["skill", "signoff", "G5", { skill: "sdlc-build" }],
  ["kind", "plan", "G3", { kind: "agent" }],
  ["phase", "requirements", "G1", { phase: 5 }],
]) {
  test(`NFR-3: changing the ${field} of gated step "${step}" on UC2 is an error naming the field`, () => {
    const uc2 = trackById("UC2");
    const inBefore = uc2.before.some((s) => s.id === step);
    const r = resolveTwice(override("UC2", inBefore ? edit(uc2.before, step, patch) : uc2.before, inBefore ? uc2.after : edit(uc2.after, step, patch)));
    assert.ok(fieldError(r, "UC2", step, gate, field), r.errors.join("\n"));
    assert.equal(cli("resolve", "--plugin", repoRoot, "--repo", repoWith(override("UC2", inBefore ? edit(uc2.before, step, patch) : uc2.before, inBefore ? uc2.after : edit(uc2.after, step, patch)))).status, 1);
  });
}

test("NFR-3: changing the skill of gated step \"design-check\" on UC3 is an error", () => {
  const uc3 = trackById("UC3");
  const r = resolveTwice(override("UC3", edit(uc3.before, "design-check", { skill: "sdlc-build" }), uc3.after));
  assert.ok(fieldError(r, "UC3", "design-check", "G2", "skill"), r.errors.join("\n"));
});

test("NFR-3: relabelling a gated step with its other fields intact still passes", () => {
  const uc2 = trackById("UC2");
  const d = uc2.before.find((s) => s.id === "design");
  const r = resolveTwice(override("UC2", edit(uc2.before, "design", { ...d, label: "Architecture" }), uc2.after));
  assert.deepEqual(r.errors, []);
});

test("NFR-3: removing, reordering and adding steps without a gate is allowed", () => {
  const uc2 = trackById("UC2");
  const r = resolveTwice(override("UC2", without(uc2.before, "adr-compliance"), [...without(uc2.after, "retro"), { id: "notify", label: "Notify", kind: "skill", planned: true }]));
  assert.deepEqual(r.errors, []);
});

test("NFR-3: UC3's gated steps cannot be removed either", () => {
  const uc3 = trackById("UC3");
  const r1 = resolveTwice(override("UC3", uc3.before, without(uc3.after, "light-signoff")));
  assert.ok(gateError(r1, "UC3", "light-signoff", "G5"), r1.errors.join("\n"));
  const r2 = resolveTwice(override("UC3", without(uc3.before, "design-check"), uc3.after));
  assert.ok(gateError(r2, "UC3", "design-check", "G2"), r2.errors.join("\n"));
  const r3 = resolveTwice(override("UC3", [], []));
  assert.ok(gateError(r3, "UC3", "triage", "G0"), r3.errors.join("\n"));
});

test("NFR-3: a gate-preserving override on every track is unchanged by the rule", () => {
  for (const t of pluginTracks.tracks) {
    const r = resolveTwice({ "tracks.json": { tracks: [{ id: t.id, before: t.before, after: t.after }] } });
    assert.deepEqual(r.errors, [], t.id);
  }
});

// --- AC-16: specialists.<agent>.paths is replaced, not merged ---------------------
const SEC = "sdlc-security-reviewer";
const PERF = "sdlc-performance-reviewer";
const A11Y = "sdlc-accessibility-reviewer";
const DATA = "sdlc-data-reviewer";

test("AC-16: an override of specialists.<agent>.paths replaces the array and keeps the rest", () => {
  const r = resolveTwice({ "config.json": { specialists: { [PERF]: { paths: ["perf/**"] } } } });
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.config.specialists[PERF].paths, ["perf/**"]);
  assert.deepEqual(r.config.specialists[SEC], pluginConfig.specialists[SEC]);
  assert.deepEqual(r.config.specialists[PERF].types, pluginConfig.specialists[PERF].types);
});

// --- AC-27: the security rule on override -----------------------------------------
test("AC-27: an override dropping hotfix from mandatoryFor stops resolve naming the path", () => {
  const files = { "config.json": { specialists: { [SEC]: { mandatoryFor: ["security-fix"] } } } };
  const r = resolveTwice(files);
  assert.deepEqual(r.errors, [`.sdlc/config.json: specialists.${SEC}.mandatoryFor: must include "hotfix"`]);
  assert.deepEqual(r.config.specialists[SEC], pluginConfig.specialists[SEC]);
  const c = cli("resolve", "--plugin", repoRoot, "--repo", repoWith(files));
  assert.equal(c.status, 1);
  assert.match(c.stderr, /specialists\.sdlc-security-reviewer\.mandatoryFor: must include "hotfix"/);
});

test("AC-27: an override dropping security-fix from types stops resolve", () => {
  const r = resolveTwice({ "config.json": { specialists: { [SEC]: { types: ["hotfix"] } } } });
  assert.deepEqual(r.errors, [`.sdlc/config.json: specialists.${SEC}.types: must include "security-fix"`]);
});

test("AC-27: an override that keeps both ids and adds paths is accepted", () => {
  const r = resolveTwice({ "config.json": { specialists: { [SEC]: { paths: ["infra/**"], types: ["security-fix", "hotfix", "chore"] } } } });
  assert.deepEqual(r.errors, []);
});

// --- AC-28: resolution ------------------------------------------------------------
const base = { config: pluginConfig };
const names = (r) => r.set.map((m) => m.agent);
const run = (input, resolved = base) => {
  const a = resolveSpecialists(resolved, input);
  assert.deepEqual(resolveSpecialists(resolved, structuredClone(input)), a); // NFR-4
  return a;
};

test("AC-28: no match gives an empty set", () => {
  assert.deepEqual(run({ type: "feature", changedFiles: ["README.md", "src/util.js"] }), { set: [], refused: [] });
  assert.deepEqual(run({ type: "feature", changedFiles: [] }), { set: [], refused: [] });
});

test("AC-28: a path match adds the specialist with the file as the reason", () => {
  const r = run({ type: "feature", changedFiles: ["db/migrations/1.sql", "README.md"] });
  assert.deepEqual(names(r), [PERF, DATA]);
  assert.deepEqual(r.set[0].reasons, ["path db/migrations/1.sql matches **/*.sql"]);
  assert.ok(r.set[1].reasons.includes("path db/migrations/1.sql matches **/*migrat*/**"));
  assert.ok(r.set[1].reasons.every((x) => x.startsWith("path db/migrations/1.sql matches ")));
});

test("AC-28: a type match adds security with the type as the reason", () => {
  const r = run({ type: "hotfix", changedFiles: [] });
  assert.deepEqual(names(r), [SEC]);
  assert.ok(r.set[0].reasons.includes("type hotfix"));
  assert.ok(r.set[0].reasons.includes("mandatory for hotfix"));
});

test("AC-28: run-level add includes a specialist with nothing else triggering it", () => {
  const r = run({ type: "feature", changedFiles: [], run: { add: [A11Y], remove: [] } });
  assert.deepEqual(r.set, [{ agent: A11Y, reasons: ["added for this run"] }]);
});

test("AC-28: run-level remove drops a path-matched specialist; per-PR removal drops another", () => {
  const files = ["a.css", "db/migrations/1.sql"];
  assert.deepEqual(names(run({ type: "feature", changedFiles: files, run: { add: [], remove: [A11Y] } })), [PERF, DATA]);
  assert.deepEqual(names(run({ type: "feature", changedFiles: files, prRemove: [PERF, DATA] })), [A11Y]);
});

test("AC-28: removing a mandatory specialist is refused and it stays in the set", () => {
  for (const input of [{ run: { add: [], remove: [SEC] } }, { prRemove: [SEC] }]) {
    const r = run({ type: "security-fix", changedFiles: [], ...input });
    assert.deepEqual(names(r), [SEC]);
    assert.equal(r.refused.length, 1);
    assert.equal(r.refused[0].agent, SEC);
    assert.match(r.refused[0].reason, /mandatory for security-fix/);
  }
  // not mandatory for this type, so the removal stands
  const ok = run({ type: "feature", changedFiles: ["package.json"], prRemove: [SEC] });
  assert.deepEqual(ok, { set: [], refused: [] });
});

test("AC-28: add of an agent with no specialists entry is refused; unknown removals are ignored", () => {
  const r = run({ type: "feature", changedFiles: [], run: { add: ["sdlc-nope"], remove: ["sdlc-nope2"] } });
  assert.deepEqual(r.set, []);
  assert.equal(r.refused.length, 1);
  assert.equal(r.refused[0].agent, "sdlc-nope");
});

test("AC-28: a repo override of paths changes what matches, and the order is stable", () => {
  const resolved = resolveTwice({ "config.json": { specialists: { [PERF]: { paths: ["perf/**"] } } } });
  const r = run({ type: "feature", changedFiles: ["z.css", "perf/a.js", "db/migrations/1.sql"] }, resolved);
  assert.deepEqual(names(r), [PERF, A11Y, DATA]);
  assert.deepEqual(r.set[0].reasons, ["path perf/a.js matches perf/**"]);
});

test("AC-28: ./ prefixes and file order do not change the result", () => {
  const a = run({ type: "feature", changedFiles: ["./a.css", "src/auth/x.js"] });
  const b = run({ type: "feature", changedFiles: ["src/auth/x.js", "a.css"] });
  assert.deepEqual(a, b);
});

test("AC-28: the specialists command resolves from an input file, twice the same", () => {
  const dir = repoWith({});
  const input = join(dir, "in.json");
  writeFileSync(input, JSON.stringify({ type: "hotfix", changedFiles: ["a.css"], prRemove: [SEC] }));
  const a = cli("specialists", "--plugin", repoRoot, "--repo", dir, "--input", input);
  assert.equal(a.status, 0, a.stderr);
  assert.deepEqual(cli("specialists", "--plugin", repoRoot, "--repo", dir, "--input", input).stdout, a.stdout);
  const out = JSON.parse(a.stdout);
  assert.deepEqual(out.set.map((m) => m.agent), [SEC, A11Y]);
  assert.equal(out.refused[0].agent, SEC);
});

test("AC-28: the specialists command uses the repo layer and fails on a bad override or input", () => {
  const dir = repoWith({ "config.json": { specialists: { [A11Y]: { paths: ["ui/**"] } } } });
  const input = join(dir, "in.json");
  writeFileSync(input, JSON.stringify({ type: "feature", changedFiles: ["ui/a.txt", "a.css"] }));
  assert.deepEqual(JSON.parse(cli("specialists", "--plugin", repoRoot, "--repo", dir, "--input", input).stdout).set.map((m) => m.reasons[0]), ["path ui/a.txt matches ui/**"]);
  const bad = repoWith({ "config.json": { specialists: { [SEC]: { mandatoryFor: [] } } } });
  const r = cli("specialists", "--plugin", repoRoot, "--repo", bad, "--input", input);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /mandatoryFor: must include "hotfix"/);
  writeFileSync(input, JSON.stringify({ changedFiles: "x" }));
  const r2 = cli("specialists", "--plugin", repoRoot, "--input", input);
  assert.equal(r2.status, 1);
  assert.match(r2.stderr, /in\.json: type: /);
  assert.equal(cli("specialists", "--plugin", repoRoot).status, 2);
  assert.equal(cli("specialists", "--plugin", repoRoot, "--input", join(dir, "nope.json")).status, 2);
});

// --- AC-17: gated step template pinning; AC-27: security paths and path length -------------
const templateError = (r, track, step, gate) =>
  r.errors.some((e) => e === `.sdlc/tracks.json: tracks.${track}: step "${step}" carries gate ${gate} and its template cannot be changed by a repo`);

test("AC-17: adding a template to a gated step where the plugin has none is an error", () => {
  const uc2 = trackById("UC2");
  const r = resolveTwice(override("UC2", edit(uc2.before, "design", { template: "spec" }), uc2.after));
  assert.ok(templateError(r, "UC2", "design", "G2"), r.errors.join("\n"));
  const c = cli("resolve", "--plugin", repoRoot, "--repo", repoWith(override("UC2", edit(uc2.before, "design", { template: "spec" }), uc2.after)));
  assert.equal(c.status, 1);
});

test("AC-17: changing or dropping a gated step's template, and a missing track template, name the path", () => {
  const step = (over) => ({ id: "design", gate: "G2", agents: ["a"], ...over });
  const was = { id: "UCX", before: [step({ template: "design" })], after: [], templates: ["design"] };
  const err = (now) => gateErrors(was, now, "f.json");
  assert.deepEqual(err(was), []);
  assert.deepEqual(err({ ...was, before: [step({ template: "spec" })], templates: ["design", "spec"] }),
    ['f.json: tracks.UCX: step "design" carries gate G2 and its template cannot be changed by a repo']);
  assert.deepEqual(err({ ...was, before: [step({})] }),
    ['f.json: tracks.UCX: step "design" carries gate G2 and its template cannot be changed by a repo']);
  assert.deepEqual(err({ ...was, templates: ["spec"] }),
    ['f.json: tracks.UCX.templates: must include "design" (used by gated step "design")']);
});

test("AC-27: a repo replacing security paths with [] stops resolve naming the path", () => {
  const files = { "config.json": { specialists: { [SEC]: { paths: [] } } } };
  const r = resolveTwice(files);
  assert.deepEqual(r.errors, [`.sdlc/config.json: specialists.${SEC}.paths: must not be empty`]);
  const c = cli("resolve", "--plugin", repoRoot, "--repo", repoWith(files));
  assert.equal(c.status, 1);
  assert.match(c.stderr, /specialists\.sdlc-security-reviewer\.paths: must not be empty/);
});

test("AC-27: a repo glob with 4 * in one segment stops resolve", () => {
  const r = resolveTwice({ "config.json": { specialists: { [PERF]: { paths: ["*a*a*a*a"] } } } });
  assert.deepEqual(r.errors, [`.sdlc/config.json: specialists.${PERF}.paths[0]: "*a*a*a*a": more than 3 "*" in one segment`]);
});

test("AC-27: a changedFiles path longer than 4096 characters is rejected with exit 1", () => {
  const dir = repoWith({});
  const input = join(dir, "in.json");
  writeFileSync(input, JSON.stringify({ type: "feature", changedFiles: ["ok.js", `${"a".repeat(4097)}`] }));
  const c = cli("specialists", "--plugin", repoRoot, "--repo", dir, "--input", input);
  assert.equal(c.status, 1);
  assert.equal(c.stderr, `${input}: changedFiles[1]: path longer than 4096 characters\n`);
  writeFileSync(input, JSON.stringify({ type: "feature", changedFiles: ["a".repeat(4096)] }));
  assert.equal(cli("specialists", "--plugin", repoRoot, "--repo", dir, "--input", input).status, 0);
});

// --- AC-8, AC-10 to AC-13, NFR-4: triage --------------------------------------
const triageDir = join(import.meta.dirname, "fixtures", "sdlc", "triage");
const triageFixtures = readdirSync(triageDir).filter((f) => f.endsWith(".json")).sort()
  .map((f) => ({ id: f.replace(/\.json$/, ""), ...JSON.parse(readFileSync(join(triageDir, f), "utf8")) }));

// The plugin's resolved config and tracks, with the fixture's autoAccept and the listed types' tracks made available.
function resolvedFor(fx) {
  const r = structuredClone(resolve(repoRoot, undefined));
  r.config.triage = { autoAccept: fx.autoAccept };
  for (const t of r.tracks.tracks) if (t.types.some((id) => fx.available.includes(id))) t.status = "available";
  return r;
}
const triageInput = (over = {}) => ({
  request: "", labels: [], author: "octocat", modelType: "feature",
  facts: { newDependency: false, dataMigration: false, authChange: false, publicInterface: false },
  estimatedSize: "S", estimatedPaths: [], ...over,
});
const triageWith = (over, autoAccept = []) => {
  const r = structuredClone(resolve(repoRoot, undefined));
  r.config.triage = { autoAccept };
  return triage(r, triageInput(over));
};

test("AC-13: there are 14 triage fixtures, (a) to (n)", () => {
  assert.deepEqual(triageFixtures.map((f) => f.id), "abcdefghijklmn".split(""));
});

for (const fx of "abcdefghijklmn".split("").map((id) => JSON.parse(readFileSync(join(triageDir, `${id}.json`), "utf8")) && id)) {
  test(`AC-13: fixture (${fx}) gives the expected confidence and decision, twice the same`, () => {
    const f = triageFixtures.find((x) => x.id === fx);
    const a = triage(resolvedFor(f), f.input);
    assert.deepEqual(triage(resolvedFor(f), f.input), a, "NFR-4: same input, same output");
    assert.equal(a.confidence, f.expect.confidence, `${f.name}: ${JSON.stringify(a)}`);
    assert.equal(a.decision, f.expect.decision, `${f.name}: ${JSON.stringify(a)}`);
  });
}

test("AC-10: label, prefix (with scope and !) and bot signals map to types from the data", () => {
  assert.deepEqual(triageWith({ labels: ["bug", "type:enhancement"], modelType: "enhancement" }).signal, { source: "label", value: "type:enhancement", type: "enhancement" });
  assert.deepEqual(triageWith({ request: "fix(api): off by one", modelType: "bug" }).signal, { source: "prefix", value: "fix", type: "bug" });
  assert.deepEqual(triageWith({ request: "  Feat!: new thing", modelType: "feature" }).signal, { source: "prefix", value: "feat", type: "feature" });
  for (const [p, t] of Object.entries(pluginTracks.triage.signals.prefixes)) {
    assert.equal(triageWith({ request: `${p}: x`, modelType: t }).signal?.type, t, p);
  }
  assert.deepEqual(triageWith({ author: "renovate[bot]", modelType: "chore" }).signal, { source: "bot", value: "renovate[bot]", type: "chore" });
});

test("AC-10: no signal, an unknown prefix or label, or a mid-text prefix gives a null signal", () => {
  for (const over of [{ request: "Add a thing" }, { request: "wip: add a thing" }, { request: "Please fix: it", modelType: "bug" }, { labels: ["type:nonsense", "type:"] }]) {
    const r = triageWith(over);
    assert.equal(r.signal, null, JSON.stringify(over));
    assert.equal(r.confidence, "low");
  }
});

test("AC-11: conflicting signals give a null signal, low confidence and the model's type", () => {
  const r = triageWith({ request: "chore: x", labels: ["type:enhancement"], author: "dependabot[bot]", modelType: "chore" });
  assert.equal(r.signal, null);
  assert.equal(r.confidence, "low");
  assert.equal(r.type, "chore");
  const same = triageWith({ request: "chore: x", author: "dependabot[bot]", modelType: "chore" });
  assert.equal(same.signal.source, "prefix", "agreeing signals keep the first by source order");
  assert.equal(same.confidence, "high");
});

test("AC-11: type is the signal's type when the model agrees, else the model's type; model is echoed", () => {
  const a = triageWith({ request: "chore: x", modelType: "enhancement" });
  assert.equal(a.type, "enhancement");
  assert.equal(a.model, "enhancement");
  assert.equal(a.signal.type, "chore");
});

test("AC-11: each disqualifier id fires with evidence, and only then", () => {
  const ids = (over) => triageWith(over).disqualifiers.map((d) => d.id);
  assert.deepEqual(ids({ request: "Add a thing" }), []);
  assert.deepEqual(ids({ request: "The PROD server is Down" }), ["urgency-wording"]);
  assert.deepEqual(triageWith({ request: "The PROD server is Down" }).disqualifiers[0].evidence, 'words: "prod", "down"');
  assert.deepEqual(ids({ request: "Fix the CVE-2024-1 vulnerability" }), ["security-wording"], "CVE is a whole word before a hyphen");
  assert.deepEqual(ids({ request: "a producer, a download, an outages page, security-adjacent" }), ["security-wording"], "only whole words: producer, download, outages do not hit; security- does");
  assert.deepEqual(ids({ facts: { newDependency: true } }), ["new-dependency"]);
  assert.deepEqual(ids({ facts: { dataMigration: true } }), ["data-migration"]);
  assert.deepEqual(ids({ facts: { authChange: true } }), ["auth-change"]);
  assert.deepEqual(ids({ facts: { publicInterface: true } }), ["public-interface"]);
  assert.deepEqual(ids({ estimatedSize: "XL" }), ["size-over-limit"]);
  assert.deepEqual(ids({ estimatedSize: "L" }), [], "feature maxSize is L");
  assert.deepEqual(ids({ modelType: "hotfix", estimatedSize: "M" }), ["size-over-limit"], "hotfix maxSize is S");
  assert.deepEqual(ids({ estimatedPaths: ["src/auth/x.js"] }), ["specialist-path"]);
  assert.match(triageWith({ estimatedPaths: ["src/auth/x.js"] }).disqualifiers[0].evidence, /^path src\/auth\/x\.js matches /);
  assert.deepEqual(ids({ request: "urgent", facts: { newDependency: true }, estimatedPaths: ["a.css"] }), ["urgency-wording", "new-dependency", "specialist-path"], "order follows the data");
});

test("AC-12: auto-accept needs high confidence, the type in autoAccept and an available track", () => {
  const over = { request: "perf: memoise", modelType: "enhancement" };
  assert.equal(triageWith(over, ["enhancement"]).decision, "auto-accept");
  assert.equal(triageWith(over, []).decision, "ask");
  assert.equal(triageWith(over, ["chore"]).decision, "ask");
  assert.equal(triageWith({ ...over, request: "perf: memoise the urgent bit" }, ["enhancement"]).decision, "ask");
  const chore = triageWith({ request: "chore: x", modelType: "chore" }, ["chore"]);
  assert.equal(chore.confidence, "high");
  assert.equal(chore.trackStatus, "planned");
  assert.equal(chore.decision, "ask", "shipped Chore track is planned");
});

test("AC-8: a planned track gives its plannedRun and fallbackTrack UC2; an available track gives null", () => {
  const bug = triageWith({ request: "fix: x", modelType: "bug" });
  assert.deepEqual([bug.track, bug.trackStatus, bug.plannedRun, bug.fallbackTrack], ["UC4", "planned", 3, "UC2"]);
  const sol = triageWith({ modelType: "solution" });
  assert.deepEqual([sol.track, sol.plannedRun, sol.fallbackTrack], ["UC1", 2, "UC2"]);
  const feat = triageWith({ request: "feat: x", modelType: "feature" });
  assert.deepEqual([feat.track, feat.trackStatus, feat.plannedRun, feat.fallbackTrack], ["UC2", "available", null, null]);
  assert.equal(triageWith({ modelType: "enhancement" }).track, "UC3");
});

test("AC-8: auto-accept never applies to a planned track even when listed", () => {
  const r = triageWith({ request: "fix: x", modelType: "bug" }, ["chore", "enhancement"]);
  assert.equal(r.decision, "ask");
  assert.equal(r.fallbackTrack, "UC2");
});

test("AC-11: proposed specialists come from the type and the estimated paths", () => {
  const r = triageWith({ request: "security: x", modelType: "security-fix", estimatedPaths: ["site/a.css"] });
  assert.deepEqual(r.specialists.map((s) => s.agent), ["sdlc-security-reviewer", "sdlc-accessibility-reviewer"]);
  assert.ok(r.specialists[0].reasons.includes("type security-fix"));
  assert.deepEqual(triageWith({ modelType: "feature" }).specialists, []);
});

test("AC-11: a repo's autoAccept and specialist paths change the outcome through resolve", () => {
  const repo = repoWith({ "config.json": { triage: { autoAccept: ["enhancement"] }, specialists: { [PERF_AGENT]: { paths: ["ui/**"] } } } });
  const r = resolve(repoRoot, repo);
  assert.deepEqual(r.errors, []);
  const out = triage(r, triageInput({ request: "perf: x", modelType: "enhancement", estimatedPaths: ["ui/a.js"] }));
  assert.equal(out.decision, "ask", "ui/ is now a specialist path");
  assert.equal(triage(r, triageInput({ request: "perf: x", modelType: "enhancement" })).decision, "auto-accept");
});
const PERF_AGENT = "sdlc-performance-reviewer";

test("AC-13: triage command reads --input, prints the output, and is the same twice", () => {
  const dir = repoWith({});
  const input = join(dir, "in.json");
  writeFileSync(input, JSON.stringify(triageInput({ request: "feat: x", modelType: "feature", estimatedPaths: ["./src/auth/x.js"] })));
  const a = cli("triage", "--plugin", repoRoot, "--repo", dir, "--input", input);
  assert.equal(a.status, 0, a.stderr);
  assert.equal(cli("triage", "--plugin", repoRoot, "--repo", dir, "--input", input).stdout, a.stdout);
  const out = JSON.parse(a.stdout);
  assert.deepEqual(Object.keys(out), ["type", "track", "trackStatus", "plannedRun", "confidence", "signal", "model", "disqualifiers", "decision", "fallbackTrack", "specialists"]);
  assert.equal(out.confidence, "low");
  assert.equal(out.disqualifiers[0].id, "specialist-path");
});

test("AC-13: triage command fails with exit 2 on a missing input and exit 1 on a bad one, naming the field", () => {
  const dir = repoWith({});
  assert.equal(cli("triage", "--plugin", repoRoot).status, 2);
  const missing = cli("triage", "--plugin", repoRoot, "--input", join(dir, "nope.json"));
  assert.equal(missing.status, 2);
  const input = join(dir, "in.json");
  writeFileSync(input, JSON.stringify({ request: 1, labels: "x", author: 2, modelType: "wizard", facts: { newDependency: "yes" }, estimatedSize: "XXL", estimatedPaths: [3] }));
  const c = cli("triage", "--plugin", repoRoot, "--input", input);
  assert.equal(c.status, 1);
  for (const f of ["request", "labels", "author", "modelType", "facts.newDependency", "estimatedSize", "estimatedPaths"]) {
    assert.ok(c.stderr.includes(`${input}: ${f}: `), `${f} in ${c.stderr}`);
  }
  assert.equal(c.stdout, "");
  writeFileSync(input, "{ nope");
  assert.equal(cli("triage", "--plugin", repoRoot, "--input", input).status, 1);
});

test("AC-11: an estimatedPaths entry longer than 4096 characters is rejected with exit 1", () => {
  const dir = repoWith({});
  const input = join(dir, "in.json");
  writeFileSync(input, JSON.stringify(triageInput({ estimatedPaths: ["ok.js", "a".repeat(4097)] })));
  const c = cli("triage", "--plugin", repoRoot, "--input", input);
  assert.equal(c.status, 1);
  assert.equal(c.stderr, `${input}: estimatedPaths[1]: path longer than 4096 characters\n`);
  writeFileSync(input, JSON.stringify(triageInput({ estimatedPaths: ["a".repeat(4096)] })));
  assert.equal(cli("triage", "--plugin", repoRoot, "--input", input).status, 0);
});

test("AC-27: consecutive whole-segment ** collapse, so matching stays fast and means the same", () => {
  const long = `${"a/".repeat(60)}c`;
  let t0 = Date.now();
  assert.equal(compileGlob(`${"**/".repeat(20)}b`).test(long), false);
  assert.ok(Date.now() - t0 < 500, `took ${Date.now() - t0}ms`);
  t0 = Date.now();
  assert.equal(compileGlob(`${"**/".repeat(13)}b`).test(`${"a/".repeat(26)}c`), false);
  assert.ok(Date.now() - t0 < 500, `took ${Date.now() - t0}ms`);
  assert.ok(compileGlob("**/**/**/b").test("b"));
  assert.ok(compileGlob("**/**/b").test("x/y/b"));
  assert.ok(compileGlob("a/**/**/b").test("a/b"));
  assert.ok(compileGlob("a/**/**/b").test("a/x/y/b"));
  assert.ok(compileGlob("a/**/**").test("a/x/y"));
  assert.ok(!compileGlob("a/**/**/b").test("x/a/b"));
});

test("AC-27: whole-segment ** is capped per glob, so non-consecutive ** cannot backtrack for minutes", () => {
  const bad = "**/a/**/a/**/a/**/a/**/a/**/b";
  assert.throws(() => compileGlob(bad), (e) => e.message.includes(`"${bad}"`) && /more than 3 "\*\*"/.test(e.message));
  const t0 = Date.now();
  try { compileGlob(bad).test(`${"a/".repeat(120)}c`); } catch { /* rejected is fine */ }
  assert.ok(Date.now() - t0 < 500, `took ${Date.now() - t0}ms`);
  // three non-consecutive ** are allowed and fast on a long real-world path
  const ok = compileGlob("**/a/**/a/**/b");
  const t1 = Date.now();
  assert.equal(ok.test(`${"a/".repeat(200)}c`), false);
  assert.ok(Date.now() - t1 < 500, `took ${Date.now() - t1}ms`);
  assert.ok(compileGlob("**/a/**/b/**/c").test("x/a/y/b/z/c"));
  // consecutive ** still collapse and do not count toward the cap
  assert.ok(compileGlob("**/**/**/**/a/**/b/**/c").test("a/b/c"));
});

test("AC-27: a repo config glob with 4 whole-segment ** is rejected by resolve, naming the path", () => {
  const glob = "**/a/**/a/**/a/**/a/**/b";
  const r = resolve(repoRoot, repoWith({ "config.json": { specialists: { "sdlc-data-reviewer": { paths: [glob] } } } }));
  assert.ok(r.errors.some((e) => e.includes("specialists.sdlc-data-reviewer.paths[0]") && e.includes(glob)), r.errors.join("\n"));
});

test("AC-27: every default specialist glob in config/sdlc.json still compiles", () => {
  for (const [agent, def] of Object.entries(pluginConfig.specialists)) {
    for (const g of def.paths) assert.doesNotThrow(() => compileGlob(g), `${agent}: ${g}`);
  }
});
