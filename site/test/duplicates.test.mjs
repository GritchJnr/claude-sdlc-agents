import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { repoRoot, normalise, longParagraphs } from "./helpers.mjs";

// Source paragraphs: README, agents/*.md, skills/*/SKILL.md (front matter dropped).
const body = (t) => t.replace(/^---\n[\s\S]*?\n---\n/, "");
const sources = [{ file: "README.md", text: readFileSync(join(repoRoot, "README.md"), "utf8") }];
for (const f of readdirSync(join(repoRoot, "agents")).filter((n) => n.endsWith(".md"))) {
  sources.push({ file: `agents/${f}`, text: body(readFileSync(join(repoRoot, "agents", f), "utf8")) });
}
for (const d of readdirSync(join(repoRoot, "skills"), { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  try {
    sources.push({ file: `skills/${d.name}/SKILL.md`,
      text: body(readFileSync(join(repoRoot, "skills", d.name, "SKILL.md"), "utf8")) });
  } catch {}
}
const paragraphs = sources.flatMap(({ file, text }) => longParagraphs(text).map((p) => ({ file, p })));

const findCopies = (files) => {
  const hits = [];
  for (const [name, text] of files) {
    const hay = normalise(text);
    for (const { file, p } of paragraphs) if (hay.includes(p)) hits.push(`${name} copies a paragraph of ${file}: "${p.slice(0, 60)}..."`);
  }
  return hits;
};

test("there are source paragraphs to check", () => {
  assert.ok(paragraphs.length > 20, `only ${paragraphs.length} paragraphs found`);
});

test("the detector finds a copied paragraph (self-check)", () => {
  const sample = paragraphs[0].p.toUpperCase().replace(/ /g, "\n  ");
  assert.equal(findCopies([["probe.md", `intro\n\n${sample}\n`]]).length, 1);
});

test("AC-11: no source paragraph (>= 80 chars) is copied into a tracked file under site/", () => {
  const tracked = execFileSync("git", ["ls-files", "-z", "site"], { cwd: repoRoot, encoding: "utf8" })
    .split("\0").filter(Boolean);
  const files = [];
  for (const f of tracked) {
    if (/package-lock\.json$|Gemfile\.lock$/.test(f)) continue;
    let text;
    try { text = readFileSync(join(repoRoot, f), "utf8"); } catch { continue; }
    if (text.includes("\0")) continue;
    files.push([f, text]);
  }
  assert.ok(files.length > 10);
  assert.deepEqual(findCopies(files), []);
});
