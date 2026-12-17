import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { outDir, siteDir, read } from "./helpers.mjs";

const html = read(join(outDir, "walkthrough", "index.html"));
const yml = readFileSync(join(siteDir, "_data", "walkthrough.yml"), "utf8");
const PREFIX = "https://github.com/GritchJnr/claude-sdlc-agents/";

// Minimal parser for the fixed list-of-maps shape of walkthrough.yml.
const section = (name) => {
  const m = yml.match(new RegExp(`^${name}:\\n((?:[ ]+.*\\n?)*)`, "m"));
  return m[1].split(/^  - /m).slice(1).map((blk) => {
    const o = {};
    for (const l of blk.split("\n")) {
      const kv = l.trim().match(/^(\w+):\s*"?(.*?)"?$/);
      if (kv) o[kv[1]] = kv[2];
    }
    return o;
  });
};
const gates = section("gates");
const artefacts = section("artefacts");
const rows = [...html.matchAll(/<tr class="gate">([\s\S]*?)<\/tr>/g)].map((m) => m[1]);
const items = [...html.matchAll(/<li class="artefact"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
const strip = (s) => s.replace(/<[^>]*>/g, "").trim();

test("AC-7: exactly five gate rows, G1 to G5", () => {
  assert.equal(rows.length, 5);
  assert.deepEqual(gates.map((g) => g.id), ["G1", "G2", "G3", "G4", "G5"]);
  gates.forEach((g, i) => assert.match(rows[i], new RegExp(`>${g.id}<`)));
});

test("AC-7: a gate with a date shows it, one without says pending", () => {
  gates.forEach((g, i) => {
    const cell = strip(rows[i].match(/<td>[\s\S]*?<\/td>\s*<td>([\s\S]*?)<\/td>/)[1]);
    assert.equal(cell, g.passed ? g.passed : "pending", g.id);
  });
  // Non-vacuous: at least one dated gate. All five are dated once the run is signed off.
  assert.ok(gates.some((g) => g.passed));
});

test("AC-7: every artefact with a url is a link to it, every one without is plain text", () => {
  assert.equal(items.length, artefacts.length);
  artefacts.forEach((a, i) => {
    if (a.url) assert.match(items[i], new RegExp(`<a href="${a.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">`), a.label);
    else assert.doesNotMatch(items[i], /<a\b/, `${a.label} should be plain text`);
  });
  // Non-vacuous: at least one linked artefact. Every one has a url once the run is signed off.
  assert.ok(artefacts.some((a) => a.url));
});

test("AC-8: every GitHub URL points at this repo", () => {
  const urls = [...yml.matchAll(/https?:\/\/[^\s"]+/g)].map((m) => m[0]);
  assert.ok(urls.length > 10);
  for (const u of urls) assert.ok(u.startsWith(PREFIX), u);
  const main = html.match(/<main[\s\S]*?<\/main>/)[0];
  const links = [...main.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1])
    .filter((u) => !u.startsWith(PREFIX));
  assert.deepEqual(links, []);
});
