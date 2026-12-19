import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { repoRoot } from "./sources.mjs";
import { readJson, applyOps } from "./sdlc.mjs";
import { validateConfig, validateSchema, unsupportedKeywords, compileGlob } from "../../scripts/sdlc.mjs";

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

// --- AC-27: specialist triggers -------------------------------------------------
const SEC = "sdlc-security-reviewer";
const PERF = "sdlc-performance-reviewer";
const A11Y = "sdlc-accessibility-reviewer";
const DATA = "sdlc-data-reviewer";
const matches = (agent, file) => config.specialists[agent].paths.some((g) => compileGlob(g).test(file));

test("AC-27: the four specialists have triggers, and the shape is closed", () => {
  assert.deepEqual(Object.keys(config.specialists), [SEC, PERF, A11Y, DATA]);
  for (const def of Object.values(config.specialists)) assert.deepEqual(Object.keys(def).sort(), ["mandatoryFor", "paths", "types"]);
  const bad = applyOps(config, [{ op: "set", path: ["specialists", PERF, "colour"], value: 1 }]);
  assert.ok(validateConfig(bad, { file: "c.json" }).errors.some((e) => e.startsWith(`c.json: specialists.${PERF}.colour: `)));
});

test("AC-27: security has both hotfix and security-fix in types and mandatoryFor", () => {
  for (const key of ["types", "mandatoryFor"]) {
    for (const id of ["hotfix", "security-fix"]) assert.ok(config.specialists[SEC][key].includes(id), `${key} lacks ${id}`);
  }
});

test("AC-27: every default glob compiles to a RegExp", () => {
  for (const [agent, def] of Object.entries(config.specialists)) {
    assert.ok(def.paths.length > 0, agent);
    for (const g of def.paths) assert.ok(compileGlob(g) instanceof RegExp, `${agent}: ${g}`);
  }
});

test("AC-27: default globs match the paths each specialist is for", () => {
  const table = [
    ["src/auth/x.js", [SEC]], ["lib/session.ts", [SEC]], [".github/workflows/ci.yml", [SEC]], ["services/api/Dockerfile", [SEC]],
    ["package.json", [SEC]], ["web/package-lock.json", [SEC]], ["go.sum", [SEC]],
    ["src/session/a.js", [SEC]], ["src/user_session.js", [SEC]], ["lib/crypto/x.js", [SEC]], ["src/oauth/x.js", [SEC]],
    ["a.css", [A11Y]], ["src/App.tsx", [A11Y]], ["site/_layouts/base.html", [A11Y]],
    ["db/migrations/1.sql", [PERF, DATA]], ["src/user_queries.js", [PERF]], ["vite.config.ts", [PERF]],
    ["src/cache/store.js", [PERF]], ["src/queries/x.js", [PERF]],
    ["app/models/user.rb", [DATA]], ["prisma/schema.prisma", [DATA]], ["spec/fixtures/a.json", [DATA]],
    ["docs/schema/a.md", [DATA]], ["db/migrate/001.rb", [DATA]],
    ["src/identity.js", []], ["README.md", []], ["src/util.js", []],
  ];
  for (const [file, want] of table) {
    const got = Object.keys(config.specialists).filter((a) => matches(a, file));
    assert.deepEqual(got.sort(), [...want].sort(), file);
  }
});

