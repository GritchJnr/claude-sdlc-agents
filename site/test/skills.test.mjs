import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot } from "./helpers.mjs";

// AC-17 (T-1): every skill's SKILL.md description is a complete, parseable sentence list.
const skillsDir = join(repoRoot, "skills");
const skills = readdirSync(skillsDir).filter((n) => existsSync(join(skillsDir, n, "SKILL.md"))).sort();

function frontMatter(name) {
  const rb = `require "yaml"; require "json"
    t = File.read(ARGV[0]); m = t.match(/\\A---\\n(.*?)\\n---\\n/m) or abort("no front matter")
    puts JSON.generate(YAML.safe_load(m[1]))`;
  const r = spawnSync("ruby", ["-e", rb, join(skillsDir, name, "SKILL.md")], { encoding: "utf8" });
  assert.equal(r.status, 0, `${name}: front matter does not parse: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

test("the skills folder has skills", () => assert.ok(skills.length > 0));

for (const name of skills) {
  test(`AC-17: ${name} description is complete`, () => {
    const d = frontMatter(name).description;
    assert.equal(typeof d, "string");
    assert.ok(d.trim().length > 0, "description is empty");
    assert.ok(d.trim().endsWith("."), `description does not end with a full stop: ...${d.slice(-40)}`);
    assert.equal((d.match(/"/g) || []).length % 2, 0, "odd number of double quotes");
  });
}

for (const name of ["sdlc-build", "sdlc-review"]) {
  test(`AC-17: ${name} says what the skill does`, () => {
    const sentences = frontMatter(name).description.split(/(?<=\.)\s+/).filter(Boolean);
    assert.ok(sentences.length >= 2, "needs a trigger sentence and a what-it-does sentence");
    assert.ok(!sentences[sentences.length - 1].startsWith("This skill should be used"), "last sentence is still the trigger sentence");
  });
}

// AC-20, AC-24 (source rules), NFR-6 (T-2): the website TL;DR data file.
const collapse = (s) => s.replace(/\s+/g, " ").trim();
const tldrPath = join(repoRoot, "site", "_data", "skill-tldr.yml");

function loadTldr() {
  assert.ok(existsSync(tldrPath), "site/_data/skill-tldr.yml is missing");
  const rb = `require "yaml"; require "json"; puts JSON.generate(YAML.safe_load(File.read(ARGV[0])))`;
  const r = spawnSync("ruby", ["-e", rb, tldrPath], { encoding: "utf8" });
  assert.equal(r.status, 0, `skill-tldr.yml does not parse: ${r.stderr}`);
  const data = JSON.parse(r.stdout);
  assert.ok(data && typeof data === "object" && !Array.isArray(data), "skill-tldr.yml is not a mapping");
  return data;
}

test("AC-24: TL;DR keys equal the skill folders", () => {
  const keys = Object.keys(loadTldr()).sort();
  assert.deepEqual(keys, skills);
});

const sources = [readFileSync(join(repoRoot, "README.md"), "utf8"), ...skills.map((n) => readFileSync(join(skillsDir, n, "SKILL.md"), "utf8"))].map(collapse);

for (const name of skills) {
  test(`AC-24: ${name} TL;DR follows the prose rules`, () => {
    const v = loadTldr()[name];
    assert.equal(typeof v, "string", "TL;DR is not a string");
    assert.ok(!/[<>`*\[]/.test(v), "contains a Markdown or HTML character");
    const c = collapse(v);
    assert.ok(c.length > 0 && c.length <= 200, `length ${c.length} is not 1-200`);
    assert.ok(c.endsWith("."), "does not end with a full stop");
    const sentences = c.split(/(?<=\.)\s+/).filter(Boolean);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, `${sentences.length} sentences`);
    for (const s of sources) assert.ok(!s.includes(c), "TL;DR is copied from README or a SKILL.md");
  });
}
