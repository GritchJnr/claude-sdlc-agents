import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { repoRoot } from "./sources.mjs";
import { readJson, applyOps } from "./sdlc.mjs";
import { validateConfig, validateSchema, unsupportedKeywords } from "../../scripts/sdlc.mjs";

const config = readJson("config", "sdlc.json");
const schema = readJson("config", "sdlc.schema.json");
const agents = readdirSync(join(repoRoot, "agents")).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""));

test("config: the plugin's sdlc.json is valid", () => {
  assert.deepEqual(validateConfig(config).errors, []);
});

test("config: the schema uses only supported keywords", () => {
  assert.deepEqual(unsupportedKeywords(schema), []);
});

test("config: models covers every agent file", () => {
  for (const a of agents) assert.ok(config.models[a], `no model for ${a}`);
});

test("config: invalid files fail with the path", () => {
  const cases = [
    { ops: [{ op: "remove", path: ["models"] }], path: "$", contains: "models" },
    { ops: [{ op: "set", path: ["maxFixRounds"], value: "two" }], path: "maxFixRounds", contains: "integer" },
    { ops: [{ op: "set", path: ["surprise"], value: true }], path: "surprise", contains: "unknown property" },
    { ops: [{ op: "set", path: ["models", "sdlc-scribe"], value: 7 }], path: "models.sdlc-scribe", contains: "string" },
  ];
  for (const c of cases) {
    const r = validateConfig(applyOps(config, c.ops), { file: "sdlc.json" });
    assert.equal(r.ok, false);
    assert.ok(r.errors.some((e) => e.startsWith(`sdlc.json: ${c.path}: `) && e.includes(c.contains)), JSON.stringify(r.errors));
  }
});

test("config: ajv agrees with the hand-written validator", () => {
  const validate = new Ajv2020({ allErrors: true }).compile(schema);
  const docs = [config, ...[
    [{ op: "remove", path: ["models"] }], [{ op: "set", path: ["maxFixRounds"], value: "x" }], [{ op: "set", path: ["a"], value: 1 }],
  ].map((ops) => applyOps(config, ops))];
  for (const d of docs) assert.equal(validate(d), validateSchema(d, schema).length === 0);
});