test("AC-27: the C2 default path lists are exactly the design's", () => {
  const P = (a) => config.specialists[a].paths;
  assert.deepEqual(P(SEC), ["**/*auth*", "**/*auth*/**", "**/*session*", "**/*session*/**", "**/*crypto*", "**/*crypto*/**",
    "**/*secret*", "**/*secret*/**", "**/.env*", ".github/workflows/**", "**/Dockerfile*",
    "**/package.json", "**/package-lock.json", "**/yarn.lock", "**/pnpm-lock.yaml", "**/Gemfile", "**/Gemfile.lock", "**/requirements*.txt", "**/poetry.lock",
    "**/go.mod", "**/go.sum", "**/Cargo.toml", "**/Cargo.lock", "**/pom.xml", "**/*.csproj"]);
  assert.deepEqual(P(PERF), ["**/*.sql", "**/*cache*", "**/*cache*/**", "**/*quer{y,ies}*", "**/*quer{y,ies}*/**",
    "**/webpack.config.*", "**/vite.config.*", "**/rollup.config.*", "**/esbuild.*", "**/next.config.*"]);
  assert.deepEqual(P(A11Y), ["**/*.{html,css,scss,jsx,tsx,vue,svelte}", "**/_layouts/**", "**/_includes/**", "**/templates/**/*.html"]);
  assert.deepEqual(P(DATA), ["**/*migrat*", "**/*migrat*/**", "**/*schema*", "**/*schema*/**", "**/*.sql", "**/*model*",
    "**/*model*/**", "**/*.prisma", "**/*.entity.*", "**/entities/**", "**/*fixture*", "**/*fixture*/**", "**/*seed*", "**/*seed*/**"]);
});

test("AC-27: a glob with more than 3 * in one segment is rejected; ** whole segments and a**b do not over-count", () => {
  assert.throws(() => compileGlob("*a*a*a*a*a*a*a*a*b"), /more than 3 "\*" in one segment/);
  assert.throws(() => compileGlob("*a*b*c*d"), /more than 3 "\*" in one segment/);
  assert.ok(compileGlob("*a*b*c") instanceof RegExp);
  assert.ok(compileGlob("**/*a*b*c/**") instanceof RegExp);
  assert.ok(compileGlob("a**b*c*d") instanceof RegExp, "a**b counts as one");
  assert.ok(compileGlob("*/*/*/*/*") instanceof RegExp, "the limit is per segment");
  const bad = applyOps(config, [{ op: "set", path: ["specialists", PERF, "paths"], value: ["**/*.sql", "*a*a*a*a*a*a*a*a*b"] }]);
  const t0 = Date.now();
  const r = validateConfig(bad, { file: "c.json" });
  assert.ok(Date.now() - t0 < 500, "rejected without running the glob");
  assert.deepEqual(r.errors, [`c.json: specialists.${PERF}.paths[1]: "*a*a*a*a*a*a*a*a*b": more than 3 "*" in one segment`]);
});

test("AC-27: a security override with empty paths is an error", () => {
  const bad = applyOps(config, [{ op: "set", path: ["specialists", SEC, "paths"], value: [] }]);
  assert.deepEqual(validateConfig(bad, { file: "c.json" }).errors, [`c.json: specialists.${SEC}.paths: must not be empty`]);
});

test("AC-27: the glob compiler handles **, *, ?, {a,b}, anchoring and escapes", () => {
  const t = (g, f) => compileGlob(g).test(f);
  assert.ok(t("**/*.sql", "a.sql") && t("**/*.sql", "x/y/a.sql") && !t("**/*.sql", "a.sqlx") && !t("**/*.sql", "x/a.sql.bak"));
  assert.ok(t("src/*.js", "src/a.js") && !t("src/*.js", "src/b/a.js"));
  assert.ok(t("a?c", "abc") && !t("a?c", "a/c") && !t("a?c", "ac"));
  assert.ok(t("*.{css,scss}", "a.scss") && !t("*.{css,scss}", "a.less"));
  assert.ok(t("**/auth/**", "src/auth/x.js") && t("**/auth/**", "auth/x/y.js") && !t("**/auth/**", "src/author/x.js"));
  assert.ok(t("a.b", "a.b") && !t("a.b", "aXb"));
  assert.ok(t("a\\*b", "a*b") && !t("a\\*b", "aXb"));
  assert.ok(t("a+(b)", "a+(b)"));
  assert.throws(() => compileGlob("a{b"), /unclosed/);
  assert.throws(() => compileGlob("a}b"), /unmatched/);
  assert.throws(() => compileGlob("a\\"), /escape/);
  // the default globs stay fast on a long path with no match
  const long = `${"d/".repeat(200)}x.txt`;
  const t0 = Date.now();
  for (const def of Object.values(config.specialists)) for (const g of def.paths) compileGlob(g).test(long);
  assert.ok(Date.now() - t0 < 500);
});

