// AC-9, AC-46, NFR-4: run-state fields and normaliseState. Old (v0.3.0) epics resume as feature / UC2.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot } from "./sources.mjs";
import { normaliseState, stateErrors } from "../../scripts/sdlc.mjs";

const dir = join(import.meta.dirname, "fixtures", "sdlc", "state");
const load = (n) => JSON.parse(readFileSync(join(dir, n), "utf8"));
const clone = (v) => JSON.parse(JSON.stringify(v));
const script = join(repoRoot, "scripts", "sdlc.mjs");
const cli = (input) => {
  const f = join(mkdtempSync(join(tmpdir(), "sdlc-state-")), "in.json");
  writeFileSync(f, typeof input === "string" ? input : JSON.stringify(input));
  return { f, ...spawnSync(process.execPath, [script, "state", "--input", f], { encoding: "utf8" }) };
};

test("AC-46: a v0.3.0 block (no type, track or specialists) resolves to feature, UC2 and empty lists", () => {
  const old = load("v030.json");
  const n = normaliseState(old);
  assert.equal(n.type, "feature");
  assert.equal(n.track, "UC2");
  assert.deepEqual(n.specialists, { add: [], remove: [] });
});

test("AC-46: normalising keeps every existing key and value and any unknown key, and never mutates the input", () => {
  const old = load("v030.json");
  const before = clone(old);
  const n = normaliseState(old);
  assert.deepEqual(old, before);
  for (const k of Object.keys(old)) assert.deepEqual(n[k], old[k], k);
  assert.equal(n.epic, 58);
});

test("AC-46: a v0.4.0 block minus the 3 fields is a valid v0.3.0 block that normalises back to the defaults", () => {
  const v = load("v040.json");
  const stripped = clone(v);
  for (const k of ["type", "track", "specialists"]) delete stripped[k];
  assert.deepEqual(stateErrors(stripped, "f"), []);
  const n = normaliseState(stripped);
  assert.deepEqual({ ...n, type: v.type, track: v.track, specialists: v.specialists }, v);
  assert.deepEqual([n.type, n.track], ["feature", "UC2"]);
});

test("AC-9, AC-46: a block with the 3 fields is returned as it is, and is still a valid v0.3.0 block plus additive keys", () => {
  const v = load("v040.json");
  assert.deepEqual(normaliseState(v), v);
  assert.deepEqual(stateErrors(v, "f"), []);
  for (const k of ["run", "feature", "phase", "status", "gate", "docsPr", "tickets", "failures", "fixRounds", "updated"]) assert.ok(k in v, k);
});

test("AC-46: a partly filled block gets only the missing fields", () => {
  const n = normaliseState({ ...load("v030.json"), type: "bug" });
  assert.deepEqual([n.type, n.track, n.specialists], ["bug", "UC2", { add: [], remove: [] }]);
  const m = normaliseState({ ...load("v030.json"), specialists: { add: ["sdlc-data-reviewer"] } });
  assert.deepEqual(m.specialists, { add: ["sdlc-data-reviewer"], remove: [] });
});

test("NFR-4: normalising twice gives the same block as once", () => {
  const n = normaliseState(load("v030.json"));
  assert.deepEqual(normaliseState(n), n);
  assert.deepEqual(normaliseState(load("v030.json")), n);
});

test("epic #94: ticket keys are opaque, so a block with E1-T1 style keys passes through untouched", () => {
  const v = load("v040-ids.json");
  assert.deepEqual(stateErrors(v, "f"), []);
  assert.deepEqual(normaliseState(v), v);
  assert.deepEqual(Object.keys(normaliseState(v).tickets), ["E1-T1"]);
});

test("AC-9: wrong field types are errors that name the file and the field", () => {
  const bad = (patch) => stateErrors({ ...load("v030.json"), ...patch }, "s.json");
  assert.deepEqual(bad({ type: 3 }), ["s.json: type: must be a string"]);
  assert.deepEqual(bad({ track: ["UC2"] }), ["s.json: track: must be a string"]);
  assert.deepEqual(bad({ specialists: "none" }), ["s.json: specialists: must be an object with add and remove arrays of strings"]);
  assert.deepEqual(bad({ specialists: { add: [1], remove: [] } }), ["s.json: specialists.add: must be an array of strings"]);
  assert.deepEqual(bad({ specialists: { add: [], remove: "x" } }), ["s.json: specialists.remove: must be an array of strings"]);
  assert.deepEqual(stateErrors([], "s.json"), ["s.json: $: must be an object"]);
});

test("AC-46: the state command prints the normalised block (exit 0) and rejects bad input (exit 1) and a missing file (exit 2)", () => {
  const ok = cli(load("v030.json"));
  assert.equal(ok.status, 0, ok.stderr);
  assert.deepEqual(JSON.parse(ok.stdout), normaliseState(load("v030.json")));
  const bad = cli({ ...load("v030.json"), type: 3 });
  assert.equal(bad.status, 1);
  assert.equal(bad.stderr, `${bad.f}: type: must be a string\n`);
  assert.equal(cli("{ nope").status, 1);
  assert.equal(spawnSync(process.execPath, [script, "state"], { encoding: "utf8" }).status, 2);
  assert.equal(spawnSync(process.execPath, [script, "state", "--input", join(dir, "missing.json")], { encoding: "utf8" }).status, 2);
});