test("AC-27: an override that drops hotfix or security-fix is rejected naming the path", () => {
  for (const key of ["types", "mandatoryFor"]) {
    for (const id of ["hotfix", "security-fix"]) {
      const kept = config.specialists[SEC][key].filter((x) => x !== id);
      const bad = applyOps(config, [{ op: "set", path: ["specialists", SEC, key], value: kept }]);
      const r = validateConfig(bad, { file: ".sdlc/config.json" });
      assert.equal(r.ok, false);
      assert.deepEqual(r.errors, [`.sdlc/config.json: specialists.${SEC}.${key}: must include "${id}"`]);
    }
  }
});

test("AC-27: a glob that does not compile is an error naming its path", () => {
  const bad = applyOps(config, [{ op: "set", path: ["specialists", PERF, "paths"], value: ["**/*.sql", "a{b"] }]);
  const r = validateConfig(bad, { file: "c.json" });
  assert.ok(r.errors.some((e) => e.startsWith(`c.json: specialists.${PERF}.paths[1]: `) && e.includes("unclosed")), r.errors.join("\n"));
});

test("AC-27: ajv agrees on the specialists schema", () => {
  const validate = new Ajv2020({ allErrors: true }).compile(schema);
  assert.equal(validate(config), true);
  for (const ops of [
    [{ op: "set", path: ["specialists", SEC, "types"], value: "hotfix" }],
    [{ op: "remove", path: ["specialists", PERF, "paths"] }],
    [{ op: "set", path: ["specialists", DATA, "x"], value: 1 }],
  ]) {
    const d = applyOps(config, ops);
    assert.equal(validate(d), false);
    assert.equal(validateSchema(d, schema).length === 0, false);
  }
});

// --- AC-12: triage.autoAccept -----------------------------------------------------
const withAuto = (value) => applyOps(config, [{ op: "set", path: ["triage"], value: { autoAccept: value } }]);

test("AC-12: the plugin's autoAccept is empty", () => {
  assert.deepEqual(config.triage, { autoAccept: [] });
});

test("AC-12: [\"chore\"] and [\"enhancement\"] are valid, as is both", () => {
  for (const v of [[], ["chore"], ["enhancement"], ["chore", "enhancement"]]) {
    assert.deepEqual(validateConfig(withAuto(v), { file: "c.json" }).errors, [], JSON.stringify(v));
  }
});

test("AC-12: [\"hotfix\"] is invalid and the error names the id and the path", () => {
  const r = validateConfig(withAuto(["hotfix"]), { file: "c.json" });
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.startsWith("c.json: triage.autoAccept[0]: ") && e.includes('"hotfix"')), JSON.stringify(r.errors));
  for (const v of [["feature"], ["chore", "chore"], "chore", [1]]) assert.equal(validateConfig(withAuto(v), { file: "c.json" }).ok, false, JSON.stringify(v));
});

test("AC-12: triage is required and closed", () => {
  assert.equal(validateConfig(applyOps(config, [{ op: "remove", path: ["triage"] }])).ok, false);
  assert.equal(validateConfig(applyOps(config, [{ op: "set", path: ["triage", "extra"], value: 1 }])).ok, false);
  assert.equal(validateConfig(applyOps(config, [{ op: "remove", path: ["triage", "autoAccept"] }])).ok, false);
});

test("AC-12: ajv agrees with the hand-written validator on autoAccept", () => {
  const validate = new Ajv2020({ allErrors: true }).compile(schema);
  for (const v of [[], ["chore"], ["enhancement"], ["hotfix"], ["chore", "chore"], "chore"]) {
    const d = withAuto(v);
    assert.equal(validate(d), validateSchema(d, schema).length === 0, JSON.stringify(v));
  }
});
